import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const db = getDb();

  const pages = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM sections WHERE page_id = p.id) as section_count
       FROM pages p
       WHERE p.project_id = ?
       ORDER BY p.created_at ASC`
    )
    .all(projectId);

  return NextResponse.json({ pages });
}
