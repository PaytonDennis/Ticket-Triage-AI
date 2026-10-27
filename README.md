# Ticket Triage AI 🚧

> **Status:** Work in progress. Stage 1 (chat loop) is done; the ticket API and frontend
> scaffolding are in place. Next up: Stage 2, AI triage with structured output.

An AI agent for triaging customer support tickets at a fictional medical device company.
When complete, it will classify and prioritize incoming tickets, look up customer data
through tool calls, search a support knowledge base, and draft cited replies for a human
agent to approve.

## Progress
- [x] Terminal chat loop with conversation history and system prompt
- [x] Ticket REST API (FastAPI, router → service → repository layers, in-memory storage)
- [x] Unit and API tests (pytest)
- [x] React + TypeScript frontend scaffold (static ticket cards)
- [ ] `POST /triage` with validated structured output
- [ ] Tool calling for account and order lookups (SQLite)
- [ ] Knowledge base search (RAG) with cited answers (ChromaDB)
- [ ] Human approval workflow for drafted replies
- [ ] Evals measuring triage accuracy, latency, and cost
- [ ] Docker + live deployment

## Run it locally
Setup (Windows PowerShell; macOS/Linux equivalents in comments):
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # macOS/Linux: cp .env.example .env
# edit .env and set ANTHROPIC_API_KEY (CLAUDE_MODEL is optional)
```

| What | Command |
|---|---|
| Chat loop | `python chat.py` |
| API (http://localhost:8000/docs) | `uvicorn app.main:app --reload` |
| Tests | `pytest` |
| Frontend (http://localhost:5173) | `cd frontend; npm install; npm run dev` |

## Tech stack
**Now:** Python · Anthropic Claude API · FastAPI · Pydantic · pytest · React · TypeScript · Vite

**Planned:** SQLite · ChromaDB · sentence-transformers · Docker

*All customer data in this project is fictional.*
