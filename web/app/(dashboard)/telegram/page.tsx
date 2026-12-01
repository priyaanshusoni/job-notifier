"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError, telegramApi } from "@/lib/api";
import Typography from "@/app/_components/Typography";
import { Badge, Card } from "@/app/_components/ui";
import TelegramForm from "@/app/_components/TelegramForm";

export default function TelegramPage() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: config, isLoading } = useQuery({
    queryKey: ["telegram"],
    queryFn: telegramApi.get,
  });

  const saveMutation = useMutation({
    mutationFn: ({ botToken, chatId }: { botToken: string; chatId: string }) =>
      telegramApi.save(botToken, chatId),
    onSuccess: (updated) => {
      setError(null);
      setNotice("Telegram configuration updated.");
      queryClient.setQueryData(["telegram"], updated);
    },
    onError: (err) => {
      setNotice(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save Telegram configuration.",
      );
    },
  });

  const testMutation = useMutation({
    mutationFn: telegramApi.test,
    onSuccess: () => {
      setError(null);
      setNotice("Test message delivered! Check your Telegram chat.");
    },
    onError: (err) => {
      setNotice(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not send test message.",
      );
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography variant="h2">Telegram Bot</Typography>
          <Typography variant="p" className="mt-1">
            Connect your personal Telegram bot to receive matched job digests.
          </Typography>
        </div>

        <Badge variant={config ? "primary" : "neutral"}>
          {config ? "Connected" : "Not Configured"}
        </Badge>
      </div>

      <Card className="p-6">
        {isLoading ? (
          <p className="text-sm text-app-muted">Loading Telegram config...</p>
        ) : (
          <TelegramForm
            key={config?.updatedAt ?? "empty"}
            initialChatId={config?.chatId ?? ""}
            maskedToken={config?.botToken ?? null}
            saving={saveMutation.isPending}
            testing={testMutation.isPending}
            error={error}
            notice={notice}
            onSave={async (botToken, chatId) => {
              await saveMutation.mutateAsync({ botToken, chatId });
            }}
            onTest={
              config
                ? async () => {
                    await testMutation.mutateAsync();
                  }
                : undefined
            }
          />
        )}
      </Card>
    </div>
  );
}
