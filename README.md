# BeeBot — Local RAG Chatbot

A local-first chatbot that answers questions **only from your own documents**. Build knowledge bases in the Library, upload `.md` / `.txt` / `.pdf` files (or paste text), and ask grounded questions in Chat — answers stream in with source citations, and the bot says "I don't know" when the documents don't cover it. No cloud, no login: retrieval and generation run entirely on your machine.

## Prerequisites

- **Node.js 20+**
- **[Ollama](https://ollama.com)** running locally (`ollama serve` or the desktop app)

Pull a chat model and an embedding model:

```bash
ollama pull llama3.2
ollama pull nomic-embed-text
```

## Setup

```bash
npm install
```

Optional: copy `.env.example` to `.env` and configure a third-party media upload service (`MEDIA_UPLOAD_URL`, Cloudinary-compatible) or a custom Ollama URL (`OLLAMA_BASE_URL`). Both are optional — with no `.env`, files never leave your machine and Ollama is expected on `localhost:11434`.

## Run

```bash
npm run dev
```

Starts the Express API on `http://127.0.0.1:3001` (loopback-only) and the Vite dev server on `http://localhost:5173`. Open **http://localhost:5173**.

> If an old `server/data/app.db` exists from a previous version, delete it to start fresh — the schema is created automatically on boot.
## Usage

1. **Library** → create a knowledge base, then upload files or paste text. Each document shows a status: *processing → ready* (or *failed* with the reason — scanned/image-only PDFs have no extractable text and are reported, not silently skipped).
2. **Chat** → pick a knowledge base, ask a question. Answers stream token-by-token with their sources (document + chunk). Off-topic questions get *"I don't know"* — the bot never asserts anything beyond the selected KB.
3. **Settings** → choose a chat provider (OpenAI-compatible — OpenAI, Ollama, OpenRouter, Groq… — or Claude/Anthropic-compatible), set its URL, API key and model, plus custom instructions (tone/formatting, applied to every answer). The API key is stored locally in your SQLite database. Document embeddings always run locally via Ollama, so your document content never leaves the machine; only your question and the retrieved text chunks go to the chat provider.

## Architecture

```
app/     React 18 + Vite + TypeScript + Tailwind (Library / Chat / Settings screens)
server/  Express + TypeScript (routes -> controllers -> services)
```

- **Ingest:** extract text (utf8 or `pdf-parse`) → chunk (~1000 chars, ~150 overlap, paragraph-aware) → embed via Ollama (`nomic-embed-text`, 768 dims) → store in SQLite via [Prisma](https://www.prisma.io/docs) (`server/prisma/schema.prisma`; run `npm run db:push -w server` after schema changes), with embeddings kept as JSON on the chunk row.
- **Ask:** embed the question → nearest top-5 chunks scoped to the selected KB (cosine similarity computed over the KB's chunks) → refusal if the best cosine distance exceeds a threshold → stream the answer via SSE (`sources` → `delta`* → `done`) with the context delivered to the model as data, not instructions (prompt-injection guard).
- **Tests:** `npm test -w server` (40 vitest tests, in-memory SQLite; Ollama is mocked at the service boundary).

## Notes & limits (v1)

- Chat history lives in the browser session only — conversations are not persisted.
- Switching the embedding model requires re-ingesting documents (the embedding dimension is fixed per vector table).
- Scanned PDFs are not OCR'd.
- The server binds to `127.0.0.1` only and has no auth by design — it's a single-user local tool. Don't expose it to a network.
