import cron from "node-cron";
import { prisma } from "../../lib/prisma";
import { logger } from "../../lib/logger";
import { ApiError } from "../../lib/errors";
import { NormalizedJob, SearchProfile, WorkModeValue } from "../../lib/types";
import { JobSource, profileSignature } from "../scrapers/source";
import { jsearchSource } from "../scrapers/jsearch.scraper";
import { prefilterJobs, annualSalary } from "../matcher/prefilter";
import { scoreJobs } from "../matcher/matcher";
import { EnrichedJob, upsertAndEnrichJobs } from "../ai/jobEnricher";
import { embedPreference, rankTopCandidates } from "../ai/semanticRanker";
import { sendJobDigest, AlertJob } from "../notifier/telegram.service";
import { TelegramConfigService } from "../telegram/telegram.config.service";
import { Preference, User } from "../../generated/prisma/client";

const JOB_SOURCES: JobSource[] = [jsearchSource];
const MAX_ALERTS_PER_RUN = 10;
const TOP_K_SEMANTIC_CANDIDATES = 15;
const USER_CONCURRENCY = 4;

export interface PipelineStats {
  fetched: number;
  new: number;
  evaluated: number;
  matched: number;
  notified: number;
}

type EligibleUser = User & { preference: Preference };

let isCronRunning = false;
const runningUsers = new Set<number>();

function toSearchProfile(preference: Preference): SearchProfile {
  return {
    roles: preference.roles,
    locations: preference.location,
    workMode: preference.workMode as WorkModeValue,
  };
}

function formatSalary(job: NormalizedJob): string | null {
  const annual = annualSalary(job);
  if (!annual) return job.salaryRaw;
  const isIndia = /\b(india|in)\b/i.test(job.location);
  return isIndia
    ? `₹${annual.toLocaleString("en-IN")}/yr`
    : `${annual.toLocaleString("en-US")}/yr`;
}

async function fetchFromAllSources(
  profile: SearchProfile,
): Promise<NormalizedJob[]> {
  const results = await Promise.allSettled(
    JOB_SOURCES.map((source) => source.search(profile)),
  );

  const jobs: NormalizedJob[] = [];
  const seen = new Set<string>();
  let successes = 0;

  for (const result of results) {
    if (result.status === "rejected") {
      logger.error({ reason: result.reason?.message }, "Job source failed");
      continue;
    }
    successes++;
    for (const job of result.value) {
      if (!seen.has(job.externalId)) {
        seen.add(job.externalId);
        jobs.push(job);
      }
    }
  }

  if (successes === 0) {
    throw ApiError.upstream("All job sources failed", "SOURCES_DOWN");
  }
  return jobs;
}

async function ensurePreferenceEmbedding(preference: Preference): Promise<number[]> {
  if (preference.embedding.length > 0) return preference.embedding;
  const vector = await embedPreference(preference);
  if (vector.length > 0) {
    await prisma.preference.update({
      where: { id: preference.id },
      data: { embedding: vector },
    });
  }
  return vector;
}

/**
 * Stage 2 (Per user): Deduplicate against already-scored jobs, prefilter,
 * semantically rank top K via embeddings, score compact summaries via Gemini,
 * persist UserJob rows, and deliver Telegram digest alerts.
 */
