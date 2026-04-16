"use client";

import { SectionOverlay } from "./section-overlay";
import { usePreviewStore } from "@/lib/store/preview-store";
import type { Section } from "@/lib/types/project";

interface Props {
  sections: Section[];
}

export function SectionOverlayLayer({ sections }: Props) {
  const { sectionRects } = usePreviewStore();

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 10 }}
    >
      {(sectionRects as Array<{
        index: number;
        top: number;
        left: number;
        width: number;
        height: number;
        sectionId?: string;
        sectionName?: string;
      }>).map((rect) => {
        const section = sections.find((s) => s.id === rect.sectionId);
        if (!section || section.excluded) return null;

        return (
          <SectionOverlay
            key={section.id}
            section={section}
            rect={rect}
          />
        );
      })}
    </div>
  );
}
