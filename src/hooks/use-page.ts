"use client";

import useSWR from "swr";
import type { PageWithSections } from "@/lib/types/project";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function usePage(projectId: string | null, pageId: string | null) {
  return useSWR<PageWithSections>(
    projectId && pageId
      ? `/api/projects/${projectId}/pages/${pageId}`
      : null,
    fetcher
  );
}
