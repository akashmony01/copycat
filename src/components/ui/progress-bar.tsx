"use client";

interface ProgressBarProps {
  progress: number;
  message?: string;
}

export function ProgressBar({ progress, message }: ProgressBarProps) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        {message && (
          <span className="text-xs text-[var(--muted)]">{message}</span>
        )}
        <span className="text-xs text-[var(--muted)]">{Math.round(progress)}%</span>
      </div>
      <div className="w-full h-2 bg-[var(--card-bg)] rounded-full overflow-hidden">
        <div
          className="h-full bg-[var(--accent)] rounded-full transition-all duration-300 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
    </div>
  );
}
