import { logger } from "../../lib/logger";
import { WorkModeValue } from "../../lib/types";
import { embedTexts } from "./gemini.client";

export interface PreferenceProfileInput {
  roles: string[];
  skills: string[];
  location: string[];
  workMode: WorkModeValue | string;
  experience: string;
  metaInfo?: string | null;
}

export function buildPreferenceEmbeddingText(pref: PreferenceProfileInput): string {
  return [
    `Target roles: ${pref.roles.join(", ")}`,
    `Skills: ${pref.skills.join(", ")}`,
    `Locations: ${pref.location.join(", ")} (${pref.workMode})`,
    `Experience: ${pref.experience}`,
    pref.metaInfo ? `Preferences: ${pref.metaInfo}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

/** Generate a 256-dim vector for a user's preference profile. Returns [] on failure. */
export async function embedPreference(
  pref: PreferenceProfileInput,
): Promise<number[]> {
  try {
    const [vector] = await embedTexts([buildPreferenceEmbeddingText(pref)]);
    return vector ?? [];
  } catch (err) {
    logger.warn({ err }, "Could not generate preference embedding; falling back gracefully");
    return [];
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Rank prefiltered candidates by semantic similarity to the user's profile
 * and keep the top K for Stage 2 LLM evaluation. Any candidate missing a vector
 * is retained at the tail so transient embedding gaps never drop jobs silently.
 */
export function rankTopCandidates<T extends { embedding: number[] }>(
  candidates: T[],
  userEmbedding: number[],
  topK = 15,
): T[] {
  if (candidates.length <= topK || userEmbedding.length === 0) {
    return candidates.slice(0, topK);
  }

  const withVec: { item: T; sim: number }[] = [];
  const withoutVec: T[] = [];

  for (const item of candidates) {
    if (item.embedding.length === userEmbedding.length) {
      withVec.push({ item, sim: cosineSimilarity(userEmbedding, item.embedding) });
    } else {
      withoutVec.push(item);
    }
  }

  withVec.sort((a, b) => b.sim - a.sim);
  const top = withVec.slice(0, topK).map((x) => x.item);

  if (top.length < topK && withoutVec.length > 0) {
    top.push(...withoutVec.slice(0, topK - top.length));
  }

  return top;
}
