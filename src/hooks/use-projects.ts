"use client";

import useSWR from "swr";
import type { ProjectWithPages } from "@/lib/types/project";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function useProjects() {
  return useSWR<{ projects: ProjectWithPages[] }>("/api/projects", fetcher);
}

export function useProject(projectId: string | null) {
  return useSWR<ProjectWithPages>(
    projectId ? `/api/projects/${projectId}` : null,
    fetcher
  );
}
