import type { Database } from "better-sqlite3";
import { chunkText } from "./chunker";
import { embedTexts } from "./embedding.service";
import type { DocumentRow } from "./library.service";
import { getKb } from "./library.service";
import { getSettings } from "./settings.service";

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

// vec0 inserts require literal integers for rowid/partition key — values here are
// internally generated ids, guarded below (sqlite-vec 0.1.9 quirk with bound params)
function vecLiteral(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`vec id must be a safe non-negative int, got ${n}`);
  return String(n);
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
    const message = err instanceof Error ? err.message : "Ingestion failed";
    database
      .prepare("UPDATE documents SET status = 'failed', error = ? WHERE id = ?")
      .run(message, docId);
  }
}
