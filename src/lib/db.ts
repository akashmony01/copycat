import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const DATA_DIR = process.env.COPYCAT_DATA_DIR || path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "copycat.db");

let db: Database.Database | null = null;

export function getDataDir(): string {
  return DATA_DIR;
}

export function getProjectDir(projectId: string): string {
  return path.join(DATA_DIR, "projects", projectId);
}

export function getPageDir(projectId: string, pageId: string): string {
  return path.join(DATA_DIR, "projects", projectId, "pages", pageId);
}

export function getAssetsDir(projectId: string): string {
  return path.join(DATA_DIR, "projects", projectId, "assets");
}

export function getDb(): Database.Database {
  if (!db) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");

    const schemaPath = path.join(__dirname, "schema.sql");
    if (fs.existsSync(schemaPath)) {
      db.exec(fs.readFileSync(schemaPath, "utf-8"));
    } else {
      // Fallback: inline schema for when __dirname doesn't resolve correctly in Next.js
      db.exec(`
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS pages (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          url TEXT NOT NULL,
          title TEXT,
          status TEXT NOT NULL DEFAULT 'pending',
          error_message TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sections (
          id TEXT PRIMARY KEY,
          page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
          order_index INTEGER NOT NULL,
          name TEXT NOT NULL,
          original_tag TEXT,
          html_file TEXT NOT NULL,
          css_file TEXT NOT NULL,
          css_rule_count INTEGER DEFAULT 0,
          asset_count INTEGER DEFAULT 0,
          excluded INTEGER NOT NULL DEFAULT 0,
          color TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
    }
  }
  return db;
}
