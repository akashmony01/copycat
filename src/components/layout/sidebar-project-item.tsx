"use client";

import { useRouter } from "next/navigation";
import { useProjectStore } from "@/lib/store/project-store";
import { SidebarPageItem } from "./sidebar-page-item";
import type { ProjectWithPages } from "@/lib/types/project";

interface Props {
  project: ProjectWithPages;
  isSelected: boolean;
  selectedPageId: string | null;
  onMutate: () => void;
}

export function SidebarProjectItem({
  project,
  isSelected,
  selectedPageId,
  onMutate,
}: Props) {
  const router = useRouter();
  const { expandedProjects, toggleProjectExpanded, selectProject } =
    useProjectStore();
  const isExpanded = expandedProjects.has(project.id);

  const handleClick = () => {
    selectProject(project.id);
    router.push(`/dashboard/${project.id}`);
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete project "${project.name}"? This cannot be undone.`)) return;
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    onMutate();
    router.push("/dashboard");
  };

  return (
    <div>
      <div
        className={`group flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
          isSelected && !selectedPageId
            ? "bg-[var(--accent)]/10 text-[var(--accent)]"
            : "hover:bg-[var(--card-bg)] text-[var(--foreground)]"
        }`}
        onClick={handleClick}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleProjectExpanded(project.id);
          }}
          className="flex-shrink-0 p-0.5 text-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="currentColor"
            className={`transition-transform ${isExpanded ? "rotate-90" : ""}`}
          >
            <path d="M4.5 2l4 4-4 4" />
          </svg>
        </button>

        <svg
          className="w-4 h-4 flex-shrink-0 text-[var(--muted)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z"
          />
        </svg>

        <span className="flex-1 text-sm truncate">{project.name}</span>

        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 p-0.5 text-[var(--muted)] hover:text-[var(--danger)] transition-all"
          title="Delete project"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
          </svg>
        </button>
      </div>

      {isExpanded && project.pages && project.pages.length > 0 && (
        <div className="ml-5 mt-0.5 space-y-0.5">
          {project.pages.map((page) => (
            <SidebarPageItem
              key={page.id}
              page={page}
              projectId={project.id}
              isSelected={selectedPageId === page.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
