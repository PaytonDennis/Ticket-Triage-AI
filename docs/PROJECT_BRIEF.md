# Project Brief: Support Ticket Triage AI

## Overview
A Python service that uses an LLM (Claude via the Anthropic API) to triage customer support tickets for a fictional medical device company. It reads an incoming ticket, classifies and prioritizes it, looks up customer account data with tools, searches a support knowledge base, and drafts a reply with citations for a human agent to approve or edit.

This is a portfolio project aimed at software engineer and AI engineer roles. Code quality, readability, tests, and clear documentation matter as much as features.

## How to work with me (important)
- I am building this to **learn**. Build **one stage at a time** and stop at the end of each stage so I can review, run, and commit it.
- Keep code simple and readable. No clever one-liners. Use clear names, type hints, and short functions.
- After writing code, **explain what each file and key function does** and why it was designed that way.
- When there is a design choice, give me the options and tradeoffs before picking one.
- Don't add libraries or frameworks beyond the tech stack below without asking.
- Never hard-code secrets. API keys come from a `.env` file (gitignored) via `python-dotenv`.

## Tech stack
- Python 3.11+
- `anthropic` SDK. Use `claude-haiku-5-5` during development (cheap) and make the model configurable via an env variable so it can switch to `claude-sonnet-5-5`
- FastAPI + Pydantic for the API and request/response models
- SQLite for fake customer/account data
- ChromaDB + `sentence-transformers` (local embeddings) for the knowledge base
- pytest for tests
- Docker for packaging (Stage 7)

## Project structure
```
ticket-triage-ai/
├── app/
│   ├── main.py        # FastAPI app and routes
│   ├── config.py      # settings loaded from .env (model name, API key, paths)
│   ├── llm.py         # all Claude API calls live here
│   ├── schemas.py     # Pydantic models (Ticket, TriageResult, etc.)
│   ├── tools.py       # functions the AI can call (account lookup, etc.)
│   ├── db.py          # SQLite setup + seed script for fake customers
│   └── kb.py          # knowledge base: load docs, embed, search
├── kb_docs/           # markdown support articles (fictional)
├── evals/
│   ├── test_tickets.json
│   └── run_evals.py
├── tests/
├── chat.py            # Stage 1 standalone chat loop
├── .env.example
├── requirements.txt
├── Dockerfile
└── README.md
```

## Stages

### Stage 1: Chat loop
- `chat.py`: terminal chat with Claude.
- Keeps a `history` list of messages and sends the full history on every call (the API is stateless).
- Uses a system prompt: support assistant for a medical device company, concise and professional.
- Type `quit` to exit.

### Stage 2: Triage API with structured output
- FastAPI endpoint `POST /triage` that accepts `{ "ticket_id", "customer_id", "subject", "body" }`.
- Returns validated JSON: `category` (e.g. billing, device_malfunction, account_access, shipping, other), `priority` (low/medium/high/urgent), `summary` (1–2 sentences), `sentiment`.
- Validate the model's output with Pydantic; retry once if it's invalid, then return a clear error.
- `GET /health` endpoint.

### Stage 3: Tool calling
- SQLite DB seeded with ~20 fake customers: id, name, plan, device model, warranty status, open order status, recent tickets.
- Tools exposed to Claude: `lookup_account(customer_id)`, `get_order_status(customer_id)`.
- Implement the tool-use loop: Claude requests a tool → app runs the Python function → result is sent back → Claude continues.
- Log every tool call.

### Stage 4: Knowledge base with citations (RAG)
- 10–15 short fictional support articles in `kb_docs/` (troubleshooting, warranty policy, returns, account resets).
- Chunk, embed, and store them in ChromaDB.
- On each ticket, retrieve the top relevant chunks and pass them to Claude.
- The drafted reply must cite which article(s) it used. If the knowledge base doesn't cover the issue, say so instead of guessing.

### Stage 5: Draft reply + human approval
- `/triage` also returns a `draft_reply` and `citations`.
- `POST /tickets/{id}/approve` and `POST /tickets/{id}/edit` endpoints; store ticket state (pending/approved/edited) in SQLite.
- Nothing is "sent" without approval.

### Stage 6: Evals
- `evals/test_tickets.json`: 25–30 tickets with expected category and priority.
- `run_evals.py` runs them all and reports accuracy per field, plus average latency and token cost.
- Results saved to a file so I can compare runs after prompt changes.

### Stage 7: Ship it
- Dockerfile and instructions to run locally.
- Deploy to a free/cheap host.
- README with: what it does, architecture diagram, how to run, eval results, design decisions, and known limitations.

## Non-functional requirements
- Error handling for API failures, timeouts, and rate limits (retry with backoff).
- Track token usage per request.
- Unit tests for tools, schemas, and KB search. Mock the Claude API in tests so they run without an API key.
- All data is fictional. No real patient or customer information.

## Start here
Begin with **Stage 1 only**. Set up the project structure, `requirements.txt`, `.env.example`, `.gitignore`, and `chat.py`. Then stop and explain what you built.
