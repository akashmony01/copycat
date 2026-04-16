import { NextResponse } from "next/server";
import { getDb, getProjectDir } from "@/lib/db";
import { removeDir } from "@/lib/utils/file-helpers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const pages = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM sections WHERE page_id = p.id) as section_count
       FROM pages p
       WHERE p.project_id = ?
       ORDER BY p.created_at ASC`
    )
    .all(projectId);

  return NextResponse.json({ ...(project as object), pages });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const db = getDb();

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM projects WHERE id = ?").run(projectId);
  removeDir(getProjectDir(projectId));

  return NextResponse.json({ success: true });
}
