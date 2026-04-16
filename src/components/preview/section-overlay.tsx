"use client";

import { usePreviewStore } from "@/lib/store/preview-store";
import { hexToRgba } from "@/lib/utils/colors";
import type { Section } from "@/lib/types/project";

interface Props {
  section: Section;
  rect: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

export function SectionOverlay({ section, rect }: Props) {
  const {
    activeSectionId,
    hoveredSectionId,
    setActiveSectionId,
    setHoveredSectionId,
  } = usePreviewStore();

  const isActive = activeSectionId === section.id;
  const isHovered = hoveredSectionId === section.id;

  return (
    <div
      className="absolute pointer-events-auto cursor-pointer transition-all duration-150"
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        border: `2px ${isActive ? "solid" : "dashed"} ${section.color}`,
        backgroundColor:
          isActive || isHovered
            ? hexToRgba(section.color, 0.08)
            : "transparent",
        zIndex: isActive ? 20 : 10,
      }}
      onClick={(e) => {
        e.stopPropagation();
        setActiveSectionId(isActive ? null : section.id);
      }}
      onMouseEnter={() => setHoveredSectionId(section.id)}
      onMouseLeave={() => setHoveredSectionId(null)}
    >
      {/* Section label */}
      <div
        className="absolute -top-6 left-0 px-2 py-0.5 rounded text-xs font-medium text-white whitespace-nowrap"
        style={{ backgroundColor: section.color }}
      >
        {section.name}
      </div>
    </div>
  );
}
