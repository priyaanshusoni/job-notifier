import type { HTMLAttributes } from "react";

export interface AuthFormProps {
  mode: "login" | "signup";
}

export type TypographyVariant =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "span";

export interface TypographyProps extends HTMLAttributes<HTMLElement> {
  variant: TypographyVariant;
}

export interface User {
  id: number;
  email: string;
  isOnboarded: boolean;
}

export type WorkMode = "any" | "remote" | "hybrid" | "onsite";

export interface PreferenceInput {
  roles: string[];
  skills: string[];
  location: string[];
  workMode: WorkMode;
  minSalary: number;
  experience: string;
  minScore: number;
  metaInfo?: string | null;
}

export interface Preference extends PreferenceInput {
  id: number;
  userId: number;
  createdAt: string;
  updatedAt: string;
}

export interface TelegramConfig {
  id: number;
  chatId: string;
  botToken: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobHistoryItem {
  id: number;
  score: number;
  reason: string;
  matched: boolean;
  notified: boolean;
  seenAt: string;
  title: string;
  company: string;
  location: string;
  salary: string | null;
  isRemote: boolean;
  source: string;
  applyLink: string;
  postedAt: string | null;
}

export interface PipelineStats {
  fetched: number;
  new: number;
  evaluated: number;
  matched: number;
  notified: number;
}
