export type { PreferenceInput } from "./validation";

export type WorkModeValue = "any" | "remote" | "hybrid" | "onsite";

/** Compact AI-extracted job profile shared across all users. */
export interface JobSummary {
  normalizedRole: string;
  requiredSkills: string[];
  seniority: string;
  minExpYears: number | null;
  workMode: "remote" | "hybrid" | "onsite" | "unknown";
  country: string;
  highlights: string[];
}

/** Transient job representation used in-memory during fetch, filter, and enrichment. */
export interface NormalizedJob {
  externalId: string;
  title: string;
  company: string;
  location: string;
  salaryRaw: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: string | null; // YEAR | MONTH | HOUR
  isRemote: boolean;
  description: string;
  source: string;
  applyLink: string;
  postedAt: Date | null;
}

/** What a job source needs to run a search. Built from user preferences. */
export interface SearchProfile {
  roles: string[];
  locations: string[];
  workMode: WorkModeValue;
}

export interface ScoredJob {
  externalId: string;
  score: number;
  reason: string;
}
