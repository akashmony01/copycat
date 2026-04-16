"use client";

import { usePreviewStore } from "@/lib/store/preview-store";

export function ComparisonToggle() {
  const { comparisonMode, setComparisonMode } = usePreviewStore();

  const modes = [
    { value: "reconstructed" as const, label: "Reconstructed" },
    { value: "original" as const, label: "Original" },
    { value: "split" as const, label: "Split" },
  ];

  return (
    <div className="flex items-center bg-[var(--card-bg)] rounded-lg p-0.5">
      {modes.map((mode) => (
        <button
          key={mode.value}
          onClick={() => setComparisonMode(mode.value)}
          className={`px-3 py-1 text-xs rounded-md transition-colors ${
            comparisonMode === mode.value
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
