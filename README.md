# BeeBot

**A local-first RAG chatbot that answers only from your own documents.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org)
[![Ollama](https://img.shields.io/badge/Ollama-local-black)](https://ollama.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

BeeBot builds knowledge bases from your files and answers questions grounded in them. Embeddings run locally through Ollama and vectors live in SQLite, so document content never leaves your machine. The chat model is configurable: point it at local Ollama or any OpenAI/Anthropic-compatible API. No account required.

## Features

- **Local retrieval.** `nomic-embed-text` embeddings via Ollama, cosine similarity search over SQLite-stored vectors.
- **Grounded answers.** Only the top matching chunks are used, and the bot refuses with "I don't know" when the knowledge base does not cover the question.
- **Streaming UI.** Answers arrive token by token over SSE and render as Markdown.
- **Persistent sessions.** Conversations are saved, listed, searchable and deletable from the sidebar.
- **Multiple knowledge bases.** Each base is isolated; the chat dropdown scopes retrieval to the selected one.
- **Bring your own model.** Ollama, OpenAI, OpenRouter, Groq or any OpenAI-compatible endpoint, plus Claude via an Anthropic-compatible provider.
- **Safe ingestion.** Markdown, text and PDF uploads or pasted text, with per-document status and explicit failure reasons. Scanned PDFs are reported, not silently skipped.
- **Prompt-injection guard.** Retrieved text reaches the model as data, never as instructions.

## Quick start

### Prerequisites

- **Node.js 20+**
- **[Ollama](https://ollama.com)** running locally

Start Ollama with Docker Compose (also pulls the models):

```bash
docker compose up -d
```

Or use a native install and pull the models yourself:

```bash
ollama pull nomic-embed-text
ollama pull llama3.2:1b   # small enough to run on CPU; switch in Settings if you have a GPU
```

### Install and run

```bash
npm install
npm run dev
```

Open **http://localhost:5173**. The API listens on `http://127.0.0.1:3001`.

No `.env` file is required for local mode. If you use a non-default Ollama host, copy `.env.example` to `.env` and set `OLLAMA_BASE_URL`.

> **Note:** `127.0.0.1` is intentional. On some systems `localhost` resolves to IPv6 first, and an unrelated process on `[::]:11434` will swallow the request.

## Usage

1. **Library.** Create a knowledge base, then upload files or paste text. Documents move from `processing` to `ready`, or show a failure reason.
2. **Chat.** Select a knowledge base and ask a question. Answers stream as Markdown, and the conversation is saved automatically.
3. **Settings.** Choose the chat provider, set its URL, API key and model, and add custom instructions. The same screen holds optional media upload configuration.

API keys are stored in the local SQLite database. Embeddings always run locally, so only your question and the retrieved chunks go to the chat provider.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Ollama endpoint used for embeddings |

Everything else (chat provider, model, API key, custom instructions, media upload) is configured in the app's **Settings** screen and persisted in SQLite.

## Architecture

```
app/     React 18 + Vite + TypeScript + Tailwind (Library, Chat, Settings)
server/  Express + TypeScript (routes -> controllers -> services) + Prisma
```

**Ingest:** extract text (UTF-8 or `pdf-parse`) -> chunk (~1000 chars, ~150 overlap, paragraph-aware) -> embed via Ollama (`nomic-embed-text`, 768 dims) -> store in SQLite (embeddings as JSON on the chunk row).

**Ask:** embed the question -> top-5 chunks scoped to the selected knowledge base -> refuse if the best distance exceeds a threshold -> stream the answer over SSE (`session` -> `sources` -> `delta`* -> `done`) and persist both turns in `chat_sessions` / `chat_messages`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run API and app together |
| `npm run dev -w app` | Vite dev server only |
| `npm run dev -w server` | API only (`tsx watch`) |
| `npm test -w server` | Run the server test suite |
| `npm run build -w app` | Type-check and build the frontend |
| `npm run db:push -w server` | Push the Prisma schema to SQLite |

## Tests

```bash
npm test -w server
```

43 Vitest tests run against an in-memory SQLite database. Ollama and the chat provider are mocked at the service boundary, so no network or model download is needed.

## Limitations

- Each question retrieves independently. Previous turns are stored but not sent to the model as context.
- Sidebar search matches session titles only, not document content.
- Switching the embedding model requires re-ingesting documents, since vector dimensions are fixed per table.
- Scanned PDFs are not OCR'd.
- The server binds to `127.0.0.1` and has no authentication by design. It is a single-user local tool; do not expose it to a network.

## Contributing

Issues and pull requests are welcome. Run `npm test -w server` and `npm run build -w app` before opening a PR.

## License

[MIT](LICENSE) © rosfandy
