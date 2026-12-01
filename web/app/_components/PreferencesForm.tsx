"use client";

import { useState, type FormEvent } from "react";
import { Button, Input, TagInput, Textarea } from "@/app/_components/ui";
import type { PreferenceInput, WorkMode } from "@/lib/types";

const WORK_MODES: { value: WorkMode; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "Onsite" },
];

const EXPERIENCE_OPTIONS = [
  "Fresher (0-1 years)",
  "1-3 years",
  "3-5 years",
  "5-8 years",
  "8+ years",
];

interface PreferencesFormProps {
  initial?: Partial<PreferenceInput> | null;
  submitLabel?: string;
  loading?: boolean;
  error?: string | null;
  savedNotice?: string | null;
  onSubmit: (data: PreferenceInput) => Promise<void> | void;
}

export default function PreferencesForm({
  initial,
  submitLabel = "Save Preferences",
  loading = false,
  error,
  savedNotice,
  onSubmit,
}: PreferencesFormProps) {
  const [roles, setRoles] = useState<string[]>(initial?.roles ?? []);
  const [skills, setSkills] = useState<string[]>(initial?.skills ?? []);
  const [location, setLocation] = useState<string[]>(
    initial?.location ?? ["India", "Remote"],
  );
  const [workMode, setWorkMode] = useState<WorkMode>(initial?.workMode ?? "any");
  const [minSalary, setMinSalary] = useState<string>(
    String(initial?.minSalary ?? 800000),
  );
  const [experience, setExperience] = useState<string>(
    initial?.experience ?? "1-3 years",
  );
  const [minScore, setMinScore] = useState<number>(initial?.minScore ?? 75);
  const [metaInfo, setMetaInfo] = useState<string>(initial?.metaInfo ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (roles.length === 0) {
      setLocalError("Add at least one target role.");
      return;
    }
    if (skills.length === 0) {
      setLocalError("Add at least one skill.");
      return;
    }
    if (location.length === 0) {
      setLocalError("Add at least one preferred location.");
      return;
    }

    await onSubmit({
      roles,
      skills,
      location,
      workMode,
      minSalary: Math.max(0, Number(minSalary) || 0),
      experience,
      minScore,
      metaInfo: metaInfo.trim() || null,
    });
  }

  const displayError = localError || error;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {displayError && (
        <div className="rounded-lg border border-app-danger/40 bg-app-danger-bg px-3.5 py-2.5 text-sm text-app-danger-text">
          {displayError}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-lg border border-app-border-active/60 bg-app-glow px-3.5 py-2.5 text-sm text-app-primary-text">
          {savedNotice}
        </div>
      )}

      <TagInput
        id="roles"
        label="Target Roles"
        placeholder="e.g. Full Stack Developer, React Developer"
        hint="Press Enter or comma after each role"
        values={roles}
        onChange={setRoles}
      />

      <TagInput
        id="skills"
        label="Core Skills"
        placeholder="e.g. TypeScript, Next.js, Node.js, PostgreSQL"
        values={skills}
        onChange={setSkills}
      />

      <TagInput
        id="location"
        label="Preferred Locations"
        placeholder="e.g. Bangalore, Jaipur, Remote"
        values={location}
        onChange={setLocation}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="block text-[13px] font-medium text-app-secondary">
            Work Mode
          </span>
          <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-app-border bg-app-bg p-1">
            {WORK_MODES.map((mode) => {
              const active = workMode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setWorkMode(mode.value)}
                  className={`h-8 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-app-glow text-app-primary-text border border-app-border-active"
                      : "text-app-muted hover:text-app-text"
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="experience"
            className="block text-[13px] font-medium text-app-secondary"
          >
            Experience Level
          </label>
          <select
            id="experience"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            className="h-10 w-full rounded-lg border border-app-border bg-app-bg px-3 text-sm text-app-text outline-none transition focus:border-app-border-active"
          >
            {EXPERIENCE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="minSalary"
          label="Minimum Salary (INR / year)"
          type="number"
          min={0}
          step={50000}
          value={minSalary}
          onChange={(e) => setMinSalary(e.target.value)}
          hint="Set 0 if salary filtering is not needed"
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="minScore"
              className="text-[13px] font-medium text-app-secondary"
            >
              Alert Match Threshold
            </label>
            <span className="text-xs font-semibold text-app-primary-text">
              {minScore}%+
            </span>
          </div>
          <input
            id="minScore"
            type="range"
            min={30}
            max={95}
            step={5}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="mt-2.5 w-full accent-app-primary cursor-pointer"
          />
          <p className="text-xs text-app-dim">
            Only jobs scoring at or above {minScore}/100 trigger Telegram alerts
          </p>
        </div>
      </div>

      <Textarea
        id="metaInfo"
        label="Extra Notes (Optional)"
        rows={3}
        value={metaInfo}
        onChange={(e) => setMetaInfo(e.target.value)}
        placeholder="e.g. Product-based companies, early-stage startups, avoid consulting firms"
      />

      <div className="flex justify-end pt-2">
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
