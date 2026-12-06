import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Must match the embedding model output; changing the model requires re-ingest
export const EMBEDDING_DIM = 768;

export type Db = PrismaClient;

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
mkdirSync(dataDir, { recursive: true });

// Applied on every open (idempotent): production DBs get it from `prisma db push`,
// fresh `:memory:` test DBs get it here.
const DDL = `
  CREATE TABLE IF NOT EXISTS kbs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kb_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'processing',
    error TEXT,
    source_url TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT documents_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES kbs (id) ON DELETE CASCADE ON UPDATE CASCADE
  );
  CREATE TABLE IF NOT EXISTS chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_id INTEGER NOT NULL,
    kb_id INTEGER NOT NULL,
    chunk_index INTEGER NOT NULL,
    text TEXT NOT NULL,
    embedding TEXT,
    CONSTRAINT chunks_doc_id_fkey FOREIGN KEY (doc_id) REFERENCES documents (id) ON DELETE CASCADE ON UPDATE CASCADE
  );
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    custom_instructions TEXT NOT NULL DEFAULT '',
    chat_model TEXT NOT NULL DEFAULT 'llama3.2',
    provider_type TEXT NOT NULL DEFAULT 'openai-compatible',
    base_url TEXT NOT NULL DEFAULT 'http://127.0.0.1:11434/v1',
    api_key TEXT NOT NULL DEFAULT '',
    embedding_model TEXT NOT NULL DEFAULT 'nomic-embed-text',
    media_url TEXT NOT NULL DEFAULT '',
    media_api_key TEXT NOT NULL DEFAULT '',
    media_field TEXT NOT NULL DEFAULT 'file'
  );
  INSERT OR IGNORE INTO settings (id) VALUES (1);
  -- one-time fix: existing rows pointed at localhost, which can hit a squatter on [::]:11434
  UPDATE settings SET base_url = 'http://127.0.0.1:11434/v1' WHERE base_url = 'http://localhost:11434/v1';
  CREATE TABLE IF NOT EXISTS chat_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    kb_id INTEGER,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chat_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES chat_sessions (id) ON DELETE CASCADE ON UPDATE CASCADE
  );
  CREATE INDEX IF NOT EXISTS documents_kb_id_idx ON documents (kb_id);
  CREATE INDEX IF NOT EXISTS chunks_kb_id_idx ON chunks (kb_id);
  CREATE INDEX IF NOT EXISTS chunks_doc_id_idx ON chunks (doc_id);
  CREATE INDEX IF NOT EXISTS chat_messages_session_id_idx ON chat_messages (session_id);
`;

export async function createDb(path: string): Promise<Db> {
  const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: path }) });
  for (const stmt of DDL.split(";").map((s) => s.trim()).filter(Boolean)) {
    await client.$executeRawUnsafe(stmt);
  }
  // column migrations for DBs created before media fields existed
  const settingCols = (await client.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM pragma_table_info('settings')")).map((c) => c.name);
  for (const [name, ddl] of [
    ["media_url", "ALTER TABLE settings ADD COLUMN media_url TEXT NOT NULL DEFAULT ''"],
    ["media_api_key", "ALTER TABLE settings ADD COLUMN media_api_key TEXT NOT NULL DEFAULT ''"],
    ["media_field", "ALTER TABLE settings ADD COLUMN media_field TEXT NOT NULL DEFAULT 'file'"],
  ] as const) {
    if (settingCols.length > 0 && !settingCols.includes(name)) await client.$executeRawUnsafe(ddl);
  }
  return client;
}

export const db = await createDb(`file:${join(dataDir, "app.db")}`);

// Documents stuck in `processing` from a crashed run can never finish — mark them failed.
export async function sweepStaleProcessing(database: Db): Promise<void> {
  await database.document.updateMany({ where: { status: "processing" }, data: { status: "failed", error: "Interrupted by a server restart — upload again" } });
}
