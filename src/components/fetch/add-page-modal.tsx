"use client";

import { useState, useMemo } from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useSSE } from "@/hooks/use-sse";
import type { SSECompleteEvent } from "@/lib/types/api";

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  onComplete: () => void;
}

export function AddPageModal({ open, onClose, projectId, onComplete }: Props) {
  const [url, setUrl] = useState("");

  const fetchBody = useMemo(
    () => ({ projectId, url }),
    [projectId, url]
  );

  const { status, progress, message, error, start } =
    useSSE<SSECompleteEvent>("/api/fetch", fetchBody);

  const isFetching = status === "connecting" || status === "streaming";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || isFetching) return;
    start();
  };

  const handleClose = () => {
    if (isFetching) return;
    if (status === "complete") {
      onComplete();
    }
    setUrl("");
    onClose();
  };

  const isValidUrl = (s: string) => {
    try {
      new URL(s);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add Page">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-[var(--foreground)] mb-1.5">
            Page URL
          </label>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            type="url"
            disabled={isFetching}
            autoFocus
          />
          {url && !isValidUrl(url) && (
            <p className="text-xs text-[var(--danger)] mt-1">
              Please enter a valid URL
            </p>
          )}
        </div>

        {isFetching && (
          <div className="py-2">
            <ProgressBar progress={progress} message={message} />
          </div>
        )}

        {status === "complete" && (
          <div className="flex items-center gap-2 py-2 text-sm text-[var(--success)]">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 16A8 8 0 108 0a8 8 0 000 16zm3.78-9.72a.75.75 0 00-1.06-1.06L7 8.94 5.28 7.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.06 0l4.25-4.25z" />
            </svg>
            Page added successfully!
          </div>
        )}

        {error && (
          <div className="py-2 text-sm text-[var(--danger)]">
            Error: {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={handleClose} disabled={isFetching}>
            {status === "complete" ? "Done" : "Cancel"}
          </Button>
          {status !== "complete" && (
            <Button
              type="submit"
              disabled={!url.trim() || !isValidUrl(url) || isFetching}
            >
              {isFetching ? "Fetching..." : "Fetch Page"}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
