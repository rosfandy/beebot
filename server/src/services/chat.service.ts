import type { Db } from "../db";
import { buildSystemPrompt, streamAnswer } from "./llm.service";
import { retrieveChunks, type RetrievedChunk } from "./retrieval.service";
import { addMessage, createSession } from "./session.service";
import { getSettings } from "./settings.service";

export interface Source {
  document: string;
  chunk: number;
}

export type ChatEvent =
  | { event: "session"; data: { id: number } }
  | { event: "sources"; data: Source[] }
  | { event: "delta"; data: string }
  | { event: "done"; data: null }
  | { event: "error"; data: string };

// Cosine distance floor for grounding — tuned against sample docs (origin deferred the exact value)
export const REFUSAL_DISTANCE = 0.6;
export const REFUSAL_TEXT =
  "I don't know — that isn't covered by the documents in this knowledge base.";

export async function* answerQuestion(
  database: Db,
  input: { kbId: number; message: string; sessionId?: number | null },
  deps: {
    embed?: typeof import("./embedding.service").embedTexts;
    retrieve?: typeof retrieveChunks;
    stream?: typeof streamAnswer;
  } = {}
): AsyncGenerator<ChatEvent> {
  const retrieve = deps.retrieve ?? retrieveChunks;
  const stream = deps.stream ?? streamAnswer;

  try {
    // Session: reuse or create lazily on the first message; both turns are persisted
    const sessionId =
      input.sessionId ?? (await createSession(database, input.kbId, input.message)).id;
    yield { event: "session", data: { id: sessionId } };
    await addMessage(database, sessionId, "user", input.message);

    const settings = await getSettings(database);
    const chunks = await retrieve(database, input.kbId, input.message, { embed: deps.embed });

    // Refusal: nothing retrieved, or the best match is too far from the question
    if (chunks.length === 0 || chunks[0].distance > REFUSAL_DISTANCE) {
      yield { event: "sources", data: [] };
      yield { event: "delta", data: REFUSAL_TEXT };
      yield { event: "done", data: null };
      await addMessage(database, sessionId, "assistant", REFUSAL_TEXT);
      return;
    }

    yield { event: "sources", data: toSources(chunks) };

    const system = buildSystemPrompt(settings.custom_instructions, chunks);
    let reply = "";
    for await (const delta of stream(settings, system, input.message)) {
      reply += delta;
      yield { event: "delta", data: delta };
    }
    yield { event: "done", data: null };
    await addMessage(database, sessionId, "assistant", reply);
  } catch (err) {
    yield { event: "error", data: err instanceof Error ? err.message : "Chat failed" };
  }
}

function toSources(chunks: RetrievedChunk[]): Source[] {
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const c of chunks) {
    const key = `${c.documentName}:${c.chunkIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ document: c.documentName, chunk: c.chunkIndex });
  }
  return sources;
}
