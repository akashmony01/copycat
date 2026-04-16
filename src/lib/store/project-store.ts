"use client";

import { create } from "zustand";

interface ProjectStore {
  selectedProjectId: string | null;
  selectedPageId: string | null;
  expandedProjects: Set<string>;
  selectProject: (id: string) => void;
  selectPage: (projectId: string, pageId: string) => void;
  toggleProjectExpanded: (id: string) => void;
  clearSelection: () => void;
}

export const useProjectStore = create<ProjectStore>((set) => ({
  selectedProjectId: null,
  selectedPageId: null,
  expandedProjects: new Set(),
  selectProject: (id) =>
    set((state) => ({
      selectedProjectId: id,
      selectedPageId: null,
      expandedProjects: new Set([...state.expandedProjects, id]),
    })),
  selectPage: (projectId, pageId) =>
    set((state) => ({
      selectedProjectId: projectId,
      selectedPageId: pageId,
      expandedProjects: new Set([...state.expandedProjects, projectId]),
    })),
  toggleProjectExpanded: (id) =>
    set((state) => {
      const next = new Set(state.expandedProjects);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { expandedProjects: next };
    }),
  clearSelection: () =>
    set({ selectedProjectId: null, selectedPageId: null }),
}));
