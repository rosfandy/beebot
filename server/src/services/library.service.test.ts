import { describe, expect, it } from "vitest";
import { createDb } from "../db";
import {
  createKb,
  deleteDocument,
  deleteKb,
  getKb,
  listDocuments,
  listKbs,
} from "./library.service";

function setup() {
  return createDb(":memory:");
}

describe("library service", () => {
  it("creates and lists KBs", () => {
    const database = setup();
    const kb = createKb(database, "Project Docs");
    expect(kb.name).toBe("Project Docs");
    expect(kb.document_count).toBe(0);
    createKb(database, "Notes");
    expect(listKbs(database)).toHaveLength(2);
  });

  it("rejects an empty KB name", () => {
    const database = setup();
    expect(() => createKb(database, "  ")).toThrow(/required/);
    expect(() => createKb(database, "")).toThrow(/required/);
  });

  it("throws not-found for a missing KB", () => {
    const database = setup();
    expect(() => getKb(database, 999)).toThrow(/not found/);
    expect(() => listDocuments(database, 999)).toThrow(/not found/);
    expect(() => deleteKb(database, 999)).toThrow(/not found/);
  });

  it("deletes a KB and cascades documents, chunks, and vectors", () => {
    const database = setup();
    const kb = createKb(database, "KB");
    const doc = database
      .prepare("INSERT INTO documents (kb_id, name, kind) VALUES (?, 'a.md', 'file') RETURNING id")
      .get(kb.id) as { id: number };
    const chunk = database
      .prepare("INSERT INTO chunks (doc_id, kb_id, chunk_index, text) VALUES (?, ?, 0, 'hello') RETURNING id")
      .get(doc.id, kb.id) as { id: number };
    database
      .prepare(`INSERT INTO chunk_vecs (rowid, kb_id, embedding) VALUES (${chunk.id}, ${kb.id}, json('${JSON.stringify(Array(768).fill(0.1))}'))`)
      .run();

    deleteKb(database, kb.id);

    expect(database.prepare("SELECT COUNT(*) AS n FROM kbs").get()).toEqual({ n: 0 });
    expect(database.prepare("SELECT COUNT(*) AS n FROM documents").get()).toEqual({ n: 0 });
    expect(database.prepare("SELECT COUNT(*) AS n FROM chunks").get()).toEqual({ n: 0 });
    expect(database.prepare("SELECT COUNT(*) AS n FROM chunk_vecs").get()).toEqual({ n: 0 });
  });

  it("deletes a single document and only its chunks/vectors", () => {
    const database = setup();
    const kb = createKb(database, "KB");
    const insertDoc = database.prepare("INSERT INTO documents (kb_id, name, kind) VALUES (?, ?, 'text')");
    const docA = insertDoc.run(kb.id, "a.txt").lastInsertRowid as number;
    const docB = insertDoc.run(kb.id, "b.txt").lastInsertRowid as number;
    const insertChunk = database.prepare("INSERT INTO chunks (doc_id, kb_id, chunk_index, text) VALUES (?, ?, 0, 'x')");
    const chunkA = insertChunk.run(docA, kb.id).lastInsertRowid as number;
    const chunkB = insertChunk.run(docB, kb.id).lastInsertRowid as number;
    const insertVec = (chunkId: number) =>
      database.prepare(`INSERT INTO chunk_vecs (rowid, kb_id, embedding) VALUES (${chunkId}, ${kb.id}, json('${JSON.stringify(Array(768).fill(0))}'))`).run();
    insertVec(chunkA);
    insertVec(chunkB);

    deleteDocument(database, docA);

    expect(listDocuments(database, kb.id)).toHaveLength(1);
    expect(database.prepare("SELECT COUNT(*) AS n FROM chunks").get()).toEqual({ n: 1 });
    expect(database.prepare("SELECT COUNT(*) AS n FROM chunk_vecs").get()).toEqual({ n: 1 });
  });

  it("throws not-found when deleting a missing document", () => {
    const database = setup();
    expect(() => deleteDocument(database, 123)).toThrow(/not found/);
  });
});
