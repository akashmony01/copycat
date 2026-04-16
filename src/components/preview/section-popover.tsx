"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Section } from "@/lib/types/project";

interface Props {
  section: Section;
  projectId: string;
  pageId: string;
  onClose: () => void;
  onUpdate: () => void;
}

export function SectionPopover({
  section,
  projectId,
  pageId,
  onClose,
  onUpdate,
}: Props) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(section.name);

  const handleRename = async () => {
    if (!newName.trim() || newName === section.name) {
      setIsRenaming(false);
      return;
    }
    await fetch(
      `/api/projects/${projectId}/pages/${pageId}/sections/${section.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      }
    );
    setIsRenaming(false);
    onUpdate();
  };

  const handleToggleExclude = async () => {
    await fetch(
      `/api/projects/${projectId}/pages/${pageId}/sections/${section.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excluded: !section.excluded }),
      }
    );
    onUpdate();
  };

  return (
    <div className="fixed top-4 right-4 z-50 w-72 bg-[var(--sidebar-bg)] border border-[var(--card-border)] rounded-xl shadow-2xl overflow-hidden">
      {/* Header */}
      <div
        className="px-4 py-3 border-b border-[var(--card-border)] flex items-center justify-between"
        style={{ borderLeftColor: section.color, borderLeftWidth: 3 }}
      >
        {isRenaming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRename();
            }}
            className="flex-1 flex gap-2"
          >
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
              className="h-7 text-sm"
            />
            <Button size="sm" type="submit">
              Save
            </Button>
          </form>
        ) : (
          <>
            <span className="font-medium text-sm">{section.name}</span>
            <button
              onClick={onClose}
              className="text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </>
        )}
      </div>

      {/* Info */}
      <div className="px-4 py-3 space-y-2 text-sm">
        <div className="flex justify-between text-[var(--muted)]">
          <span>Tag</span>
          <span className="font-mono text-[var(--foreground)]">
            &lt;{section.original_tag || "div"}&gt;
          </span>
        </div>
        <div className="flex justify-between text-[var(--muted)]">
          <span>CSS Rules</span>
          <span className="text-[var(--foreground)]">
            {section.css_rule_count}
          </span>
        </div>
        <div className="flex justify-between text-[var(--muted)]">
          <span>HTML File</span>
          <span className="font-mono text-xs text-[var(--foreground)]">
            {section.html_file}
          </span>
        </div>
        <div className="flex justify-between text-[var(--muted)]">
          <span>CSS File</span>
          <span className="font-mono text-xs text-[var(--foreground)]">
            {section.css_file}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-[var(--card-border)] flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setIsRenaming(true)}
          className="flex-1"
        >
          Rename
        </Button>
        <Button
          variant={section.excluded ? "primary" : "ghost"}
          size="sm"
          onClick={handleToggleExclude}
          className="flex-1"
        >
          {section.excluded ? "Include" : "Exclude"}
        </Button>
      </div>
    </div>
  );
}
