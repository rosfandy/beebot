import type { Db } from "../db";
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

// sqlite-vec can't run under Prisma, so KNN is a JS scan — fine for a local
// single-user KB (hundreds of chunks = sub-millisecond); revisit if KBs grow large.
function cosineDistance(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 1;
  return 1 - dot / Math.sqrt(na * nb);
}

export async function retrieveChunks(
  database: Db,
  kbId: number,
  question: string,
  deps: { embed?: typeof embedTexts } = {},
  k = 5
): Promise<RetrievedChunk[]> {
  if (!question.trim()) return [];

  const { embedding_model } = await getSettings(database);
  const embed = deps.embed ?? embedTexts;
  const [vector] = await embed([question], embedding_model);
  if (!vector || vector.length !== EMBEDDING_DIM) throw new Error("Embedding dimension mismatch");

  const rows = await database.chunk.findMany({
    where: { kbId, embedding: { not: null } },
    select: { id: true, docId: true, chunkIndex: true, text: true, embedding: true, document: { select: { name: true } } },
  });

  const scored = rows.map((row) => ({
    row,
    distance: cosineDistance(vector, JSON.parse(row.embedding!) as number[]),
  }));
  scored.sort((x, y) => x.distance - y.distance);

  return scored.slice(0, k).map(({ row, distance }) => ({
    chunkId: row.id,
    documentId: row.docId,
    documentName: row.document.name,
    chunkIndex: row.chunkIndex,
    text: row.text,
    distance,
  }));
}
