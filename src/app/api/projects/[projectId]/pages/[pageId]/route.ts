import { NextResponse } from "next/server";
import { getDb, getPageDir } from "@/lib/db";
import { removeDir } from "@/lib/utils/file-helpers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string; pageId: string }> }
) {
  const { projectId, pageId } = await params;
  const db = getDb();

  const page = db
    .prepare("SELECT * FROM pages WHERE id = ? AND project_id = ?")
    .get(pageId, projectId);

  if (!page) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  const sections = db
    .prepare(
      "SELECT * FROM sections WHERE page_id = ? ORDER BY order_index ASC"
    )
    .all(pageId)
    .map((s) => ({
      ...(s as Record<string, unknown>),
      excluded: Boolean((s as Record<string, unknown>).excluded),
    }));

  return NextResponse.json({ ...(page as object), sections });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ projectId: string; pageId: string }> }
) {
  const { projectId, pageId } = await params;
  const db = getDb();

  db.prepare("DELETE FROM pages WHERE id = ? AND project_id = ?").run(
    pageId,
    projectId
  );
  removeDir(getPageDir(projectId, pageId));

  return NextResponse.json({ success: true });
}
