"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { authApi, ApiClientError } from "@/lib/api";
import { AuthCheckLogo } from "@/app/_components/Svg";
import Typography from "@/app/_components/Typography";
import { Button, Input, ThemeToggle } from "@/app/_components/ui";
import type { AuthFormProps } from "@/lib/types";

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const isLogin = mode === "login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isLogin) {
        const { user } = await authApi.login(email.trim(), password);
        queryClient.setQueryData(["auth", "me"], user);
        router.replace(user.isOnboarded ? "/dashboard" : "/onboarding");
      } else {
        await authApi.signup(email.trim(), password);
        router.replace("/login");
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative isolate grid min-h-screen place-items-center overflow-hidden bg-app-bg px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-6rem] -z-10 size-[26rem] -translate-x-1/2 rounded-full bg-app-glow/45 blur-2xl"
      />

      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <section className="w-full max-w-[420px] rounded-xl border border-app-border bg-app-surface p-6 text-app-text shadow-[0_16px_48px_rgba(0,0,0,0.22)] sm:p-7">
        <header className="flex flex-col items-center text-center">
          <AuthCheckLogo className="size-12" />
          <Typography variant="h2" className="mt-4">
            {isLogin ? "Welcome back" : "Create an account"}
          </Typography>
          <Typography variant="p" className="mt-1">
            {isLogin
              ? "Sign in to your AI job alert workspace"
              : "Set up personalized Telegram job alerts"}
          </Typography>
        </header>

        {error && (
          <div className="mt-5 rounded-lg border border-app-danger/40 bg-app-danger-bg px-3.5 py-2.5 text-sm text-app-danger-text">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            id="email"
            name="email"
            type="email"
            label="Email address"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            required
            placeholder="••••••••••••"
            hint={
              isLogin
                ? undefined
                : "8–48 chars with uppercase, lowercase, and a special character."
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" loading={loading} className="mt-2 w-full">
            {isLogin ? "Sign In" : "Create Account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-app-muted">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <Link
            href={isLogin ? "/signup" : "/login"}
            className="font-semibold text-app-primary-text hover:underline"
          >
            {isLogin ? "Create one →" : "Sign in →"}
          </Link>
        </p>
      </section>
    </main>
  );
}
