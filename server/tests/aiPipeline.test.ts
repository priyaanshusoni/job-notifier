import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPreferenceEmbeddingText,
  cosineSimilarity,
  rankTopCandidates,
} from "../src/modules/ai/semanticRanker";
import { withModelFallback } from "../src/modules/ai/gemini.client";
import {
  buildJSearchQuery,
  inferCountry,
} from "../src/modules/scrapers/jsearch.scraper";
import { prefilterJobs } from "../src/modules/matcher/prefilter";
import type { Preference } from "../src/generated/prisma/client";
import type { NormalizedJob } from "../src/lib/types";

test("cosineSimilarity handles identical, orthogonal, and mismatched vectors", () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([], [1, 0]), 0);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
});

test("rankTopCandidates returns top K most similar candidates plus fallback tail", () => {
  const candidates = [
    { id: "low", embedding: [0, 1] },
    { id: "high", embedding: [1, 0] },
    { id: "mid", embedding: [0.7, 0.7] },
    { id: "novec", embedding: [] },
  ];

  const top2 = rankTopCandidates(candidates, [1, 0], 2);
  assert.deepEqual(
    top2.map((c) => c.id),
    ["high", "mid"],
  );

  const top4 = rankTopCandidates(candidates, [1, 0], 4);
  assert.equal(top4.length, 4);
});

test("buildPreferenceEmbeddingText serializes multi-user preferences", () => {
  const text = buildPreferenceEmbeddingText({
    roles: ["Product Designer"],
    skills: ["Figma", "Design Systems"],
    location: ["London", "Remote"],
    workMode: "hybrid",
    experience: "3-5 years",
    metaInfo: "B2B SaaS",
  });
  assert.match(text, /Product Designer/);
  assert.match(text, /Figma, Design Systems/);
  assert.match(text, /London, Remote \(hybrid\)/);
  assert.match(text, /B2B SaaS/);
});

test("inferCountry and buildJSearchQuery adapt dynamically to user locations", () => {
  assert.equal(inferCountry(["Bangalore", "Remote"]), "in");
  assert.equal(inferCountry(["London"]), "gb");
  assert.equal(inferCountry(["New York", "Remote"]), "us");
  assert.equal(inferCountry(["Remote"]), undefined);

  assert.equal(
    buildJSearchQuery({
      roles: ["Backend Engineer", "Node.js"],
      locations: ["Remote"],
      workMode: "remote",
    }),
    "Backend Engineer OR Node.js remote jobs",
  );
  assert.equal(
    buildJSearchQuery({
      roles: ["Data Engineer"],
      locations: ["Berlin", "Remote"],
      workMode: "any",
    }),
    "Data Engineer jobs in Berlin",
  );
});

test("prefilterJobs respects global locations, remote mode, and minSalary", () => {
  const pref = {
    id: 1,
    userId: 1,
    roles: ["Frontend Engineer"],
    skills: ["React"],
    location: ["London"],
    workMode: "onsite",
    minSalary: 60000,
    experience: "3-5 years",
    minScore: 75,
    metaInfo: null,
    embedding: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Preference;

  const jobs: NormalizedJob[] = [
    {
      externalId: "1",
      title: "Frontend Engineer",
      company: "Acme",
      location: "London, UK",
      salaryRaw: "70000",
      salaryMin: 65000,
      salaryMax: 75000,
      salaryPeriod: "YEAR",
      isRemote: false,
      description: "React role",
      source: "LinkedIn",
      applyLink: "https://example.com/1",
      postedAt: null,
    },
    {
      externalId: "2",
      title: "Frontend Engineer",
      company: "LowPay",
      location: "London, UK",
      salaryRaw: "40000",
      salaryMin: 35000,
      salaryMax: 40000,
      salaryPeriod: "YEAR",
      isRemote: false,
      description: "React role",
      source: "LinkedIn",
      applyLink: "https://example.com/2",
      postedAt: null,
    },
    {
      externalId: "3",
      title: "Frontend Engineer",
      company: "OtherCity",
      location: "Tokyo, JP",
      salaryRaw: null,
      salaryMin: null,
      salaryMax: null,
      salaryPeriod: null,
      isRemote: false,
      description: "React role",
      source: "LinkedIn",
      applyLink: "https://example.com/3",
      postedAt: null,
    },
  ];

  const passed = prefilterJobs(jobs, pref);
  assert.deepEqual(
    passed.map((j) => j.externalId),
    ["1"],
  );
});

test("withModelFallback falls back when primary model returns 404/deprecated", async () => {
  const calls: string[] = [];
  const { result, model } = await withModelFallback(
    ["gemini-expired", "gemini-3.8-flash"],
    async (active) => {
      calls.push(active);
      if (active === "gemini-expired") {
        const err = new Error("Model not found or deprecated") as Error & {
          status?: number;
        };
        err.status = 404;
        throw err;
      }
      return "ok";
    },
  );

  assert.equal(result, "ok");
  assert.equal(model, "gemini-3.8-flash");
  assert.deepEqual(calls, ["gemini-expired", "gemini-3.8-flash"]);
});
