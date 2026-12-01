import type {
  JobHistoryItem,
  PipelineStats,
  Preference,
  PreferenceInput,
  TelegramConfig,
  User,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiClientError(
      payload?.message ?? `Request failed (${res.status})`,
      res.status,
      payload?.code,
    );
  }
  return payload as T;
}

export const authApi = {
  signup: (email: string, password: string) =>
    apiFetch<{ success: boolean; user: User; message: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ success: boolean; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    apiFetch<{ success: boolean; message: string }>("/auth/logout", {
      method: "POST",
    }),

  me: async (): Promise<User> => {
    const res = await apiFetch<{ success: boolean; user: User }>("/auth/me");
    return res.user;
  },

  completeOnboarding: async (): Promise<User> => {
    const res = await apiFetch<{ success: boolean; user: User }>(
      "/auth/complete-onboarding",
      { method: "PATCH" },
    );
    return res.user;
  },
};

export const preferencesApi = {
  get: async (): Promise<Preference | null> => {
    const res = await apiFetch<{ success: boolean; data: Preference | null }>(
      "/preferences",
    );
    return res.data;
  },

  save: async (input: PreferenceInput): Promise<Preference> => {
    const res = await apiFetch<{ success: boolean; data: Preference }>(
      "/preferences",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    return res.data;
  },
};

export const telegramApi = {
  get: async (): Promise<TelegramConfig | null> => {
    const res = await apiFetch<{
      success: boolean;
      data: TelegramConfig | null;
    }>("/telegram/config");
    return res.data;
  },

  save: async (botToken: string, chatId: string): Promise<TelegramConfig> => {
    const res = await apiFetch<{ success: boolean; data: TelegramConfig }>(
      "/telegram/config",
      {
        method: "POST",
        body: JSON.stringify({ botToken, chatId }),
      },
    );
    return res.data;
  },

  test: () =>
    apiFetch<{ success: boolean; message: string }>("/telegram/test", {
      method: "POST",
    }),
};

export const jobsApi = {
  history: async (params?: {
    matched?: boolean;
    minScore?: number;
    limit?: number;
  }): Promise<JobHistoryItem[]> => {
    const query = new URLSearchParams();
    if (params?.matched !== undefined)
      query.set("matched", String(params.matched));
    if (params?.minScore !== undefined)
      query.set("minScore", String(params.minScore));
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    const qs = query.toString();
    const res = await apiFetch<{ success: boolean; data: JobHistoryItem[] }>(
      `/jobs/history${qs ? `?${qs}` : ""}`,
    );
    return res.data;
  },

  trigger: () =>
    apiFetch<{ success: boolean; message: string; stats: PipelineStats }>(
      "/jobs/trigger",
      { method: "POST" },
    ),
};
