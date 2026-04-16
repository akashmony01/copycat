"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useProjects } from "@/hooks/use-projects";
import { useProjectStore } from "@/lib/store/project-store";
import { SidebarProjectItem } from "./sidebar-project-item";
import { NewProjectDialog } from "@/components/fetch/new-project-dialog";
import { Button } from "@/components/ui/button";

export function Sidebar() {
  const { data, mutate } = useProjects();
  const [showNewProject, setShowNewProject] = useState(false);
  const router = useRouter();
  const { selectedProjectId, selectedPageId } = useProjectStore();

  const projects = data?.projects ?? [];

  const handleProjectCreated = (projectId: string) => {
    mutate();
    router.push(`/dashboard/${projectId}`);
  };

  return (
    <aside className="w-64 flex-shrink-0 bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)] flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-4 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg
              className="w-6 h-6 text-[var(--accent)]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            <span className="font-bold text-lg">Copycat</span>
          </div>
        </div>
      </div>

      {/* Projects */}
      <div className="flex-1 overflow-y-auto px-2 py-3">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Projects
          </span>
          <button
            onClick={() => setShowNewProject(true)}
            className="text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
            title="New Project"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 2a.75.75 0 01.75.75v4.5h4.5a.75.75 0 010 1.5h-4.5v4.5a.75.75 0 01-1.5 0v-4.5h-4.5a.75.75 0 010-1.5h4.5v-4.5A.75.75 0 018 2z" />
            </svg>
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="px-2 py-8 text-center text-sm text-[var(--muted)]">
            <p className="mb-3">No projects yet</p>
            <Button size="sm" onClick={() => setShowNewProject(true)}>
              Create Project
            </Button>
          </div>
        ) : (
          <div className="space-y-0.5">
            {projects.map((project) => (
              <SidebarProjectItem
                key={project.id}
                project={project}
                isSelected={project.id === selectedProjectId}
                selectedPageId={selectedPageId}
                onMutate={mutate}
              />
            ))}
          </div>
        )}
      </div>

      {/* New Project Dialog */}
      <NewProjectDialog
        open={showNewProject}
        onClose={() => setShowNewProject(false)}
        onCreated={handleProjectCreated}
      />
    </aside>
  );
}
