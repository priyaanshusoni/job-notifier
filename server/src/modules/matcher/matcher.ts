import { ThinkingLevel, Type, type Schema } from "@google/genai";
import { logger } from "../../lib/logger";
import { ScoredJob } from "../../lib/types";
import { Preference } from "../../generated/prisma/client";
import { generateStructured } from "../ai/gemini.client";
import { EnrichedJob } from "../ai/jobEnricher";
import { annualSalary } from "./prefilter";

const BATCH_SIZE = 8;
const CONCURRENT_BATCHES = 2;

const SCORING_SYSTEM_INSTRUCTION = `You are a neutral, accurate job relevance scorer matching job openings to a specific candidate profile.
Evaluate each job strictly against the candidate's target roles, skills, preferred locations, work mode, compensation expectation, experience level, and notes.
Weighted rubric (0-100 total):
- Role & domain alignment: 40%
- Skills & tools overlap: 30%
- Location & work-mode fit: 15%
- Compensation fit: 10% (neutral 5/10 when salary is not stated)
- Seniority / experience fit: 5%

Hard rules:
- A completely unrelated profession or domain must score under 25.
- A job incompatible with the user's location or remote/onsite constraints must be penalized on location fit.
- Copy each job's id verbatim into jobId and return one entry per job.
- Write a concrete 1-2 sentence "reason" citing specific matching or missing skills/requirements. Never invent details.`;

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    scores: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          jobId: {
            type: Type.STRING,
            description: "The exact id of the job being scored, copied verbatim",
          },
          score: {
            type: Type.INTEGER,
            description: "Overall relevance score 0-100",
          },
          reason: {
            type: Type.STRING,
            description:
              "One or two concrete sentences explaining the score for the candidate",
          },
        },
        required: ["jobId", "score", "reason"],
      },
    },
  },
  required: ["scores"],
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value ?? 0)));
}

function buildScoringPrompt(jobs: EnrichedJob[], p: Preference): string {
  const jobCards = jobs
    .map((job) => {
      const s = job.aiSummary;
      const annual = annualSalary(job);
      return `<job id="${job.externalId}">
Role: ${s.normalizedRole} (raw title: ${job.title})
Company: ${job.company}
Location: ${job.location || s.country} | Work Mode: ${s.workMode}${job.isRemote ? " (Remote)" : ""}
Seniority: ${s.seniority}${s.minExpYears !== null ? ` (${s.minExpYears}+ yrs)` : ""}
Salary: ${annual ? `~${annual}/yr` : (job.salaryRaw ?? "Not specified")}
Required Skills: ${s.requiredSkills.join(", ") || "Not specified"}
Highlights: ${s.highlights.join(" • ") || "N/A"}
</job>`;
    })
    .join("\n");

  return `Candidate profile:
- Target roles: ${p.roles.join(", ")}
- Skills: ${p.skills.join(", ")}
- Preferred locations: ${p.location.join(", ")} (work mode: ${p.workMode})
- Minimum annual salary expectation: ${p.minSalary > 0 ? p.minSalary : "Not specified"}
- Experience level: ${p.experience}
${p.metaInfo ? `- Additional notes: ${p.metaInfo}` : ""}

Score these ${jobs.length} jobs:
${jobCards}`;
}

async function scoreBatch(
  jobs: EnrichedJob[],
  preference: Preference,
): Promise<{ scored: ScoredJob[]; omitted: EnrichedJob[] }> {
  const { data } = await generateStructured<{ scores?: any[] }>({
    systemInstruction: SCORING_SYSTEM_INSTRUCTION,
    contents: buildScoringPrompt(jobs, preference),
    responseSchema: RESPONSE_SCHEMA,
    thinkingLevel: ThinkingLevel.LOW,
  });

  const entries = Array.isArray(data?.scores) ? data.scores : [];
  const validIds = new Set(jobs.map((j) => j.externalId));
  const scored: ScoredJob[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (!validIds.has(entry?.jobId) || seen.has(entry.jobId)) {
      logger.warn(
        { jobId: entry?.jobId },
        "Gemini returned unknown/duplicate jobId",
      );
      continue;
    }
    seen.add(entry.jobId);

    scored.push({
      externalId: entry.jobId,
      score: clampScore(entry.score),
      reason: String(entry.reason ?? "").slice(0, 500),
    });
  }

  const omitted = jobs.filter((j) => !seen.has(j.externalId));
  return { scored, omitted };
}

/**
 * Stage 2 (Per user): Score compact AI-enriched job summaries with bounded batch
 * concurrency, model fallback, and a targeted retry for any omitted jobs.
 */
export async function scoreJobs(
  jobs: EnrichedJob[],
  preference: Preference,
): Promise<ScoredJob[]> {
  if (jobs.length === 0) return [];

  const batches: EnrichedJob[][] = [];
  for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
    batches.push(jobs.slice(i, i + BATCH_SIZE));
  }

  const results: ScoredJob[] = [];
  const omittedAll: EnrichedJob[] = [];
  let failures = 0;

  for (let i = 0; i < batches.length; i += CONCURRENT_BATCHES) {
    const window = batches.slice(i, i + CONCURRENT_BATCHES);
    const settled = await Promise.allSettled(
      window.map((batch) => scoreBatch(batch, preference)),
    );

    for (const outcome of settled) {
      if (outcome.status === "fulfilled") {
        results.push(...outcome.value.scored);
        omittedAll.push(...outcome.value.omitted);
      } else {
        failures++;
        logger.error(
          { err: outcome.reason },
          "Gemini scoring batch failed after retries/fallback",
        );
      }
    }
  }

  if (failures === batches.length) {
    throw new Error("AI scoring failed for all job batches");
  }

  // Retry once for any jobs omitted by the model so matches aren't silently lost.
  if (omittedAll.length > 0) {
    logger.warn(
      { count: omittedAll.length },
      "Retrying Gemini scoring for omitted jobs",
    );
    try {
      const retry = await scoreBatch(omittedAll.slice(0, BATCH_SIZE), preference);
      results.push(...retry.scored);
    } catch (err) {
      logger.warn({ err }, "Retry for omitted jobs failed");
    }
  }

  return results;
}
