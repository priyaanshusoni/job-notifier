import axios from "axios";
import { CONFIG_PROVIDER } from "../../config";
import { ApiError } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { NormalizedJob, SearchProfile } from "../../lib/types";
import { JobSource } from "./source";

const COUNTRY_HINTS: [RegExp, string][] = [
  [/\b(india|bangalore|bengaluru|jaipur|hyderabad|mumbai|pune|delhi|ncr|gurgaon|gurugram|noida|chennai|kolkata)\b/i, "in"],
  [/\b(us|usa|united states|new york|nyc|san francisco|sf|austin|seattle|boston|chicago)\b/i, "us"],
  [/\b(uk|united kingdom|london|manchester|edinburgh)\b/i, "gb"],
  [/\b(canada|toronto|vancouver|montreal)\b/i, "ca"],
  [/\b(germany|berlin|munich|hamburg|frankfurt)\b/i, "de"],
  [/\b(singapore)\b/i, "sg"],
  [/\b(australia|sydney|melbourne)\b/i, "au"],
];

export function inferCountry(locations: string[]): string | undefined {
  const joined = locations.join(" ");
  for (const [pattern, code] of COUNTRY_HINTS) {
    if (pattern.test(joined)) return code;
  }
  return undefined;
}

export function buildJSearchQuery(profile: SearchProfile): string {
  const roles = profile.roles.slice(0, 3).join(" OR ");
  const nonRemote = profile.locations.filter(
    (l) => l.toLowerCase() !== "remote",
  );
  if (nonRemote.length === 0) {
    return `${roles} remote jobs`;
  }
  return `${roles} jobs in ${nonRemote[0]}`;
}

function normalizeSalaryPeriod(period: string | null | undefined): string | null {
  if (!period) return null;
  const upper = period.toUpperCase();
  return ["YEAR", "MONTH", "HOUR"].includes(upper) ? upper : null;
}

export const jsearchSource: JobSource = {
  name: "jsearch",

  async search(profile: SearchProfile): Promise<NormalizedJob[]> {
    const query = buildJSearchQuery(profile);
    const country = inferCountry(profile.locations);

    const params: Record<string, string> = {
      query,
      date_posted: "today",
      num_pages: "3",
    };
    if (country) params.country = country;
    if (profile.workMode === "remote") params.remote_jobs_only = "true";

    let response;
    try {
      response = await axios.get("https://jsearch.p.rapidapi.com/search", {
        params,
        headers: {
          "X-RapidAPI-Key": CONFIG_PROVIDER.JSEARCH_API_KEY,
          "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
        },
        timeout: 30_000,
      });
    } catch (error: any) {
      logger.error(
        { query, error: error?.response?.data ?? error?.message },
        "JSearch request failed",
      );
      throw ApiError.upstream(
        "Job search provider (JSearch) is unavailable right now",
        "JSEARCH_ERROR",
      );
    }

    const jobs = response.data?.data;
    logger.info({ query, country, count: jobs?.length ?? 0 }, "JSearch results");
    if (!Array.isArray(jobs)) return [];

    return jobs
      .filter((job: any) => job?.job_id && job?.job_title)
      .map(
        (job: any): NormalizedJob => ({
          externalId: job.job_id,
          title: job.job_title,
          company: job.employer_name ?? "Unknown",
          location: `${job.job_city ?? ""} ${job.job_country ?? ""}`.trim(),
          salaryRaw: job.job_min_salary
            ? `${job.job_min_salary} - ${job.job_max_salary}`
            : null,
          salaryMin: job.job_min_salary ?? null,
          salaryMax: job.job_max_salary ?? null,
          salaryPeriod: normalizeSalaryPeriod(job.job_salary_period),
          isRemote: Boolean(job.job_is_remote),
          description: job.job_description ?? "",
          source: job.job_publisher ?? "JSearch",
          applyLink: job.job_apply_link ?? "",
          postedAt: job.job_posted_at_datetime_utc
            ? new Date(job.job_posted_at_datetime_utc)
            : null,
        }),
      );
  },
};
