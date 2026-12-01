import { prisma } from "../../lib/prisma";

export interface HistoryFilters {
  minScore?: number;
  source?: string;
  matchedOnly?: boolean;
  limit?: number;
}

async function getHistory(userId: number, filters: HistoryFilters) {
  const rows = await prisma.userJob.findMany({
    where: {
      userId,
      ...(filters.matchedOnly !== false ? { matched: true } : {}),
      ...(filters.minScore !== undefined
        ? { score: { gte: filters.minScore } }
        : {}),
      ...(filters.source
        ? { job: { source: { contains: filters.source, mode: "insensitive" } } }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { score: "desc" }],
    take: Math.min(filters.limit ?? 100, 200),
    include: { job: true },
  });

  return rows.map((uj) => ({
    id: uj.id,
    score: uj.score,
    reason: uj.reason,
    matched: uj.matched,
    notified: uj.notified,
    seenAt: uj.createdAt,
    title: uj.job.title,
    company: uj.job.company,
    location: uj.job.location,
    salary: uj.job.salary,
    isRemote: uj.job.isRemote,
    source: uj.job.source,
    applyLink: uj.job.applyLink,
    postedAt: uj.job.postedAt,
  }));
}

export const JobsService = { getHistory };
