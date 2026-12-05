---
date: 2026-12-05
topic: local-rag-chatbot
---

# Local RAG Chatbot

## Summary

Turn the existing BeeBot monorepo (React/Vite app + Express server) into a local-first RAG chatbot: a Library for building knowledge bases from uploaded or pasted documents, a chat that streams answers grounded in a chosen knowledge base with visible sources, and settings for custom instructions and model choice. Retrieval and generation run entirely locally via Ollama and SQLite with a vector extension.

---

## Problem Frame

Developers and technical users accumulate documentation — READMEs, notes, specs, PDFs — scattered across files and folders. Asking a question about that material today means grepping, re-reading, or pasting documents into a cloud chatbot one by one. Cloud tools are not acceptable for private or proprietary docs, and generic chatbots hallucinate confidently when asked about material they never saw.

The pain is sharpest in the moment a user asks "what does X say about Y?" and needs an answer they can trust, with a pointer back to where it came from. Existing local RAG tools tend to be heavyweight platforms or notebooks; there is no simple, open-source, run-locally chatbot that answers only from the documents you give it and admits when it doesn't know.

---

## Key Flows

- F1. Ingest a document
  - **Trigger:** User creates or opens a knowledge base and uploads a file (`.md`, `.txt`, `.pdf`) or pastes text.
  - **Actors:** Local user
  - **Steps:** File/text submitted → text extracted → chunked → each chunk embedded via Ollama → stored in SQLite with its vector.
  - **Outcome:** Document appears in the KB listing with a status (processing → ready), its chunks searchable.
  - **Covered by:** R1, R2, R3
- F2. Ask a question
  - **Trigger:** User selects a knowledge base and sends a question in chat.
  - **Actors:** Local user
  - **Steps:** Question embedded → top 5 chunks retrieved → chunks + custom instructions + question sent to the Ollama chat model → answer streamed into the UI with source citations.
  - **Outcome:** User sees a streaming answer; if retrieval doesn't support an answer, the bot says "I don't know" instead of guessing.
  - **Covered by:** R4, R5, R6, R7

---

## Requirements

**Library / knowledge bases**
- R1. Users can create, list, and delete knowledge bases; deleting a KB removes its documents and chunks.
- R2. Users can add documents to a KB by uploading `.md`, `.txt`, or `.pdf` files, or by pasting raw text; each document shows an ingestion status (processing / ready / failed) and can be deleted.
- R3. Uploads are chunked, embedded, and stored locally so they are searchable; ingestion errors surface as a failed status, never a silent gap.

**Chat**
- R4. The user picks one knowledge base per conversation; only that KB's content is used for answering.
- R5. Answers stream token-by-token into the chat UI.
- R6. Each answer shows its sources — which documents (and ideally which chunks) supported it.
- R7. When the retrieved documents do not contain the answer, the bot says "I don't know" rather than guessing; no content outside the docs is asserted.

**Settings**
- R8. Settings let the user set custom instructions (e.g., tone, formatting) that are applied to every chat answer.
- R9. Settings let the user choose the chat model from locally installed Ollama models.

**App shell**
- R10. The app requires no login — a single local profile is assumed; existing login/register screens and flows are removed.

---

## Acceptance Examples

- AE1. **Covers R2, R3.** Given a knowledge base exists, when the user uploads a text-based PDF, the document row appears immediately with a "processing" status and later flips to "ready" once its chunks are searchable.
- AE2. **Covers R4, R7.** Given a KB containing only notes about Project A, when the user asks "What is the launch date for Project B?", the answer is a refusal ("I don't know" / equivalent), not an invention.
- AE3. **Covers R6.** Given the user asks a question answered by two chunks from one document, the answer displays that document as the source.
- AE4. **Covers R1.** Given a KB with documents, when the user deletes the KB, it disappears from the picker and its documents cannot be searched again.
- AE5. **Covers R8.** Given a custom instruction "answer in bullet points", when the user asks any grounded question, the streamed answer follows bullet formatting.

---

## Success Criteria

- A developer can, on a fresh clone with Ollama running, ingest their own docs and get sourced, grounded answers locally without any cloud calls.
- Answers about material that isn't in the docs are refusals, not fabrications (informally verified for now; the scripted eval is deferred — see Scope Boundaries).
- The handoff is clean enough that planning can decide chunking strategy, retrieval parameters, and streaming transport without inventing product behavior.

---

## Scope Boundaries

- Scripted evaluation harness (the "17 of 20 test questions" bar) — deferred; MVP is judged by manual inspection.
- Login, registration, multi-user profiles — removed from the app entirely.
- Periodic memory, Hindsight-style recall, image generation, deep research, OCR — not in v1.
- Cloud LLM providers (OpenAI, Anthropic, etc.) — Ollama only in v1.
- Scanned/image-only PDFs — no OCR, so text-based PDFs only.

---

## Key Decisions

- Keep the existing Vite + Express monorepo instead of migrating to Next.js — preserves the UI work already done; AI SDK works fine on Express.
- Adapt the existing BeeBot design language for all screens (Library, Chat, Settings) rather than designing new UI.
- Retrieval is per-question, top-5 chunks from the selected KB — simple, predictable grounding.
- SQLite (existing pattern) plus a vector extension is the single store for KBs, documents, chunks, and embeddings.

---

## Dependencies / Assumptions

- Ollama is installed and running locally; a chat model and an embedding model (default assumption: `nomic-embed-text`) are pulled.
- Embedding dimension is fixed by the chosen embedding model; switching models later requires re-embedding (accepted for v1).
- PDF extraction covers text-based PDFs only.

---

## Outstanding Questions

### Resolve Before Planning

- None — all scope forks raised during brainstorming were confirmed.

### Deferred to Planning

- [Affects R3][Technical] Chunk size, overlap, and per-format extraction rules (`.md` vs `.txt` vs `.pdf`).
- [Affects R5][Technical] Streaming transport between Express and the React client (SSE vs other).
- [Affects R7][Needs research] How to threshold "docs don't cover it" — retrieval similarity floor vs prompting-only refusal.
- [Affects R9][Technical] How model choice persists and how available models are listed.
