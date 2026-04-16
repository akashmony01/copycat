"use client";

import { create } from "zustand";

export interface SectionRect {
  index: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

interface PreviewStore {
  activeSectionId: string | null;
  hoveredSectionId: string | null;
  sectionRects: SectionRect[];
  comparisonMode: "reconstructed" | "original" | "split";
  setActiveSectionId: (id: string | null) => void;
  setHoveredSectionId: (id: string | null) => void;
  setSectionRects: (rects: SectionRect[]) => void;
  setComparisonMode: (mode: "reconstructed" | "original" | "split") => void;
}

export const usePreviewStore = create<PreviewStore>((set) => ({
  activeSectionId: null,
  hoveredSectionId: null,
  sectionRects: [],
  comparisonMode: "reconstructed",
  setActiveSectionId: (id) => set({ activeSectionId: id }),
  setHoveredSectionId: (id) => set({ hoveredSectionId: id }),
  setSectionRects: (rects) => set({ sectionRects: rects }),
  setComparisonMode: (mode) => set({ comparisonMode: mode }),
}));
