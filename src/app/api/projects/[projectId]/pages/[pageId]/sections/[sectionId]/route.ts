import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function PATCH(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ projectId: string; pageId: string; sectionId: string }>;
  }
) {
  const { sectionId } = await params;
  const body = await request.json();
  const db = getDb();

  const section = db
    .prepare("SELECT * FROM sections WHERE id = ?")
    .get(sectionId);

  if (!section) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  if (body.name !== undefined) {
    db.prepare("UPDATE sections SET name = ? WHERE id = ?").run(
      body.name,
      sectionId
    );
  }

  if (body.excluded !== undefined) {
    db.prepare("UPDATE sections SET excluded = ? WHERE id = ?").run(
      body.excluded ? 1 : 0,
      sectionId
    );
  }

  const updated = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId);
  return NextResponse.json({
    ...(updated as Record<string, unknown>),
    excluded: Boolean((updated as Record<string, unknown>).excluded),
  });
}
