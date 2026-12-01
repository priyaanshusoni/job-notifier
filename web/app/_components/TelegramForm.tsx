"use client";

import { useState, type FormEvent } from "react";
import { InfoIcon } from "@/app/_components/Svg";
import { Button, Input } from "@/app/_components/ui";

interface TelegramFormProps {
  initialChatId?: string;
  maskedToken?: string | null;
  submitLabel?: string;
  saving?: boolean;
  testing?: boolean;
  error?: string | null;
  notice?: string | null;
  onSave: (botToken: string, chatId: string) => Promise<void> | void;
  onTest?: () => Promise<void> | void;
}

export default function TelegramForm({
  initialChatId = "",
  maskedToken,
  submitLabel = "Save Telegram Config",
  saving = false,
  testing = false,
  error,
  notice,
  onSave,
  onTest,
}: TelegramFormProps) {
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState(initialChatId);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!botToken.trim()) {
      setLocalError("Enter your Telegram bot token from @BotFather.");
      return;
    }
    if (!/^-?\d+$/.test(chatId.trim())) {
      setLocalError("Chat ID must be a valid number (e.g. 123456789).");
      return;
    }

    await onSave(botToken.trim(), chatId.trim());
    setBotToken("");
  }

  const displayError = localError || error;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {displayError && (
        <div className="rounded-lg border border-app-danger/40 bg-app-danger-bg px-3.5 py-2.5 text-sm text-app-danger-text">
          {displayError}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-app-border-active/60 bg-app-glow px-3.5 py-2.5 text-sm text-app-primary-text">
          {notice}
        </div>
      )}

      <Input
        id="botToken"
        label="Bot Token"
        type="password"
        value={botToken}
        onChange={(e) => setBotToken(e.target.value)}
        placeholder={
          maskedToken
            ? `Saved (${maskedToken}) — paste new token to update`
            : "1234567890:AAF..."
        }
        hint="Create a bot via @BotFather on Telegram. Stored encrypted with AES-256-GCM."
      />

      <Input
        id="chatId"
        label="Chat ID"
        type="text"
        value={chatId}
        onChange={(e) => setChatId(e.target.value)}
        placeholder="1248949955"
        rightLabel={
          <div className="group relative inline-flex items-center">
            <button
              type="button"
              aria-label="How to get your Telegram Chat ID"
              className="inline-flex items-center gap-1 text-xs text-app-muted transition hover:text-app-primary-text focus-visible:text-app-primary-text focus-visible:outline-none cursor-help"
            >
              <InfoIcon className="size-3.5" />
              <span>How to find</span>
            </button>

            <div
              role="tooltip"
              className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-80 rounded-xl border border-app-border bg-app-surface p-3.5 text-xs leading-relaxed text-app-secondary opacity-0 shadow-xl transition duration-150 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100"
            >
              <p className="font-semibold text-app-text">
                Steps to Retrieve Chat ID
              </p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-app-muted">
                <li>
                  <strong className="text-app-secondary">Send a message:</strong>{" "}
                  Send at least one message to your bot (or target group/channel)
                  on Telegram.
                </li>
                <li>
                  <strong className="text-app-secondary">Call API:</strong> Open
                  this URL in your browser (replace{" "}
                  <code className="rounded bg-app-hover px-1 py-0.5 text-[11px] text-app-primary-text">
                    &lt;YOUR_BOT_TOKEN&gt;
                  </code>
                  ):
                  <code className="mt-1 block break-all rounded border border-app-border bg-app-bg p-1.5 text-[11px] text-app-text">
                    https://api.telegram.org/bot&lt;YOUR_BOT_TOKEN&gt;/getUpdates
                  </code>
                </li>
                <li>
                  <strong className="text-app-secondary">Extract ID:</strong>{" "}
                  Copy{" "}
                  <code className="rounded bg-app-hover px-1 py-0.5 text-[11px] text-app-primary-text">
                    result[0].message.chat.id
                  </code>{" "}
                  for private chats, or{" "}
                  <code className="rounded bg-app-hover px-1 py-0.5 text-[11px] text-app-primary-text">
                    result[0].channel_post.chat.id
                  </code>{" "}
                  for channels.
                </li>
              </ol>
            </div>
          </div>
        }
        hint="Hover the info icon above for steps to get your Chat ID via the Telegram Bot API."
      />

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {onTest && (
          <Button
            type="button"
            variant="secondary"
            loading={testing}
            onClick={onTest}
          >
            Send Test Message
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
