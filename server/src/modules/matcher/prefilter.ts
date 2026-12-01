import { NormalizedJob } from "../../lib/types";
import { Preference } from "../../generated/prisma/client";

function includesAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  return needles.some(
    (needle) => Boolean(needle) && lower.includes(needle.toLowerCase()),
  );
}

/** Convert a source salary to an annual figure where the period is known. */
export function annualSalary(
  job: Pick<NormalizedJob, "salaryMin" | "salaryMax" | "salaryPeriod">,
): number | null {
  const amount = job.salaryMax ?? job.salaryMin;
  if (!amount) return null;
  switch (job.salaryPeriod) {
    case "YEAR":
      return amount;
    case "MONTH":
      return amount * 12;
    default:
      return null; // hourly/unknown period — too ambiguous to disqualify on
  }
}

/**
 * Deterministic in-memory filter so semantic ranking & Gemini scoring only run
 * on plausible candidates matching work mode, locations, and minimum salary.
 */
export function prefilterJobs<T extends NormalizedJob>(
  jobs: T[],
  preference: Preference,
): T[] {
  const wantsRemote = preference.workMode === "remote";
  const userLocations = preference.location.filter(
    (l) => l.toLowerCase() !== "remote",
  );
  const acceptsRemote =
    preference.workMode !== "onsite" &&
    (preference.location.some((l) => l.toLowerCase() === "remote") ||
      wantsRemote);

  return jobs.filter((job) => {
    const jobLooksRemote =
      job.isRemote || /\bremote\b/i.test(`${job.title} ${job.location}`);

    if (wantsRemote && !jobLooksRemote) return false;

    if (!jobLooksRemote || !acceptsRemote) {
      const locationMatch =
        userLocations.length === 0 ||
        includesAny(job.location, userLocations) ||
        /\b(anywhere|global)\b/i.test(job.location);
      if (!locationMatch && !jobLooksRemote) return false;
    }

    const annual = annualSalary(job);
    if (
      annual !== null &&
      preference.minSalary > 0 &&
      annual < preference.minSalary
    ) {
      return false;
    }

    return true;
  });
}
