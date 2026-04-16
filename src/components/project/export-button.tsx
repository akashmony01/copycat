"use client";

import { Button } from "@/components/ui/button";

interface Props {
  projectId: string;
}

export function ExportButton({ projectId }: Props) {
  const handleExport = () => {
    window.open(`/api/projects/${projectId}/export`, "_blank");
  };

  return (
    <Button variant="secondary" size="sm" onClick={handleExport}>
      <svg
        className="w-4 h-4 mr-1.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
        />
      </svg>
      Export ZIP
    </Button>
  );
}
