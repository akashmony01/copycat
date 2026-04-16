export const dynamic = "force-dynamic";

import { getDb, getProjectDir } from "@/lib/db";
import archiver from "archiver";
import path from "node:path";
import fs from "node:fs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params;
  const db = getDb();

  const project = db
    .prepare("SELECT * FROM projects WHERE id = ?")
    .get(projectId) as { name: string } | undefined;

  if (!project) {
    return new Response("Project not found", { status: 404 });
  }

  const projectDir = getProjectDir(projectId);
  if (!fs.existsSync(projectDir)) {
    return new Response("Project files not found", { status: 404 });
  }

  // Create zip stream
  const archive = archiver("zip", { zlib: { level: 9 } });

  const chunks: Uint8Array[] = [];

  archive.on("data", (chunk) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    archive.on("end", () => resolve(Buffer.concat(chunks)));
    archive.on("error", reject);
  });

  // Add all project files
  archive.directory(projectDir, project.name);
  archive.finalize();

  const buffer = await done;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${project.name}.zip"`,
    },
  });
}
