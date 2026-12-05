import type { Database } from "better-sqlite3";
import { chunkText } from "./chunker";
import { embedTexts } from "./embedding.service";
import type { DocumentRow } from "./library.service";
import { getKb } from "./library.service";
import { getSettings } from "./settings.service";
import { PDFParse } from "pdf-parse";

export function createDocumentRow(
  database: Database,
  kbId: number,
  name: string,
  kind: "file" | "text",
  sourceUrl: string | null = null
): DocumentRow {
  getKb(database, kbId); // 404 if missing
  const { lastInsertRowid } = database
    .prepare("INSERT INTO documents (kb_id, name, kind, status, source_url) VALUES (?, ?, ?, 'processing', ?)")
    .run(kbId, name, kind, sourceUrl);
  return database
    .prepare("SELECT * FROM documents WHERE id = ?")
    .get(lastInsertRowid) as DocumentRow;
}

export function markDocumentFailed(database: Database, docId: number, error: string): void {
  database.prepare("UPDATE documents SET status = 'failed', error = ? WHERE id = ?").run(error, docId);
}

// vec0 inserts require literal integers for rowid/partition key — values here are
// internally generated ids, guarded below (sqlite-vec 0.1.9 quirk with bound params)
function vecLiteral(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`vec id must be a safe non-negative int, got ${n}`);
  return String(n);
}

export async function extractFileText(buffer: Buffer, ext: string): Promise<string> {
  if (ext === ".pdf") {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      // join per-page text: the combined .text adds "-- N of M --" page markers
      const result = await parser.getText();
      return result.pages.map((p) => p.text).join("\n\n");
    } finally {
      await parser.destroy();
    }
  }
  return buffer.toString("utf8");
}

// Full file path: extract -> ingest; every failure lands on the document row
export async function ingestFile(
  database: Database,
  docId: number,
  buffer: Buffer,
  ext: string,
  deps: { embed?: typeof embedTexts } = {}
): Promise<void> {
  let text: string;
  try {
    text = await extractFileText(buffer, ext);
  } catch (err) {
    markDocumentFailed(database, docId, err instanceof Error ? err.message : "Extraction failed");
    return;
  }
  if (!text.trim()) {
    markDocumentFailed(
      database,
      docId,
      ext === ".pdf" ? "No extractable text (scanned PDF?)" : "File has no extractable text"
    );
    return;
  }
  await ingestDocument(database, docId, text, deps);
}

export async function ingestDocument(
  database: Database,
  docId: number,
  text: string,
  deps: { embed?: typeof embedTexts } = {}
): Promise<void> {
  const embed = deps.embed ?? embedTexts;
  try {
    const doc = database.prepare("SELECT kb_id FROM documents WHERE id = ?").get(docId) as
      | { kb_id: number }
      | undefined;
    if (!doc) throw new Error("Document not found");

    const { embedding_model } = getSettings(database);
    const chunks = chunkText(text);
    if (chunks.length === 0) throw new Error("No extractable text found in document");

    const vectors = await embed(chunks.map((c) => c.text), embedding_model);
    if (vectors.length !== chunks.length) throw new Error("Embedding count mismatch");

    const tx = database.transaction(() => {
      const insertChunk = database.prepare(
        "INSERT INTO chunks (doc_id, kb_id, chunk_index, text) VALUES (?, ?, ?, ?) RETURNING id"
      );
      const insertVec = (chunkId: number, embedding: number[]) =>
        database
          .prepare(
            `INSERT INTO chunk_vecs (rowid, kb_id, embedding) VALUES (${vecLiteral(chunkId)}, ${vecLiteral(doc.kb_id)}, json('${JSON.stringify(embedding)}'))`
          )
          .run();
      chunks.forEach((chunk, i) => {
        const { id } = insertChunk.get(docId, doc.kb_id, chunk.index, chunk.text) as { id: number };
        insertVec(id, vectors[i]);
      });
      database.prepare("UPDATE documents SET status = 'ready', error = NULL WHERE id = ?").run(docId);
    });
    tx();
  } catch (err) {
    markDocumentFailed(database, docId, err instanceof Error ? err.message : "Ingestion failed");
  }
}
