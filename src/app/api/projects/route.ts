import { NextResponse } from "next/server";
import { getDb, getProjectDir } from "@/lib/db";
import { nanoid } from "nanoid";
import { ensureDir } from "@/lib/utils/file-helpers";

export async function GET() {
  const db = getDb();
  const projects = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM pages WHERE project_id = p.id) as page_count
       FROM projects p
       ORDER BY p.updated_at DESC`
    )
    .all() as Array<{ id: string; name: string; created_at: string; updated_at: string; page_count: number }>;

  // Fetch pages for each project
  const projectsWithPages = projects.map((project) => {
    const pages = db
      .prepare(
        `SELECT p.*,
          (SELECT COUNT(*) FROM sections WHERE page_id = p.id) as section_count
         FROM pages p
         WHERE p.project_id = ?
         ORDER BY p.created_at ASC`
      )
      .all(project.id);
    return { ...project, pages };
  });

  return NextResponse.json({ projects: projectsWithPages });
}

export async function POST(request: Request) {
  const { name } = await request.json();

  if (!name || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const db = getDb();
  const id = nanoid(12);

  db.prepare("INSERT INTO projects (id, name) VALUES (?, ?)").run(id, name.trim());

  // Create project directory structure
  const projectDir = getProjectDir(id);
  ensureDir(`${projectDir}/pages`);
  ensureDir(`${projectDir}/assets/images`);
  ensureDir(`${projectDir}/assets/fonts`);
  ensureDir(`${projectDir}/assets/videos`);

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);

  return NextResponse.json(project, { status: 201 });
}
