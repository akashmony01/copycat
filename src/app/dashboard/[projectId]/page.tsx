"use client";

import { use, useState } from "react";
import { useProject } from "@/hooks/use-projects";
import { useProjectStore } from "@/lib/store/project-store";
import { AddPageModal } from "@/components/fetch/add-page-modal";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const { data: project, mutate } = useProject(projectId);
  const { selectProject } = useProjectStore();
  const [showAddPage, setShowAddPage] = useState(false);
  const router = useRouter();

  useEffect(() => {
    selectProject(projectId);
  }, [projectId, selectProject]);

  if (!project) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--muted)]">
        Loading...
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              {project.pages?.length || 0} page
              {(project.pages?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
          <Button onClick={() => setShowAddPage(true)}>+ Add Page</Button>
        </div>

        {(!project.pages || project.pages.length === 0) ? (
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-12 text-center">
            <svg
              className="mx-auto mb-4 w-12 h-12 text-[var(--muted)] opacity-50"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
              />
            </svg>
            <h3 className="text-lg font-medium mb-2">No pages yet</h3>
            <p className="text-sm text-[var(--muted)] mb-6">
              Add a web page by entering its URL to start decomposing it into
              sections.
            </p>
            <Button onClick={() => setShowAddPage(true)}>
              Add Your First Page
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {project.pages.map((page) => (
              <div
                key={page.id}
                className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg p-4 flex items-center justify-between cursor-pointer hover:border-[var(--accent)]/50 transition-colors"
                onClick={() =>
                  router.push(`/dashboard/${projectId}/${page.id}`)
                }
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium truncate">
                      {page.title || "Untitled Page"}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        page.status === "ready"
                          ? "bg-green-500/10 text-green-400"
                          : page.status === "error"
                          ? "bg-red-500/10 text-red-400"
                          : page.status === "fetching"
                          ? "bg-yellow-500/10 text-yellow-400"
                          : "bg-gray-500/10 text-gray-400"
                      }`}
                    >
                      {page.status}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--muted)] truncate mt-0.5">
                    {page.url}
                  </p>
                </div>
                <div className="text-sm text-[var(--muted)] ml-4">
                  {page.section_count} sections
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AddPageModal
        open={showAddPage}
        onClose={() => setShowAddPage(false)}
        projectId={projectId}
        onComplete={() => {
          mutate();
          setShowAddPage(false);
        }}
      />
    </div>
  );
}
