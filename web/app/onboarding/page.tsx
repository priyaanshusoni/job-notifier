"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiClientError,
  authApi,
  preferencesApi,
  telegramApi,
} from "@/lib/api";
import type { PreferenceInput } from "@/lib/types";
import { AppLogo } from "@/app/_components/Svg";
import Typography from "@/app/_components/Typography";
import { Card, ThemeToggle } from "@/app/_components/ui";
import PreferencesForm from "@/app/_components/PreferencesForm";
import TelegramForm from "@/app/_components/TelegramForm";

export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2>(1);
  const [savingPref, setSavingPref] = useState(false);
  const [savingTg, setSavingTg] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: user, isError, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: authApi.me,
  });

  useEffect(() => {
    if (isError) router.replace("/login");
    else if (user?.isOnboarded) router.replace("/dashboard");
  }, [isError, user, router]);

  async function handleSavePreferences(data: PreferenceInput) {
    setError(null);
    setSavingPref(true);
    try {
      await preferencesApi.save(data);
      queryClient.invalidateQueries({ queryKey: ["preferences"] });
      setStep(2);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save preferences.",
      );
    } finally {
      setSavingPref(false);
    }
  }

  async function handleFinishTelegram(botToken: string, chatId: string) {
    setError(null);
    setNotice(null);
    setSavingTg(true);
    try {
      await telegramApi.save(botToken, chatId);
      const updatedUser = await authApi.completeOnboarding();
      queryClient.setQueryData(["auth", "me"], updatedUser);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save Telegram config.",
      );
    } finally {
      setSavingTg(false);
    }
  }

  async function handleTestTelegram() {
    setError(null);
    setNotice(null);
    setTestingTg(true);
    try {
      await telegramApi.test();
      setNotice("Test message sent! Check your Telegram chat.");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Save your bot token & chat ID first, then test.",
      );
    } finally {
      setTestingTg(false);
    }
  }

  if (isLoading || !user) {
    return (
      <main className="grid min-h-screen place-items-center bg-app-bg">
        <p className="text-sm text-app-muted">Loading setup...</p>
      </main>
    );
  }

  return (
    <main className="relative isolate min-h-screen bg-app-bg px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-6rem] -z-10 size-[26rem] -translate-x-1/2 rounded-full bg-app-glow/35 blur-2xl"
      />

      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AppLogo className="size-8" />
            <span className="text-base font-bold text-app-text">
              JobNotifier
            </span>
          </div>
          <ThemeToggle />
        </div>

        {/* Step Indicator */}
        <div className="mb-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`rounded-lg border px-4 py-2.5 text-left transition cursor-pointer ${
              step === 1
                ? "border-app-border-active bg-app-glow text-app-primary-text"
                : "border-app-border bg-app-surface text-app-muted"
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide">
              Step 1
            </div>
            <div className="text-sm font-semibold">Job Preferences</div>
          </button>

          <div
            className={`rounded-lg border px-4 py-2.5 text-left transition ${
              step === 2
                ? "border-app-border-active bg-app-glow text-app-primary-text"
                : "border-app-border bg-app-surface text-app-muted"
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide">
              Step 2
            </div>
            <div className="text-sm font-semibold">Telegram Bot</div>
          </div>
        </div>

        <Card className="p-6 sm:p-7">
          <header className="mb-6">
            <Typography variant="h2">
              {step === 1
                ? "Tell us what roles you want"
                : "Connect your Telegram bot"}
            </Typography>
            <Typography variant="p" className="mt-1">
              {step === 1
                ? "AI scores every fetched job against these preferences."
                : "We send matched jobs directly to your Telegram chat."}
            </Typography>
          </header>

          {step === 1 ? (
            <PreferencesForm
              submitLabel="Continue to Telegram →"
              loading={savingPref}
              error={error}
              onSubmit={handleSavePreferences}
            />
          ) : (
            <TelegramForm
              submitLabel="Save & Go to Dashboard →"
              saving={savingTg}
              testing={testingTg}
              error={error}
              notice={notice}
              onSave={handleFinishTelegram}
              onTest={handleTestTelegram}
            />
          )}
        </Card>
      </div>
    </main>
  );
}
