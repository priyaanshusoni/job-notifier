"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiClientError,
  jobsApi,
  preferencesApi,
  telegramApi,
} from "@/lib/api";
import type { PipelineStats } from "@/lib/types";
import {
  ArrowUpRightIcon,
  BoltIcon,
  SlidersIcon,
} from "@/app/_components/Svg";
import Typography from "@/app/_components/Typography";
import { Badge, Button, Card } from "@/app/_components/ui";

function formatRelativeDate(iso: string | null): string {
  if (!iso) return "Recently";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [matchedOnly, setMatchedOnly] = useState(true);
  const [lastStats, setLastStats] = useState<PipelineStats | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const { data: preference } = useQuery({
    queryKey: ["preferences"],
    queryFn: preferencesApi.get,
  });

  const { data: telegramConfig } = useQuery({
    queryKey: ["telegram"],
    queryFn: telegramApi.get,
  });

  const {
    data: jobs = [],
    isLoading: jobsLoading,
  } = useQuery({
    queryKey: ["jobs", "history", matchedOnly],
    queryFn: () => jobsApi.history({ matched: matchedOnly }),
  });

  const runMutation = useMutation({
    mutationFn: jobsApi.trigger,
    onSuccess: (res) => {
      setRunError(null);
      setLastStats(res.stats);
      queryClient.invalidateQueries({ queryKey: ["jobs", "history"] });
    },
    onError: (err) => {
      setRunError(
        err instanceof ApiClientError
          ? err.message
          : "Pipeline run failed. Please try again.",
      );
    },
  });

  const matchedCount = jobs.filter((j) => j.matched).length;
  const notifiedCount = jobs.filter((j) => j.notified).length;
  const topSkills = preference?.skills.slice(0, 3).join(", ");
  const minScore = preference?.minScore ?? 75;
  const botConnected = Boolean(telegramConfig?.chatId);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Typography variant="h2">AI Matched Jobs</Typography>
          <Typography variant="p" className="mt-1">
            {topSkills
              ? `Scraped and scored against your ${topSkills} profile`
              : "Scraped and scored against your job preferences"}
          </Typography>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/preferences"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-app-border bg-app-surface px-3.5 text-sm font-medium text-app-text transition hover:border-app-border-active hover:bg-app-hover"
          >
            <SlidersIcon className="size-4 text-app-muted" />
            <span>Preferences</span>
          </Link>

          <Button
            onClick={() => runMutation.mutate()}
            loading={runMutation.isPending}
          >
            <BoltIcon className="size-4" />
            <span>Run Pipeline</span>
          </Button>
        </div>
      </div>

      {/* Pipeline Feedback Banners */}
      {runError && (
        <div className="rounded-lg border border-app-danger/40 bg-app-danger-bg px-4 py-3 text-sm text-app-danger-text">
          {runError}
        </div>
      )}

      {lastStats && (
        <div className="rounded-lg border border-app-border-active/60 bg-app-glow px-4 py-3 text-sm text-app-primary-text">
          Pipeline complete — Fetched <strong>{lastStats.fetched}</strong> jobs,
          evaluated <strong>{lastStats.evaluated}</strong>, matched{" "}
          <strong>{lastStats.matched}</strong>, sent{" "}
          <strong>{lastStats.notified}</strong> Telegram alerts.
        </div>
      )}

      {/* KPI Row (matches Screen 2) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-app-muted">
            High Relevance (≥{minScore}%)
          </p>
          <p className="mt-2 text-3xl font-bold text-app-primary">
            {matchedCount} {matchedCount === 1 ? "Job" : "Jobs"}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-app-muted">
            Telegram Alerts Sent
          </p>
          <p className="mt-2 text-3xl font-bold text-app-text">
            {notifiedCount} Sent
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-app-muted">
            Bot Status
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <span
              className={`size-2.5 rounded-full ${
                botConnected ? "bg-app-primary" : "bg-app-dim"
              }`}
            />
            {botConnected ? (
              <span className="text-base font-semibold text-app-text">
                Connected &amp; Active
              </span>
            ) : (
              <Link
                href="/telegram"
                className="text-base font-semibold text-app-primary-text hover:underline"
              >
                Setup Required →
              </Link>
            )}
          </div>
        </Card>
      </div>

      {/* Filter Toggle */}
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-app-border bg-app-surface p-1">
          <button
            type="button"
            onClick={() => setMatchedOnly(true)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              matchedOnly
                ? "bg-app-glow text-app-primary-text border border-app-border-active/60"
                : "text-app-muted hover:text-app-text"
            }`}
          >
            Matched Only
          </button>
          <button
            type="button"
            onClick={() => setMatchedOnly(false)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              !matchedOnly
                ? "bg-app-glow text-app-primary-text border border-app-border-active/60"
                : "text-app-muted hover:text-app-text"
            }`}
          >
            All Evaluated
          </button>
        </div>

        <span className="text-xs text-app-dim">
          Showing {jobs.length} {jobs.length === 1 ? "result" : "results"}
        </span>
      </div>

      {/* Job Feed */}
      {jobsLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="h-32 animate-pulse bg-app-surface/60" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card className="p-10 text-center">
          <Typography variant="h4">No jobs found yet</Typography>
          <Typography variant="p" className="mt-1.5">
            Click <strong>Run Pipeline</strong> above to fetch and score new
            openings right now.
          </Typography>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {jobs.map((job, idx) => {
            const isTopHighlight = idx === 0 && job.matched;
            const companyInitial =
              job.company.trim().charAt(0).toUpperCase() || "J";

            return (
              <Card
                key={job.id}
                className={`p-5 transition ${
                  isTopHighlight
                    ? "border-app-border-active/70"
                    : "hover:border-app-border-active/40"
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3.5">
                    <div
                      className={`grid size-11 shrink-0 place-items-center rounded-lg border border-app-border bg-app-hover text-base font-bold ${
                        isTopHighlight
                          ? "text-app-primary"
                          : "text-app-text"
                      }`}
                    >
                      {companyInitial}
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <Typography variant="h4" className="truncate">
                        {job.title}
                      </Typography>

                      <p className="text-xs text-app-muted">
                        {job.company}
                        {" • "}
                        {job.isRemote ? "Remote" : job.location || "India"}
                        {" • "}
                        Posted {formatRelativeDate(job.postedAt ?? job.seenAt)}
                        {job.notified && " • Alerted via Telegram"}
                      </p>

                      <p className="text-sm leading-relaxed text-app-secondary">
                        {job.reason}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Badge>{job.source}</Badge>
                        {job.salary && <Badge>{job.salary}</Badge>}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 sm:pt-0.5">
                    <Badge variant={job.matched ? "primary" : "neutral"}>
                      {job.score}% Match
                    </Badge>

                    {job.applyLink && (
                      <a
                        href={job.applyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                          isTopHighlight
                            ? "bg-app-primary text-[#052e16] hover:bg-app-primary-hover"
                            : "border border-app-border bg-app-hover text-app-text hover:border-app-border-active"
                        }`}
                      >
                        <span>Apply</span>
                        <ArrowUpRightIcon />
                      </a>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
