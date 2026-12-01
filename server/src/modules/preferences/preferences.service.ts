import { prisma } from "../../lib/prisma";
import { PreferenceInput } from "../../lib/validation";
import { embedPreference } from "../ai/semanticRanker";

async function setPreferences(userId: number, data: PreferenceInput) {
  const embedding = await embedPreference(data);
  return prisma.preference.upsert({
    where: { userId },
    update: { ...data, embedding },
    create: {
      userId,
      ...data,
      embedding,
    },
  });
}

async function getPreferences(userId: number) {
  return prisma.preference.findUnique({
    where: { userId },
  });
}

export const PreferenceService = { setPreferences, getPreferences };
