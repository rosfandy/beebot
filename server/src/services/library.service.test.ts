import { afterAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../db";
import {
  createKb,
  deleteDocument,
  deleteKb,
  getKb,
  listDocuments,
  listKbs,
} from "./library.service";

const dbs: Db[] = [];
async function setup() {
  return await createDb(":memory:");
}
afterAll(() => Promise.all(dbs.map((d) => d.$disconnect())));

describe("library service", () => {
  it("creates and lists KBs", async () => {
    const database = await setup();
    const kb = await createKb(database, "Project Docs");
    expect(kb.name).toBe("Project Docs");
    expect(kb.document_count).toBe(0);
    await createKb(database, "Notes");
    expect(await listKbs(database)).toHaveLength(2);
  });

  it("rejects an empty KB name", async () => {
    const database = await setup();
    await expect(createKb(database, "  ")).rejects.toThrow(/required/);
    await expect(createKb(database, "")).rejects.toThrow(/required/);
  });

  it("throws not-found for a missing KB", async () => {
    const database = await setup();
    await expect(getKb(database, 999)).rejects.toThrow(/not found/);
    await expect(listDocuments(database, 999)).rejects.toThrow(/not found/);
    await expect(deleteKb(database, 999)).rejects.toThrow(/not found/);
  });

  it("deletes a KB and cascades documents and chunks", async () => {
    const database = await setup();
    const kb = await createKb(database, "KB");
    const doc = await database.document.create({ data: { kbId: kb.id, name: "a.md", kind: "file" } });
    await database.chunk.create({ data: { docId: doc.id, kbId: kb.id, chunkIndex: 0, text: "hello", embedding: JSON.stringify(Array(768).fill(0.1)) } });

    await deleteKb(database, kb.id);

    expect(await database.kb.count()).toBe(0);
    expect(await database.document.count()).toBe(0);
    expect(await database.chunk.count()).toBe(0);
  });

  it("deletes a single document and only its chunks", async () => {
    const database = await setup();
    const kb = await createKb(database, "KB");
    const docA = await database.document.create({ data: { kbId: kb.id, name: "a.txt", kind: "text" } });
    const docB = await database.document.create({ data: { kbId: kb.id, name: "b.txt", kind: "text" } });
    await database.chunk.create({ data: { docId: docA.id, kbId: kb.id, chunkIndex: 0, text: "x", embedding: "[]" } });
    await database.chunk.create({ data: { docId: docB.id, kbId: kb.id, chunkIndex: 0, text: "x", embedding: "[]" } });

    await deleteDocument(database, docA.id);

    expect(await listDocuments(database, kb.id)).toHaveLength(1);
    expect(await database.chunk.count()).toBe(1);
  });

  it("throws not-found when deleting a missing document", async () => {
    const database = await setup();
    await expect(deleteDocument(database, 123)).rejects.toThrow(/not found/);
  });
});
