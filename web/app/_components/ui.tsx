"use client";

import {
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { MoonIcon, SunIcon } from "@/app/_components/Svg";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-app-primary text-[#052e16] font-semibold hover:bg-app-primary-hover disabled:opacity-60",
  secondary:
    "border border-app-border bg-app-hover text-app-text hover:border-app-border-active disabled:opacity-60",
  ghost:
    "text-app-muted hover:bg-app-hover hover:text-app-text disabled:opacity-60",
  danger:
    "border border-app-danger/40 bg-app-danger-bg text-app-danger-text hover:opacity-90 disabled:opacity-60",
};

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm transition cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-primary ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {loading ? "Working..." : children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  rightLabel?: ReactNode;
}

export function Input({
  label,
  hint,
  error,
  rightLabel,
  id,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="space-y-1.5">
      {(label || rightLabel) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label
              htmlFor={id}
              className="block text-[13px] font-medium text-app-secondary"
            >
              {label}
            </label>
          )}
          {rightLabel}
        </div>
      )}
      <input
        id={id}
        className={`h-10 w-full rounded-lg border bg-app-bg px-3 text-sm text-app-text placeholder:text-app-dim outline-none transition focus:border-app-border-active focus:ring-2 focus:ring-app-primary/20 ${
          error ? "border-app-danger" : "border-app-border"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs text-app-danger-text">{error}</p>
      ) : hint ? (
        <p className="text-xs text-app-dim">{hint}</p>
      ) : null}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

export function Textarea({
  label,
  hint,
  id,
  className = "",
  ...props
}: TextareaProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-[13px] font-medium text-app-secondary"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`w-full rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm text-app-text placeholder:text-app-dim outline-none transition focus:border-app-border-active focus:ring-2 focus:ring-app-primary/20 ${className}`}
        {...props}
      />
      {hint && <p className="text-xs text-app-dim">{hint}</p>}
    </div>
  );
}

interface TagInputProps {
  id?: string;
  label: string;
  placeholder?: string;
  hint?: string;
  values: string[];
  onChange: (next: string[]) => void;
}

export function TagInput({
  id,
  label,
  placeholder = "Type and press Enter...",
  hint,
  values,
  onChange,
}: TagInputProps) {
  const [draft, setDraft] = useState("");

  function commitTag(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingLower = new Set(values.map((v) => v.toLowerCase()));
    const merged = [...values];
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        merged.push(part);
      }
    }
    onChange(merged);
    setDraft("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitTag(draft);
    } else if (e.key === "Backspace" && !draft && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  }

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-app-secondary"
      >
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-app-border bg-app-bg p-2 focus-within:border-app-border-active focus-within:ring-2 focus-within:ring-app-primary/20">
        {values.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1.5 rounded-md border border-app-border bg-app-hover px-2.5 py-1 text-xs font-medium text-app-secondary"
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(values.filter((v) => v !== tag))}
              className="text-app-dim hover:text-app-text cursor-pointer"
              aria-label={`Remove ${tag}`}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => commitTag(draft)}
          placeholder={values.length === 0 ? placeholder : "Add another..."}
          className="min-w-[140px] flex-1 bg-transparent px-1 py-1 text-sm text-app-text placeholder:text-app-dim outline-none"
        />
      </div>
      {hint && <p className="text-xs text-app-dim">{hint}</p>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-app-border bg-app-surface ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: ReactNode;
  variant?: "neutral" | "primary";
  className?: string;
}) {
  const styles =
    variant === "primary"
      ? "border-app-border-active/60 bg-app-glow text-app-primary-text"
      : "border-app-border bg-app-hover text-app-secondary";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles} ${className}`}
    >
      {children}
    </span>
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      className={`inline-flex items-center gap-2 rounded-lg border border-app-border bg-app-hover px-2.5 py-1.5 text-xs font-medium text-app-secondary transition hover:border-app-border-active hover:text-app-text cursor-pointer ${className}`}
    >
      <SunIcon className="size-3.5 [[data-theme='light']_&]:hidden" />
      <MoonIcon className="hidden size-3.5 [[data-theme='light']_&]:block" />
      <span className="[[data-theme='light']_&]:hidden">Light</span>
      <span className="hidden [[data-theme='light']_&]:inline">Dark</span>
    </button>
  );
}
