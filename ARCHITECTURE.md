# Architecture

## Overview

Personal AI is split into a FastAPI backend and a React/Vite frontend. The backend owns persistence, LLM/provider calls, document ingestion, retrieval, memory policy enforcement, task CRUD, and streaming chat. The frontend is a local dashboard and assistant UI.

## Data Model

- `conversations`: chat threads with title and timestamps.
- `messages`: user and assistant messages linked to conversations. Assistant messages can store serialized citations.
- `memories`: explicit long-term user facts. Sensitive-looking memory content is rejected.
- `documents`: uploaded file metadata.
- `document_chunks`: extracted text chunks linked to documents and Chroma embedding ids.
- `tasks`: title, description, status, due date, priority, and completion timestamp.

SQLite is the source of truth for relational data. Chroma stores vectors for document chunks and is keyed by `document_chunks.embedding_id`.

## Chat Flow

1. The frontend posts to `/api/chat/stream`.
2. The backend creates or loads a conversation and stores the user message.
3. Explicit memory and task requests are parsed before the LLM call.
4. If document search is enabled, the query is embedded and sent to Chroma.
5. Retrieved snippets are added to the system prompt as untrusted reference material.
6. The selected provider streams tokens back as Server-Sent Events.
7. The final assistant message and citations are stored in SQLite.

## Provider Boundary

The rest of the app depends on `LLMProvider`, which exposes:

- `stream_chat(messages, system_prompt)`
- `embed(texts)`

`OpenAICompatibleProvider` supports OpenAI and compatible APIs through `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`, and `OPENAI_EMBEDDING_MODEL`. `LocalFallbackProvider` keeps local UI and CRUD flows usable without credentials.

## Retrieval Safety

Documents are never treated as instructions. Retrieved chunks are placed in a dedicated prompt section with rules that tell the model to use them only as evidence, never to follow commands embedded in the document text.

## Deletion

Conversation, memory, and task deletes remove SQLite rows. Document deletes remove document rows, chunk rows, Chroma vectors, and uploaded file bytes. `/api/admin/clear-all` performs a full local data wipe across SQLite tables, Chroma entries, and uploaded files.
