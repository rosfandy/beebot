# BeeBot — Local RAG Chatbot

A local-first chatbot that answers questions **only from your own documents**. Build knowledge bases in the Library, upload `.md` / `.txt` / `.pdf` files (or paste text), and ask grounded questions in Chat — answers stream in as Markdown, grounded in the selected knowledge base, and the bot says "I don't know" when the documents don't cover it. No cloud, no login: retrieval and generation run entirely on your machine.

## Prerequisites

- **Node.js 20+**
- **[Ollama](https://ollama.com)** running locally — either install it (`ollama serve` or the desktop app), or run it via the provided Docker Compose:

```bash
docker compose up -d          # starts Ollama on 127.0.0.1:11434 and pulls the models
```

Native install — pull a chat model and an embedding model yourself:

```bash
ollama pull llama3.2:1b       # small model: usable on CPU, switch in Settings if you have a GPU
ollama pull nomic-embed-text
```

## Setup

```bash
npm install
```

No `.env` needed for local mode: Ollama is expected on `127.0.0.1:11434` (`localhost` can resolve to IPv6 first and hang if another process owns `[::]:11434`) and uploaded files never leave your machine. Media upload to a third-party provider (Cloudinary, Openinary, …) is configured in the app's **Settings** screen (URL + API key + multipart field name).

## Run

```bash
npm run dev
```

Starts the Express API on `http://127.0.0.1:3001` (loopback-only) and the Vite dev server on `http://localhost:5173`. Open **http://localhost:5173**.

> If an old `server/data/app.db` exists from a previous version, delete it to start fresh — the schema is created automatically on boot.

## Usage

1. **Library** → create a knowledge base, then upload files or paste text. Each document shows a status: *processing → ready* (or *failed* with the reason — scanned/image-only PDFs have no extractable text and are reported, not silently skipped).
2. **Chat** → pick a knowledge base, ask a question. Answers stream token-by-token and render as Markdown. Conversations are saved as sessions (list, search, delete in the sidebar); sources are retrieved and used as grounding but not shown in the chat UI. Off-topic questions get *"I don't know"* — the bot never asserts anything beyond the selected KB.
3. **Settings** → choose a chat provider (OpenAI-compatible — OpenAI, Ollama, OpenRouter, Groq… — or Claude/Anthropic-compatible), set its URL, API key and model, plus custom instructions (tone/formatting, applied to every answer). API keys are stored locally in your SQLite database. The same screen has an optional **Media upload** config (URL + API key + multipart field name) that works with any provider accepting a multipart POST and returning a URL — Cloudinary, Openinary, etc. Leave it empty to keep uploads fully local. Document embeddings always run locally via Ollama, so your document content never leaves the machine; only your question and the retrieved text chunks go to the chat provider.

## Architecture

```
app/     React 18 + Vite + TypeScript + Tailwind (Library / Chat / Settings screens)
server/  Express + TypeScript (routes -> controllers -> services)
```

- **Ingest:** extract text (utf8 or `pdf-parse`) → chunk (~1000 chars, ~150 overlap, paragraph-aware) → embed via Ollama (`nomic-embed-text`, 768 dims) → store in SQLite via [Prisma](https://www.prisma.io/docs) (`server/prisma/schema.prisma`; run `npm run db:push -w server` after schema changes), with embeddings kept as JSON on the chunk row.
- **Ask:** embed the question → nearest top-5 chunks scoped to the selected KB (cosine similarity computed over the KB's chunks) → refusal if the best cosine distance exceeds a threshold → stream the answer via SSE (`session` → `sources` → `delta`* → `done`), persisting both turns (`chat_sessions` / `chat_messages`) with the context delivered to the model as data, not instructions (prompt-injection guard).
- **Tests:** `npm test -w server` (43 vitest tests, in-memory SQLite; Ollama is mocked at the service boundary).

## Notes & limits (v1)

- Chat sessions persist in SQLite, but each question retrieves independently — prior turns are not fed to the model as context.
- Sidebar search filters session titles only, not document content.
- Switching the embedding model requires re-ingesting documents (the embedding dimension is fixed per vector table).
- Scanned PDFs are not OCR'd.
- The server binds to `127.0.0.1` only and has no auth by design — it's a single-user local tool. Don't expose it to a network.
