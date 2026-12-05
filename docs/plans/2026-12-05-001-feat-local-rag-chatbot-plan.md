---
title: "feat: Local RAG Chatbot (Library, grounded streaming Chat, Settings)"
type: feat
status: completed
date: 2026-12-05
origin: docs/brainstorms/local-rag-chatbot-requirements.md
---

# Local RAG Chatbot

## Summary

Turn the existing BeeBot monorepo into a working local RAG chatbot: add a SQLite+sqlite-vec data layer and an ingest-embed-store pipeline to the Express server, replace the stub chat with a streaming retrieval-augmented endpoint (AI SDK + Ollama), and rebuild the React app into three screens — Library, Chat, Settings — in the existing design language, with login removed per the brainstorm.

---

## Problem Frame

See origin document (`docs/brainstorms/local-rag-chatbot-requirements.md`). Plan-specific framing: the repo already has the UI shell, server conventions, and SQLite bootstrap; everything RAG-shaped (vectors, ingestion, streaming, model integration) is net-new. This plan sequences that build in the brainstorm's build order: ingest+ask core first, then library upload, then chat UI with sources, then PDF/settings/README.

---

## Requirements

Trace to origin R-IDs:

- R1. Create, list, delete knowledge bases (delete cascades to documents/chunks/vectors)
- R2. Add documents via `.md`/`.txt`/`.pdf` upload or pasted text; status (processing/ready/failed); delete
- R3. Chunk → embed → store locally, searchable; failures surface as failed status
- R4. One KB selected per conversation; only that KB answers
- R5. Token-by-token streaming into the chat UI
- R6. Answers show sources (document, and chunk index)
- R7. "I don't know" when retrieved docs don't support an answer; nothing asserted outside docs
- R8. Custom instructions applied to every answer
- R9. Chat model selectable among locally installed Ollama models
- R10. No login — single local profile; auth screens/flows removed

**Origin actors:** none named (single local user)
**Origin flows:** F1 (ingest a document), F2 (ask a question)
**Origin acceptance examples:** AE1 (upload → processing → ready), AE2 (refusal on out-of-docs question), AE3 (sources shown), AE4 (KB delete cascades), AE5 (custom instruction honored)

---

## Scope Boundaries

- No conversation persistence — chat history lives in the browser session only
- No scripted eval harness (the "17 of 20" bar) — manual inspection for v1
- No login/auth, multi-user, OCR, cloud LLM providers, image gen, deep research, periodic memory
- No re-embedding migration when the embedding model changes (accepted: switch requires re-ingest)
- No UI test framework — React screens verified manually

### Deferred to Follow-Up Work

- Conversations table + chat history persistence
- Similarity-threshold tuning harness / eval set

---

## Context & Research

### Relevant Code and Patterns

- `server/src/db.ts` — single DB export, `CREATE TABLE IF NOT EXISTS` blocks, WAL mode; extends cleanly (note: contains auth leftovers — users table, seed, scrypt helpers — removed in U1)
- `server/src/routes|controllers|services/*.ts` — thin Router / named async controller exports with try-catch JSON errors / service layer with direct prepared statements. Follow for library, documents, settings, chat
- `server/src/services/chat.service.ts` — explicit stub marked "plug the RAG pipeline in here later" — the seam for U4
- `app/src/App.tsx` — state-based screen switching (`page` useState), no router; extend to three screens
- `app/src/pages/Chat.tsx` — full-page BeeBot layout; sidebar NAV already contains Library; history area and model selector are mock data to be replaced
- `app/vite.config.ts` — `/api` proxy to `http://localhost:3001`; streams pass through (add `proxy: { "/api": { target, options: { timeout: 0 } } }`-style settings only if buffering appears)

### Institutional Learnings

- None — `docs/solutions/` does not exist (greenfield; capture learnings after this lands)

### External References

- AI SDK (streaming text, embeddings): https://ai-sdk.dev
- Ollama OpenAI-compatible endpoint: https://github.com/ollama/ollama/blob/main/docs/openai.md
- sqlite-vec (better-sqlite3 loadable extension): https://github.com/asg017/sqlite-vec

