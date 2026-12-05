import type { Database } from "better-sqlite3";
import { EMBEDDING_DIM } from "../db";
import { embedTexts } from "./embedding.service";
import { getSettings } from "./settings.service";

export interface RetrievedChunk {
  chunkId: number;
  documentId: number;
  documentName: string;
  chunkIndex: number;
  text: string;
  distance: number;
}

export async function retrieveChunks(
  database: Database,
  kbId: number,
  question: string,
  deps: { embed?: typeof embedTexts } = {},
  k = 5
): Promise<RetrievedChunk[]> {
  if (!question.trim()) return [];

  const { embedding_model } = getSettings(database);
  const embed = deps.embed ?? embedTexts;
  const [vector] = await embed([question], embedding_model);
  if (!vector || vector.length !== EMBEDDING_DIM) throw new Error("Embedding dimension mismatch");

  // vec0 partition key scopes KNN to this KB — a near neighbor in another KB can't crowd out results
  const hits = database
    .prepare(
      "SELECT rowid, distance FROM chunk_vecs WHERE kb_id = CAST(? AS INTEGER) AND embedding MATCH json(?) AND k = ? ORDER BY distance"
    )
    .all(kbId, JSON.stringify(vector), k) as { rowid: number; distance: number }[];
  if (hits.length === 0) return [];

  // rowids are internally generated chunk ids — safe to inline (guarded)
  const ids = hits
    .map((h) => {
      if (!Number.isSafeInteger(h.rowid) || h.rowid < 0) throw new Error(`invalid chunk id ${h.rowid}`);
      return String(h.rowid);
    })
    .join(",");

  const rows = database
    .prepare(
      `SELECT c.id, c.doc_id, c.chunk_index, c.text, d.name AS document_name
       FROM chunks c JOIN documents d ON d.id = c.doc_id
       WHERE c.id IN (${ids})`
    )
    .all() as { id: number; doc_id: number; chunk_index: number; text: string; document_name: string }[];

  const byId = new Map(rows.map((r) => [r.id, r]));
  return hits
    .flatMap((h) => {
      const row = byId.get(h.rowid);
      if (!row) return [];
      return [
        {
          chunkId: h.rowid,
          documentId: row.doc_id,
          documentName: row.document_name,
          chunkIndex: row.chunk_index,
          text: row.text,
          distance: h.distance,
        },
      ];
    });
}
