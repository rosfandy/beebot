import { describe, expect, it } from "vitest";
import { createDb, EMBEDDING_DIM } from "../db";
import { createKb, deleteDocument, listDocuments } from "./library.service";
import { createDocumentRow, ingestDocument } from "./ingestion.service";

const fakeEmbed = async (texts: string[]) =>
  texts.map((t) => Array.from({ length: EMBEDDING_DIM }, (_, i) => (t.length % 7 + i) / 100));

function setup() {
  const database = createDb(":memory:");
  const kb = createKb(database, "Test KB");
  return { database, kbId: kb.id };
}

describe("ingestion service", () => {
  it("ingests text: status processing -> ready, chunks and vectors stored", async () => {
    const { database, kbId } = setup();
    const doc = createDocumentRow(database, kbId, "notes.txt", "file");
    expect(doc.status).toBe("processing");

    let statusDuringEmbed = "";
    await ingestDocument(database, doc.id, "hello ".repeat(1000), {
      embed: async (texts, model) => {
        const row = database.prepare("SELECT status FROM documents WHERE id = ?").get(doc.id) as { status: string };
        statusDuringEmbed = row.status;
        return fakeEmbed(texts);
      },
    });

    expect(statusDuringEmbed).toBe("processing");
    const after = database.prepare("SELECT status, error FROM documents WHERE id = ?").get(doc.id) as { status: string; error: string | null };
    expect(after.status).toBe("ready");
    expect(after.error).toBeNull();

    const chunkCount = (database.prepare("SELECT COUNT(*) AS n FROM chunks WHERE doc_id = ?").get(doc.id) as { n: number }).n;
    const vecCount = (database.prepare("SELECT COUNT(*) AS n FROM chunk_vecs WHERE kb_id = ?").get(kbId) as { n: number }).n;
    expect(chunkCount).toBeGreaterThan(1);
    expect(vecCount).toBe(chunkCount);
  });

  it("marks failed with a clear error for whitespace-only text", async () => {
    const { database, kbId } = setup();
    const doc = createDocumentRow(database, kbId, "empty", "text");
    await ingestDocument(database, doc.id, "   \n\t ");
    const after = database.prepare("SELECT status, error FROM documents WHERE id = ?").get(doc.id) as { status: string; error: string | null };
    expect(after.status).toBe("failed");
    expect(after.error).toMatch(/no extractable text/i);
    expect((database.prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n).toBe(0);
  });

  it("marks failed and stores no chunks when embedding throws", async () => {
    const { database, kbId } = setup();
    const doc = createDocumentRow(database, kbId, "broken.txt", "file");
    await ingestDocument(database, doc.id, "some real content here", {
      embed: async () => {
        throw new Error("Ollama is down");
      },
    });
    const after = database.prepare("SELECT status, error FROM documents WHERE id = ?").get(doc.id) as { status: string; error: string | null };
    expect(after.status).toBe("failed");
    expect(after.error).toBe("Ollama is down");
    expect((database.prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n).toBe(0);
  });

  it("integrates with delete: ingested document's chunks and vectors are removed", async () => {
    const { database, kbId } = setup();
    const doc = createDocumentRow(database, kbId, "temp.txt", "file");
    await ingestDocument(database, doc.id, "content ".repeat(500), { embed: fakeEmbed });
    expect((database.prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n).toBeGreaterThan(0);

    deleteDocument(database, doc.id);
    expect((database.prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n).toBe(0);
    expect((database.prepare("SELECT COUNT(*) AS n FROM chunk_vecs").get() as { n: number }).n).toBe(0);
    expect(listDocuments(database, kbId)).toHaveLength(0);
  });

  it("throws not-found when creating a document row for a missing KB", () => {
    const { database } = setup();
    expect(() => createDocumentRow(database, 999, "x.txt", "file")).toThrow(/not found/);
  });
});
