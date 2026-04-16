"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { SectionOverlayLayer } from "./section-overlay-layer";
import { SectionPopover } from "./section-popover";
import { ComparisonToggle } from "./comparison-toggle";
import { usePreviewStore, type SectionRect } from "@/lib/store/preview-store";
import type { Section } from "@/lib/types/project";

interface Props {
  projectId: string;
  pageId: string;
  sections: Section[];
  onSectionUpdate: () => void;
}

export function PagePreview({
  projectId,
  pageId,
  sections,
  onSectionUpdate,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [iframeHeight, setIframeHeight] = useState(800);

  const {
    activeSectionId,
    setActiveSectionId,
    sectionRects,
    setSectionRects,
    comparisonMode,
  } = usePreviewStore();

  const activeSection = sections.find((s) => s.id === activeSectionId);

  const handleMessage = useCallback(
    (e: MessageEvent) => {
      if (e.data?.type === "copycat-section-rects") {
        const rects = e.data.rects as (SectionRect & {
          sectionId: string;
          sectionName: string;
        })[];
        setSectionRects(rects);

        // Auto-size iframe to content
        if (rects.length > 0) {
          const maxBottom = Math.max(
            ...rects.map((r) => r.top + r.height)
          );
          setIframeHeight(Math.max(600, maxBottom + 100));
        }
      }

      if (e.data?.type === "copycat-click") {
        const { x, y } = e.data;
        // Find which section was clicked
        const clicked = sectionRects.find(
          (r) =>
            x >= r.left &&
            x <= r.left + r.width &&
            y >= r.top &&
            y <= r.top + r.height
        ) as (SectionRect & { sectionId?: string }) | undefined;

        if (clicked?.sectionId) {
          setActiveSectionId(
            clicked.sectionId === activeSectionId
              ? null
              : clicked.sectionId
          );
        }
      }
    },
    [sectionRects, activeSectionId, setActiveSectionId, setSectionRects]
  );

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleMessage]);

  const previewUrl =
    comparisonMode === "original"
      ? `/preview/${projectId}/${pageId}?mode=original`
      : `/preview/${projectId}/${pageId}`;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[var(--sidebar-bg)] border-b border-[var(--sidebar-border)]">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-medium">Preview</h2>
          <span className="text-xs text-[var(--muted)]">
            {sections.filter((s) => !s.excluded).length} sections
          </span>
        </div>
        <ComparisonToggle />
      </div>

      {/* Preview area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-[#0a0a0a] relative"
      >
        {comparisonMode === "split" ? (
          <div className="flex h-full">
            <div className="w-1/2 border-r border-[var(--card-border)]">
              <div className="text-xs text-center py-1 bg-[var(--card-bg)] text-[var(--muted)]">
                Original
              </div>
              <iframe
                src={`/preview/${projectId}/${pageId}?mode=original`}
                className="w-full border-0"
                style={{ height: iframeHeight }}
              />
            </div>
            <div className="w-1/2">
              <div className="text-xs text-center py-1 bg-[var(--card-bg)] text-[var(--muted)]">
                Reconstructed
              </div>
              <div className="relative">
                <iframe
                  ref={iframeRef}
                  src={`/preview/${projectId}/${pageId}`}
                  className="w-full border-0"
                  style={{ height: iframeHeight }}
                />
                <SectionOverlayLayer sections={sections} />
              </div>
            </div>
          </div>
        ) : (
          <div className="relative">
            <iframe
              ref={iframeRef}
              src={previewUrl}
              className="w-full border-0"
              style={{ height: iframeHeight }}
            />
            {comparisonMode === "reconstructed" && (
              <SectionOverlayLayer sections={sections} />
            )}
          </div>
        )}

        {/* Section popover */}
        {activeSection && (
          <SectionPopover
            section={activeSection}
            projectId={projectId}
            pageId={pageId}
            onClose={() => setActiveSectionId(null)}
            onUpdate={onSectionUpdate}
          />
        )}
      </div>
    </div>
  );
}
