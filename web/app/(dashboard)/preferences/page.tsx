"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError, preferencesApi } from "@/lib/api";
import type { PreferenceInput } from "@/lib/types";
import Typography from "@/app/_components/Typography";
import { Card } from "@/app/_components/ui";
import PreferencesForm from "@/app/_components/PreferencesForm";

export default function PreferencesPage() {
  const queryClient = useQueryClient();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: preference, isLoading } = useQuery({
    queryKey: ["preferences"],
    queryFn: preferencesApi.get,
  });

  const saveMutation = useMutation({
    mutationFn: (input: PreferenceInput) => preferencesApi.save(input),
    onSuccess: (updated) => {
      setError(null);
      setSavedNotice("Preferences saved. Future pipeline runs will use these.");
      queryClient.setQueryData(["preferences"], updated);
    },
    onError: (err) => {
      setSavedNotice(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save preferences.",
      );
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <Typography variant="h2">AI Preferences</Typography>
        <Typography variant="p" className="mt-1">
          Configure the roles, skills, locations, and score threshold used to
          match jobs.
        </Typography>
      </div>

      <Card className="p-6">
        {isLoading ? (
          <p className="text-sm text-app-muted">Loading preferences...</p>
        ) : (
          <PreferencesForm
            key={preference?.updatedAt ?? "empty"}
            initial={preference}
            loading={saveMutation.isPending}
            error={error}
            savedNotice={savedNotice}
            onSubmit={async (data) => {
              await saveMutation.mutateAsync(data);
            }}
          />
        )}
      </Card>
    </div>
  );
}
