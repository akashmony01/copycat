"use client";

export function StatusBar() {
  return (
    <div className="h-7 bg-[var(--sidebar-bg)] border-t border-[var(--sidebar-border)] flex items-center px-4">
      <span className="text-xs text-[var(--muted)]">Ready</span>
    </div>
  );
}
