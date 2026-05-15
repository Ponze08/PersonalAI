# Personal AI

Private local-first personal AI assistant with chat, explicit memories, document search, task management, SQLite persistence, and a replaceable OpenAI-compatible LLM provider.

## Stack

- Backend: Python 3.11+, FastAPI, SQLAlchemy, Alembic, Pydantic Settings
- Frontend: React, TypeScript, Vite, plain CSS
- Database: SQLite by default
- Vector store: local ChromaDB
- Documents: `.txt`, `.md`, `.pdf` ingestion with `pypdf`
- Tests: pytest for backend logic, Vitest smoke test for frontend

## Setup

Copy the environment template:

```powershell
Copy-Item .env.example backend\.env
Copy-Item .env.example frontend\.env
```

Create and install the backend environment:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Install the frontend:

```powershell
cd ..\frontend
npm install
```

## Configure the LLM Provider

Set these in `backend\.env`:

```env
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4.1-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

For an OpenAI-compatible gateway, also set:

```env
OPENAI_BASE_URL=https://your-compatible-endpoint/v1
```

If `OPENAI_API_KEY` is empty, the backend uses a deterministic local fallback provider. That mode is useful for testing the UI and CRUD flows, but it is not a real reasoning model.

## Run the Backend

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The backend also creates missing tables on startup for local development. Alembic is included so deploys can use explicit migrations.

## Run the Frontend

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`.

## Upload Documents

Open the Documents view, upload a `.txt`, `.md`, or `.pdf` file, and wait for indexing to complete. The backend extracts text, chunks it, creates embeddings through the configured provider, stores chunk metadata in SQLite, and stores vectors in Chroma under `backend/data/chroma` by default.

In chat, keep Document search enabled to retrieve relevant chunks. When documents are used, the UI shows source filenames and snippets under the assistant response.

## Memory

Memories are saved only when explicitly requested, for example:

```text
Remember that I prefer short weekly planning summaries.
```

You can also add, edit, and delete memories in the Memories view. The backend rejects content that appears to contain passwords, API keys, tokens, private keys, payment data, or government identifiers.

## Tasks

Use the Tasks view for CRUD task management. From chat, requests like `Create task to renew passport tomorrow high priority` create a task with title, due date, and priority when the deterministic parser can infer them.

## Security And Privacy Notes

- Data is local by default: SQLite, uploaded files, and Chroma data live under `backend/data`.
- Secrets are read from environment variables and are not hard-coded.
- Uploaded documents are treated as untrusted. Retrieved snippets are reference material only, and the system prompt tells the model not to follow instructions inside documents.
- Delete flows remove SQLite rows. Document deletion also removes Chroma vectors and uploaded file bytes.
- The Privacy view includes the memory policy and clear-all data action.

## Tests

Backend:

```powershell
cd backend
pytest
```

Frontend:

```powershell
cd frontend
npm run test
npm run build
```

## Future Improvements

- Add user authentication before exposing the app on a network.
- Add background ingestion jobs for very large documents.
- Add richer task extraction with model-assisted confirmation.
- Add encrypted-at-rest storage for sensitive local deployments.
- Add provider adapters for local models such as Ollama or llama.cpp.
