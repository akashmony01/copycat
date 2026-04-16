"use client";

import { useRouter } from "next/navigation";
import { useProjectStore } from "@/lib/store/project-store";
import type { PageSummary } from "@/lib/types/project";

interface Props {
  page: PageSummary;
  projectId: string;
  isSelected: boolean;
}

export function SidebarPageItem({ page, projectId, isSelected }: Props) {
  const router = useRouter();
  const { selectPage } = useProjectStore();

  const handleClick = () => {
    selectPage(projectId, page.id);
    router.push(`/dashboard/${projectId}/${page.id}`);
  };

  const statusIcon = {
    pending: "text-[var(--muted)]",
    fetching: "text-yellow-400 animate-pulse",
    ready: "text-[var(--success)]",
    error: "text-[var(--danger)]",
  }[page.status];

  const displayTitle =
    page.title || new URL(page.url).pathname.replace(/\/$/, "") || "Home";

  return (
    <div
      className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors text-sm ${
        isSelected
          ? "bg-[var(--accent)]/10 text-[var(--accent)]"
          : "hover:bg-[var(--card-bg)] text-[var(--foreground)]/70"
      }`}
      onClick={handleClick}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusIcon}`}>
        <span className="block w-full h-full rounded-full bg-current" />
      </span>
      <span className="truncate">{displayTitle}</span>
      {page.section_count > 0 && (
        <span className="ml-auto text-xs text-[var(--muted)]">
          {page.section_count}
        </span>
      )}
    </div>
  );
}