---

## Key Technical Decisions

- **AI SDK via Ollama's OpenAI-compatible endpoint** using `ai` + `@ai-sdk/openai-compatible` (base URL `http://localhost:11434/v1`, no API key): no third-party Ollama provider package; same client covers `streamText` and `embed`/`embedMany`
- **sqlite-vec loaded into the existing better-sqlite3 DB** (`sqlite-vec` npm package exposes the loadable extension): vectors live in a `vec0` virtual table with `chunk_id` + `kb_id` metadata columns; chunk text stays in a normal `chunks` table (KNN returns ids+distances, joined back)
- **Embedding model default `nomic-embed-text` (768 dims)**, stored as a constant; dimension must match the vec table, so changing models requires re-ingest (accepted in origin)
- **"I don't know" = similarity floor + instruction**: refuse when the best KNN cosine distance exceeds a threshold constant; exact value tuned during implementation against real docs (origin deferred this)
- **Streaming contract: SSE with typed events** — one `sources` event (JSON array of {document, chunk refs}) before text, then `delta` text events, then `done`; consumed client-side with `fetch` + `ReadableStream` reader (not the AI SDK UI-message protocol — sources must precede the answer, which the default protocol doesn't do)
- **No migrations framework**: schema stays as `CREATE TABLE IF NOT EXISTS` blocks in `db.ts`, per repo convention
- **Vitest for the server**, colocated `*.test.ts` files, in-memory SQLite (`:memory:`) per test; embeddings/LLM mocked at the service boundary
- **`multer` for file uploads** (memory storage, 20 MB limit, extension allowlist); paste-text is plain JSON

---

## Open Questions

### Resolved During Planning

- Stream protocol → custom SSE with typed events (sources must be visible before/with the answer)
- Provider package → OpenAI-compatible endpoint instead of a third-party Ollama provider
- Where auth removal lands → first unit, explicitly, including stale `server/data/app.db` (gitignored; delete to reset)

### Deferred to Implementation

- Exact chunk size/overlap constants (start: ~1000 chars, ~150 overlap, split on blank lines/headings)
- Refusal distance threshold value (start: 0.6 cosine distance; tune against sample docs)
- sqlite-vec `vec0` partition-key support in the installed version — if unavailable, filter KB by joining `chunks.kb_id` after KNN
- Frontend streaming reader edge cases (proxy buffering) — verify in dev, adjust proxy options if needed

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification.*

```mermaid
flowchart LR
  subgraph React app
    Library[Library screen] -->|upload/paste| API
    Chat[Chat screen] -->|SSE read| API
    Settings[Settings screen] -->|get/put| API
  end
  subgraph Express server
    API[routes → controllers] --> SVC[services]
    SVC --> DB[(SQLite + sqlite-vec)]
    SVC -->|embed / streamText| OL[Ollama :11434]
  end
```

Ingest (F1): text extract → chunk (~1000c/150o) → `embedMany` → insert `chunks` rows + `chunk_vecs` vectors → document status `ready`.
Ask (F2): embed question → KNN top-5 (kb-filtered) → threshold check → `streamText` with system prompt (custom instructions + context blocks labeled by source) → SSE `sources` → `delta`* → `done`.

Schema sketch (directional):

- `kbs(id, name, created_at)`
- `documents(id, kb_id, name, kind 'file'|'text', status 'processing'|'ready'|'failed', error, created_at)`
- `chunks(id, doc_id, kb_id, chunk_index, text)`
- `chunk_vecs` vec0 virtual table (`chunk_id`, `kb_id`, `embedding float[768]`)
- `settings(id=1, custom_instructions, chat_model, embedding_model)`

---

## Implementation Units

### U1. Remove auth, pivot app shell to three screens

**Goal:** App opens straight into the BeeBot shell with Chat/Library/Settings screens (Library/Settings as minimal placeholders); all auth code deleted.

**Requirements:** R10

**Dependencies:** None

**Files:**
- Delete: `server/src/routes/auth.routes.ts`, `server/src/controllers/auth.controller.ts`, `server/src/services/auth.service.ts`, `app/src/pages/Login.tsx`, `app/src/pages/Register.tsx`
- Modify: `server/src/db.ts` (drop users table block, seed, scrypt helpers), `server/src/index.ts` (unmount `/api/auth`), `app/src/App.tsx` (screen state `chat|library|settings`, no user gate), `app/src/types.ts` (replace `User`), `app/src/pages/Chat.tsx` (consumes Shell, drops its own sidebar copy)
- Create: `app/src/components/Shell.tsx` (sidebar + nav extracted from `Chat.tsx`; nav = Chat / Library / Settings)
- Test: typecheck both workspaces

**Approach:** Shell owns the sidebar (brand, nav, profile slot) and renders the active screen; `Chat.tsx` consumes Shell and drops its own sidebar copy. Server boots with only health + (stubbed) chat routes.

**Patterns to follow:** existing state-based screens in `App.tsx`; Tailwind slate/indigo utilities from `Chat.tsx`

**Test scenarios:**
- Test expectation: none — deletion and re-scaffolding; verified by `tsc --noEmit` on both workspaces and the app rendering the shell at `/`

**Verification:** `npm run dev` opens the BeeBot shell on the Chat screen with working nav switching; no auth code remains (grep `auth` in `server/src`, `Login|Register` in `app/src`)

---

### U2. RAG data layer: schema + KB/document/settings services and APIs

**Goal:** Database schema for KBs, documents, chunks, vectors, settings; CRUD APIs for KBs and documents; settings get/put API. No ingestion or search yet.

**Requirements:** R1, R2 (metadata/status rows), R8, R9 (persistence)

**Dependencies:** U1

**Files:**
- Modify: `server/src/db.ts` (new `CREATE TABLE IF NOT EXISTS` blocks + sqlite-vec load via `sqlite-vec`'s loadable path; embedding dimension as exported constant)
- Create: `server/src/services/library.service.ts`, `server/src/routes/library.routes.ts`, `server/src/controllers/library.controller.ts`, `server/src/services/settings.service.ts`, `server/src/routes/settings.routes.ts`, `server/src/controllers/settings.controller.ts`
- Modify: `server/src/index.ts` (mount routes)
- Test: `server/src/services/library.service.test.ts`, `server/src/services/settings.service.test.ts`

**Approach:** Endpoints: `GET/POST /api/kbs`, `DELETE /api/kbs/:id` (cascades documents/chunks/vectors), `GET /api/kbs/:id/documents`, `DELETE /api/documents/:id` (same cascade for one doc), `GET/PUT /api/settings`. Services use direct prepared statements per repo convention. KB delete runs in a transaction.

**Patterns to follow:** `auth.service.ts` structure (interfaces + prepared statements + throw-Error validation), controller error convention

**Test scenarios:**
- Happy path: create KB → appears in list with correct name; PUT settings → GET returns saved values
- Edge case: create KB with empty name → validation error; GET settings before any PUT → sensible defaults (empty instructions, default models)
- Error path: DELETE nonexistent KB/document → 404-style error response
- Integration: delete KB → its documents and chunks rows are gone (in-memory DB); delete single document → only that document's chunks gone

**Verification:** curl against `npm run dev -w server`: create/list/delete KB, list empty documents, save/load settings

---

### U3. Ingestion pipeline: extract → chunk → embed → store, with status

**Goal:** A document submitted as pasted text or an uploaded `.md`/`.txt` file is chunked, embedded via Ollama, stored, and its status moves processing → ready (or failed with error).

**Requirements:** R2, R3

**Dependencies:** U2

**Files:**
- Create: `server/src/services/chunker.ts` (pure function), `server/src/services/embedding.service.ts` (embedMany via the OpenAI-compatible client), `server/src/services/ingestion.service.ts` (orchestrates status + inserts)
- Modify: `server/src/routes/library.routes.ts`, `server/src/controllers/library.controller.ts` (add `POST /api/kbs/:id/documents/text` and `POST /api/kbs/:id/documents/file` with multer memory storage; allowlist `.md`/`.txt` here, `.pdf` lands in U8)
- Test: `server/src/services/chunker.test.ts`, `server/src/services/ingestion.service.test.ts`

**Approach:** Status row is inserted immediately (`processing`) so the UI can show it, then extraction → chunk → embed → insert chunks+vectors → `ready`; any throw marks `failed` with the error message. Chunker: split on blank lines/headings, pack to ~1000 chars with ~150 char overlap. Embedding service is the only place that talks to Ollama, so tests can mock it.

**Patterns to follow:** service-layer throw/JSON-error convention; `db.ts` constant exports

**Execution note:** Write the chunker tests first — it's pure and the packing/overlap behavior is where mistakes hide.

**Test scenarios:**
- Happy path: ingest 5,000-char text → document `ready`, chunk rows exist, vectors count matches chunk count, status transitions observed (can assert final state + captured order)
- Edge case: empty/whitespace-only text → document `failed` with a clear error, no chunks inserted
- Edge case: chunker given text with a 3,000-char single paragraph → produces multiple chunks with overlap (boundary between chunks shares content)
- Edge case: upload with disallowed extension (e.g. `.exe`) → rejected before status row is created
- Error path: embedding service throws → document `failed`, error stored, no chunk rows
- Integration: ingest then delete the document → chunks and vectors gone (cascades from U2 work)

**Verification:** curl a text upload against the dev server with Ollama running → `GET /api/kbs/:id/documents` shows the doc flip to `ready`

---

### U4. Retrieval + streaming chat endpoint

**Goal:** `POST /api/chat` takes `{kbId, message}`, embeds the question, retrieves top-5 chunks from that KB, and streams an SSE response: `sources` event, then `delta` events, then `done`. Refuses when retrieval doesn't support an answer.

**Requirements:** R4, R5, R6, R7, R8, R9

**Dependencies:** U3

**Files:**
- Create: `server/src/services/retrieval.service.ts` (embed question → KNN → join chunk text), `server/src/services/llm.service.ts` (system prompt assembly + `streamText` via the OpenAI-compatible client)
- Modify: `server/src/services/chat.service.ts` (replace stub: orchestrate retrieval + refusal + stream), `server/src/routes/chat.routes.ts`, `server/src/controllers/chat.controller.ts` (SSE wiring: headers, event writing, client-disconnect handling)
- Test: `server/src/services/retrieval.service.test.ts`, `server/src/services/chat.service.test.ts`

**Approach:** Retrieval: KNN on `chunk_vecs` restricted to the KB (partition key if the installed sqlite-vec supports it, else join-filter), top 5, cosine distance. If best distance > threshold → stream a canned "I don't know" (still a `delta` stream, with empty sources). Otherwise build the system prompt: custom instructions from settings + "answer only from the context; otherwise say you don't know" + numbered context blocks labeled with document name + chunk index (these labels are what the UI renders as sources). Model comes from settings (default chat model constant).

**Patterns to follow:** service composition style of `ingestion.service.ts`

**Execution note:** Mock the embedding + LLM clients at service boundaries in tests; no test talks to a real Ollama.

**Test scenarios:**
- Happy path: seeded KB (vectors hand-inserted near a query), mocked LLM → SSE contains a `sources` event listing the right document, then delta events, then `done`
- Covers AE2. Edge case: question far from all seeded vectors → streamed answer is the "I don't know" refusal, sources empty, nothing fabricated
- Edge case: KB with zero documents → immediate refusal without calling the LLM
- Edge case: retrieval restricted to the selected KB — a near-neighbor chunk in another KB must not appear in context or sources
- Error path: LLM stream throws mid-flight → SSE ends with an `error` event (or close), no hang
- Integration: settings custom instruction is present in the assembled prompt; settings chat model is the one requested from the client

**Verification:** curl with SSE (`-N`) against dev server + Ollama running: sources arrive before text, text streams, and an off-topic question returns a refusal

---

### U5. Chat UI: KB picker, streaming answers, sources

**Goal:** The BeeBot chat screen becomes functional: pick a KB, send a message, watch the answer stream, see sources under each answer, see the refusal when the docs don't cover it.

**Requirements:** R4, R5, R6, R7

**Dependencies:** U4

**Files:**
- Modify: `app/src/pages/Chat.tsx` (messages state, KB picker replacing the mock model selector in the top bar, send on button/Enter, stream reader for SSE events, message list replacing the greeting when a conversation starts — greeting stays as the empty state), `app/src/components/Shell.tsx` (wire real navigation), `app/src/types.ts` (KB, Document, Message, Source types)
- Create: `app/src/lib/api.ts` (fetch helpers incl. SSE reader)

**Approach:** Client-side only history: `messages: {role, content, sources?}[]` in component state; stream reader accumulates deltas into the last assistant message on arrival of each event; KB picker loads `GET /api/kbs`; send disabled until a KB is chosen. Sidebar mock history groups become "recent conversations are not persisted" — remove or repurpose as static quick-start prompts (pick during implementation, bias to removal).

**Patterns to follow:** existing Chat.tsx layout/design tokens; fetch via relative `/api` paths

**Test scenarios:**
- Test expectation: none — UI verified manually per Scope Boundaries. Manual pass: empty state → greeting; ask grounded question → streaming text + sources; ask off-topic → refusal; switch KB → next answer uses new KB

**Verification:** Manual: full F2 flow in the browser against dev server + Ollama; empty state matches the BeeBot design

---

### U6. Library UI: KBs, upload, paste, status, delete

**Goal:** Library screen in the BeeBot design language: KB list with create/delete, KB detail with document list (status badges, delete), file upload button, paste-text form.

**Requirements:** R1, R2, R3

**Dependencies:** U2, U3 (endpoints), U5 (Shell/nav)

**Files:**
- Create: `app/src/pages/Library.tsx` (list + create + KB detail views)
- Modify: `app/src/lib/api.ts` (upload helper with `FormData`), `app/src/App.tsx` if wiring changes

**Approach:** Two views in one screen component: KB grid, and KB detail (documents table) on click. Status badges poll or refetch on an interval only while any document is `processing` (simple: refetch every 2s while processing exists). Delete buttons confirm first (browser confirm is fine for v1). Upload: hidden file input + button in BeeBot style; paste: inline textarea + submit.

**Patterns to follow:** design language from `Login.tsx`/`Chat.tsx` (white cards, rounded-2xl, slate/indigo, text-xs)

**Test scenarios:**
- Test expectation: none — manual. Manual pass covers origin AE1 (processing → ready flip), AE4 (KB delete removes it from picker), paste flow, failed-status display (simulate by stopping Ollama before ingest)

**Verification:** Manual: create KB, paste text, upload `.md`, watch status, delete doc and KB; AE1 and AE4 hold

---

### U7. Settings UI + model listing

**Goal:** Settings screen in the BeeBot design language: custom instructions textarea, chat model dropdown (populated from locally installed Ollama models), save with confirmation.

**Requirements:** R8, R9

**Dependencies:** U2 (settings API), U5 (Shell/nav)

**Files:**
- Create: `app/src/pages/Settings.tsx`, `server/src/services/ollama.service.ts`
- Modify: `server/src/routes/settings.routes.ts`, `server/src/controllers/settings.controller.ts` (`GET /api/models` via ollama.service; degrades to an error banner if Ollama is down)

**Approach:** Load settings on mount, save via PUT with a saved-indicator. Model dropdown lists `/api/models`; embedding model is shown read-only (changing it requires re-ingest — out of scope). Custom instructions placeholder text explains they apply to every chat answer.

**Patterns to follow:** form styling from `Login.tsx`; controller convention

**Test scenarios:**
- Server-side (vitest): `GET /api/models` returns parsed model ids when the Ollama list is mocked; returns an error payload when the fetch fails
- UI: manual — save instructions, ask a grounded question in Chat, answer formatting reflects the instruction (origin AE5)

**Verification:** Manual: settings persist across server restart (SQLite), model dropdown populates, AE5 holds

---

### U8. PDF support + README

**Goal:** `.pdf` uploads ingest correctly (text-based PDFs), and the repo has a README covering setup, Ollama models, and usage.

**Requirements:** R2, R3

**Dependencies:** U3

**Files:**
- Modify: `server/src/services/ingestion.service.ts` + extraction seam (add `pdf-parse` for `.pdf` buffers), `server/src/controllers/library.controller.ts` (allowlist gains `.pdf`), `README.md` (new, repo root)
- Test: `server/src/services/ingestion.service.test.ts` (pdf case)

**Approach:** Extraction becomes a per-kind function: md/txt → buffer→utf8; pdf → `pdf-parse` text. Scanned PDFs yield empty text → document `failed` with "no extractable text (scanned PDF?)" — visible, not silent (origin accepted no OCR).

**Test scenarios:**
- Covers AE1. Happy path: ingest a small known text PDF → `ready`, chunks contain the known phrase
- Edge case: PDF with no extractable text → `failed` with the scanned-PDF message
- Edge case: corrupt PDF bytes → `failed`, server unharmed

**Verification:** Upload a real text PDF in the browser → status flips to `ready`; question about its content answers with that document as source; README explains clone → `ollama pull` → `npm run dev` → first KB

---

## System-Wide Impact

- **Error propagation:** ingestion failures land in the `documents.error` column (never a dangling `processing` row); chat failures end the SSE stream with an error event; controller JSON-error convention unchanged for non-streaming routes
- **State lifecycle risks:** KB/document delete cascades must include the vector table (three stores to clean: chunks, vectors, documents) — covered by transactional delete in U2 and integration tests in U2/U3
- **API surface parity:** auth routes removed (U1) — the login UI is deleted in the same unit, so no dangling callers
- **Integration coverage:** cross-layer behaviors proven by server integration tests (SSE shape, cascade deletes, refusal path) since the UI has no automated tests
- **Unchanged invariants:** `npm run dev` single-command workflow, Vite `/api` proxy, routes→controllers→services layering, BeeBot design language all preserved

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| sqlite-vec compatibility with better-sqlite3 v13 (loadable extension API) | Load in U2 with a smoke test first; fallback documented: store embeddings as BLOB + brute-force cosine in JS (fine at single-user scale) |
| Ollama `/v1/embeddings` OpenAI-compat quirks (model naming, dimensions) | Embedding service is one mocked boundary; smoke-test against real Ollama in U3 verification; dimension constant in one place |
| Vite dev proxy buffering SSE | Verify early in U4; if buffered, set proxy `timeout: 0` / disable compression for `/api/chat` |
| Local models not pulled (chat/embedding missing) | README setup step + clear error surfaces from Ollama service (`model not found` → actionable message) |
| Old `server/data/app.db` has stale auth schema | Gitignored; delete to reset (documented in README) |

---

## Documentation / Operational Notes

- README (U8): prerequisites (Node, Ollama), `ollama pull llama3.2` + `ollama pull nomic-embed-text` (names as defaults; adjust to whatever is installed), `npm install`, `npm run dev`, usage walkthrough, architecture overview
- No monitoring/rollout concerns — single-user local tool

---

## Sources & References

- **Origin document:** [docs/brainstorms/local-rag-chatbot-requirements.md](../brainstorms/local-rag-chatbot-requirements.md)
- Related code: `server/src/db.ts`, `server/src/services/chat.service.ts`, `app/src/pages/Chat.tsx`, `app/src/App.tsx`
- External docs: https://ai-sdk.dev, https://github.com/asg017/sqlite-vec, https://github.com/ollama/ollama/blob/main/docs/openai.md
