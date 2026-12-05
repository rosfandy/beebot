import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
mkdirSync(dataDir, { recursive: true });

// Factory so tests can build a :memory: instance; `db` below is the app singleton
export function createDb(path: string) {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  return db;
}

export const db = createDb(join(dataDir, "app.db"));
