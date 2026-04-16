"use client";

export default function DashboardPage() {
  return (
    <div className="flex items-center justify-center h-full text-[var(--muted)]">
      <div className="text-center">
        <svg
          className="mx-auto mb-4 w-16 h-16 opacity-30"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
        <h2 className="text-xl font-medium mb-2">Welcome to Copycat</h2>
        <p className="text-sm">
          Create a project or select one from the sidebar to get started.
        </p>
      </div>
    </div>
  );
}