async function evaluateAndNotifyUser(
  user: EligibleUser,
  enrichedJobs: EnrichedJob[],
): Promise<PipelineStats> {
  const preference = user.preference;

  const telegramConfig = await TelegramConfigService.getTelegramConfigRaw(
    user.id,
  );
  if (!telegramConfig) {
    throw ApiError.badRequest(
      "Telegram is not configured (or the stored token could not be decrypted). Re-save your Telegram config.",
      "TELEGRAM_CONFIG_MISSING",
    );
  }

  let newCount = 0;
  let evaluatedCount = 0;
  let matchedCount = 0;

  if (enrichedJobs.length > 0) {
    const dbIds = enrichedJobs.map((j) => j.dbId);
    const existing = await prisma.userJob.findMany({
      where: { userId: user.id, jobId: { in: dbIds } },
      select: { jobId: true },
    });
    const alreadyEvaluated = new Set(existing.map((e) => e.jobId));

    const newJobs = enrichedJobs.filter((j) => !alreadyEvaluated.has(j.dbId));
    newCount = newJobs.length;

    const prefiltered = prefilterJobs(newJobs, preference);
    const userEmbedding = await ensurePreferenceEmbedding(preference);
    const topCandidates = rankTopCandidates(
      prefiltered,
      userEmbedding,
      TOP_K_SEMANTIC_CANDIDATES,
    );

    const scored = await scoreJobs(topCandidates, preference);
    evaluatedCount = scored.length;

    if (scored.length > 0) {
      const dbIdByExternal = new Map(
        enrichedJobs.map((j) => [j.externalId, j.dbId]),
      );
      const rows = scored.map((s) => {
        const matched = s.score >= preference.minScore;
        if (matched) matchedCount++;
        return {
          userId: user.id,
          jobId: dbIdByExternal.get(s.externalId)!,
          score: s.score,
          reason: s.reason,
          matched,
        };
      });
      await prisma.userJob.createMany({ data: rows, skipDuplicates: true });
    }
  }

  const toNotify = await prisma.userJob.findMany({
    where: { userId: user.id, matched: true, notified: false },
    orderBy: { score: "desc" },
    take: MAX_ALERTS_PER_RUN,
    include: { job: true },
  });

  let notified = 0;
  if (toNotify.length > 0) {
    const alerts: AlertJob[] = toNotify.map((uj) => ({
      title: uj.job.title,
      company: uj.job.company,
      location: uj.job.location,
      salary: uj.job.salary,
      source: uj.job.source,
      score: uj.score,
      reason: uj.reason,
      applyLink: uj.job.applyLink,
    }));

    await sendJobDigest(alerts, telegramConfig);
    await prisma.userJob.updateMany({
      where: { id: { in: toNotify.map((uj) => uj.id) } },
      data: { notified: true, notifiedAt: new Date() },
    });
    notified = toNotify.length;
  }

  return {
    fetched: enrichedJobs.length,
    new: newCount,
    evaluated: evaluatedCount,
    matched: matchedCount,
    notified,
  };
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  const queue = [...items];
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (next !== undefined) await worker(next);
      }
    },
  );
  await Promise.all(workers);
}

export async function runJobPipelineForUser(
  userId: number,
): Promise<PipelineStats> {
  if (isCronRunning || runningUsers.has(userId)) {
    throw ApiError.conflict(
      "A pipeline run is already in progress. Try again shortly.",
      "PIPELINE_BUSY",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { preference: true },
  });
  if (!user?.preference) {
    throw ApiError.badRequest(
      "Set your job preferences before running the pipeline.",
      "PREFERENCES_MISSING",
    );
  }

  runningUsers.add(userId);
  try {
    const rawJobs = await fetchFromAllSources(toSearchProfile(user.preference));
    const enriched = await upsertAndEnrichJobs(rawJobs, formatSalary);
    return await evaluateAndNotifyUser(user as EligibleUser, enriched);
  } finally {
    runningUsers.delete(userId);
  }
}

export async function runJobPipeline(): Promise<PipelineStats> {
  if (isCronRunning) {
    throw ApiError.conflict(
      "A scheduled pipeline run is already in progress.",
      "PIPELINE_BUSY",
    );
  }

  isCronRunning = true;
  try {
    const users = await prisma.user.findMany({
      where: { isOnboarded: true, preference: { isNot: null } },
      include: { preference: true },
    });
    const eligible = users as EligibleUser[];
    logger.info({ count: eligible.length }, "Cron pipeline: eligible users");

    // Fetch & Stage-1 enrich ONCE per unique search profile before fanning out.
    const enrichedBySignature = new Map<string, Promise<EnrichedJob[]>>();
    const getEnrichedForProfile = (profile: SearchProfile) => {
      const sig = profileSignature(profile);
      if (!enrichedBySignature.has(sig)) {
        enrichedBySignature.set(
          sig,
          fetchFromAllSources(profile).then((jobs) =>
            upsertAndEnrichJobs(jobs, formatSalary),
          ),
        );
      }
      return enrichedBySignature.get(sig)!;
    };

    const aggregate: PipelineStats = {
      fetched: 0,
      new: 0,
      evaluated: 0,
      matched: 0,
      notified: 0,
    };

    await runWithConcurrency(eligible, USER_CONCURRENCY, async (user) => {
      try {
        const enriched = await getEnrichedForProfile(
          toSearchProfile(user.preference),
        );
        const stats = await evaluateAndNotifyUser(user, enriched);
        for (const key of Object.keys(aggregate) as (keyof PipelineStats)[]) {
          aggregate[key] += stats[key];
        }
        logger.info({ userId: user.id, stats }, "Pipeline user done");
      } catch (err) {
        logger.error({ err, userId: user.id }, "Pipeline failed for user");
      }
    });

    return aggregate;
  } finally {
    isCronRunning = false;
  }
}

export function startScheduler() {
  cron.schedule(
    "0 12 * * *",
    async () => {
      logger.info("Scheduled pipeline triggered");
      try {
        await runJobPipeline();
      } catch (err) {
        logger.error({ err }, "Scheduled pipeline failed");
      }
    },
    { timezone: "Asia/Kolkata" },
  );

  logger.info("Scheduler started — runs daily at 12:00 PM IST");
}
