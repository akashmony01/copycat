"use client";

import { useState, useCallback } from "react";

interface SSEState<T> {
  status: "idle" | "connecting" | "streaming" | "complete" | "error";
  progress: number;
  message: string;
  result: T | null;
  error: string | null;
  start: () => void;
}

export function useSSE<T>(url: string, body: object): SSEState<T> {
  const [status, setStatus] = useState<SSEState<T>["status"]>("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    setStatus("connecting");
    setProgress(0);
    setMessage("");
    setResult(null);
    setError(null);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      setStatus("streaming");

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";

        for (const chunk of chunks) {
          const eventMatch = chunk.match(/^event: (.+)$/m);
          const dataMatch = chunk.match(/^data: (.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const event = eventMatch[1];
          const data = JSON.parse(dataMatch[1]);

          if (event === "status") {
            setProgress(data.progress);
            setMessage(data.message);
          } else if (event === "complete") {
            setResult(data as T);
            setStatus("complete");
          } else if (event === "error") {
            setError(data.message);
            setStatus("error");
          }
        }
      }
    } catch (err) {
      setError(String(err));
      setStatus("error");
    }
  }, [url, body]);

  return { status, progress, message, result, error, start };
}
