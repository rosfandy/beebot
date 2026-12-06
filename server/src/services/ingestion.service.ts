import type { Db } from "../db";
import { chunkText } from "./chunker";
import { embedTexts } from "./embedding.service";
import type { DocumentRow } from "./library.service";
import { getKb } from "./library.service";
import { getSettings } from "./settings.service";
import { PDFParse } from "pdf-parse";

export async function createDocumentRow(
  database: Db,
  kbId: number,
  name: string,
  kind: "file" | "text",
  sourceUrl: string | null = null
): Promise<DocumentRow> {
  await getKb(database, kbId); // 404 if missing
  const doc = await database.document.create({ data: { kbId, name, kind, status: "processing", sourceUrl } });
  return {
    id: doc.id,
    kb_id: doc.kbId,
    name: doc.name,
    kind: doc.kind as DocumentRow["kind"],
    status: doc.status as DocumentRow["status"],
    error: doc.error,
    source_url: doc.sourceUrl,
    created_at: doc.createdAt.toISOString(),
  };
}

export async function markDocumentFailed(database: Db, docId: number, error: string): Promise<void> {
  await database.document.update({ where: { id: docId }, data: { status: "failed", error } });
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
  database: Db,
  docId: number,
  buffer: Buffer,
  ext: string,
  deps: { embed?: typeof embedTexts } = {}
): Promise<void> {
  let text: string;
  try {
    text = await extractFileText(buffer, ext);
  } catch (err) {
    await markDocumentFailed(database, docId, err instanceof Error ? err.message : "Extraction failed");
    return;
  }
  if (!text.trim()) {
    await markDocumentFailed(
      database,
      docId,
      ext === ".pdf" ? "No extractable text (scanned PDF?)" : "File has no extractable text"
    );
    return;
  }
  await ingestDocument(database, docId, text, deps);
}

export async function ingestDocument(
  database: Db,
  docId: number,
  text: string,
  deps: { embed?: typeof embedTexts } = {}
): Promise<void> {
  const embed = deps.embed ?? embedTexts;
  try {
    const doc = await database.document.findUnique({ where: { id: docId }, select: { kbId: true } });
    if (!doc) throw new Error("Document not found");

    const { embedding_model } = await getSettings(database);
    const chunks = chunkText(text);
    if (chunks.length === 0) throw new Error("No extractable text found in document");

    const vectors = await embed(chunks.map((c) => c.text), embedding_model);
    if (vectors.length !== chunks.length) throw new Error("Embedding count mismatch");

    await database.$transaction([
      // embedding stored as JSON on the chunk — vector search computes cosine in JS
      database.chunk.createMany({
        data: chunks.map((chunk, i) => ({
          docId,
          kbId: doc.kbId,
          chunkIndex: chunk.index,
          text: chunk.text,
          embedding: JSON.stringify(vectors[i]),
        })),
      }),
      database.document.update({ where: { id: docId }, data: { status: "ready", error: null } }),
    ]);
  } catch (err) {
    await markDocumentFailed(database, docId, err instanceof Error ? err.message : "Ingestion failed");
  }
}
