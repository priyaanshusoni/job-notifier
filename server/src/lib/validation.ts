import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(48, "Password must be at most 48 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(
      /[^A-Za-z0-9\s]/,
      "Password must contain at least one special character",
    ),
});

export const preferenceSchema = z.object({
  roles: z.array(z.string().trim().min(1)).min(1, "Select at least one role"),
  skills: z.array(z.string().trim().min(1)).min(1, "Select at least one skill"),
  location: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one location"),
  workMode: z.enum(["any", "remote", "hybrid", "onsite"]).default("any"),
  minSalary: z.number().int().min(0).default(0),
  experience: z.string().trim().min(1),
  minScore: z.number().int().min(0).max(100).default(75),
  metaInfo: z.string().nullish(),
});

export type PreferenceInput = z.infer<typeof preferenceSchema>;

export const telegramConfigSchema = z.object({
  botToken: z
    .string()
    .regex(/^\d+:[A-Za-z0-9_-]{35,}$/, "Invalid bot token format"),
  chatId: z.string().regex(/^-?\d+$/, "Chat ID should be a number"),
});
