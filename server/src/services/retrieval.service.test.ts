import { afterAll, describe, expect, it } from "vitest";
import { createDb, EMBEDDING_DIM, type Db } from "../db";
import { createKb } from "./library.service";
import { createDocumentRow, ingestDocument } from "./ingestion.service";
import { retrieveChunks } from "./retrieval.service";

const dbs: Db[] = [];
async function setup() {
  const database = await createDb(":memory:");
  dbs.push(database);
  return { database, kb: await createKb(database, "KB A"), other: await createKb(database, "KB B") };
}
afterAll(() => Promise.all(dbs.map((d) => d.$disconnect())));

async function ingestAbout(database: Db, kbId: number, name: string, topic: string, axis: number) {
  const doc = await createDocumentRow(database, kbId, name, "text");
  await ingestDocument(database, doc.id, `${topic} ${topic} ${topic}`, {
    embed: async (texts) =>
      texts.map(() => {
        const v = Array(EMBEDDING_DIM).fill(0);
        v[axis] = 1;
        return v;
      }),
  });
  return doc;
}

describe("retrieval service", () => {
  it("ranks chunks by distance and joins document names", async () => {
    const { database, kb } = await setup();
    await ingestAbout(database, kb.id, "alpha.md", "alpha content", 0);
    await ingestAbout(database, kb.id, "beta.md", "beta content", 1);

    // query points at the alpha axis
    const query = Array(EMBEDDING_DIM).fill(0);
    query[0] = 1;
    const chunks = await retrieveChunks(database, kb.id, "tell me about alpha", {
      embed: async () => [query],
    });

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].documentName).toBe("alpha.md");
    expect(chunks.every((c, i, a) => i === 0 || a[i - 1].distance <= c.distance)).toBe(true);
    expect(chunks[0].text).toContain("alpha");
  });

  it("never returns chunks from another KB (partition isolation)", async () => {
    const { database, kb, other } = await setup();
    await ingestAbout(database, other.id, "foreign.md", "foreign content", 0);
    await ingestAbout(database, kb.id, "local.md", "local content", 0);

    const query = Array(EMBEDDING_DIM).fill(0);
    query[0] = 1;
    const chunks = await retrieveChunks(database, kb.id, "anything", {
      embed: async () => [query],
    });

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.every((c) => c.documentName === "local.md")).toBe(true);
  });

  it("returns empty for a KB with no documents", async () => {
    const { database, kb } = await setup();
    const query = Array(EMBEDDING_DIM).fill(0);
    query[0] = 1;
    const chunks = await retrieveChunks(database, kb.id, "anything", {
      embed: async () => [query],
    });
    expect(chunks).toEqual([]);
  });
});
