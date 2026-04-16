"use client";

import { use, useEffect } from "react";
import { usePage } from "@/hooks/use-page";
import { useProjectStore } from "@/lib/store/project-store";
import { PagePreview } from "@/components/preview/page-preview";

export default function PageViewPage({
  params,
}: {
  params: Promise<{ projectId: string; pageId: string }>;
}) {
  const { projectId, pageId } = use(params);
  const { data: page, mutate } = usePage(projectId, pageId);
  const { selectPage } = useProjectStore();

  useEffect(() => {
    selectPage(projectId, pageId);
  }, [projectId, pageId, selectPage]);

  if (!page) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--muted)]">
        Loading...
      </div>
    );
  }

  if (page.status === "error") {
    return (
      <div className="flex items-center justify-center h-full text-[var(--danger)]">
        <div className="text-center">
          <h2 className="text-lg font-medium mb-2">Failed to process page</h2>
          <p className="text-sm text-[var(--muted)]">
            {page.error_message || "Unknown error"}
          </p>
        </div>
      </div>
    );
  }

  if (page.status !== "ready") {
    return (
      <div className="flex items-center justify-center h-full text-[var(--muted)]">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-sm">Processing page...</p>
        </div>
      </div>
    );
  }

  return (
    <PagePreview
      projectId={projectId}
      pageId={pageId}
      sections={page.sections || []}
      onSectionUpdate={() => mutate()}
    />
  );
}
