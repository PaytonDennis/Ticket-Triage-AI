# Ticket Triage AI

A full-stack support-ticket tracker for a fictional medical device company. When a customer
ticket is created, an LLM (Claude) reads it and assigns a **category**, a **priority**, and a
**one-line reason**. Agents then browse, filter, and work the tickets in a React UI.

**Live demo:** _not deployed yet: link goes here after the first deploy_

![Stack](https://img.shields.io/badge/Java_17-Spring_Boot_3.5-6DB33F) ![Stack](https://img.shields.io/badge/React_19-TypeScript-3178C6) ![Stack](https://img.shields.io/badge/Postgres-Neon-00E599) ![Stack](https://img.shields.io/badge/AWS_Lambda-SnapStart-FF9900)

## What it does

- **AI triage on create:** `POST /api/tickets` calls Claude with structured output, so the reply
  is parsed straight into typed enums (`BILLING`, `DEVICE_MALFUNCTION`, … / `LOW`…`URGENT`).
  If the AI call fails for any reason (no key, timeout, API error, bad output), the ticket is
  still created as **Uncategorized / Medium**.
- **Abuse and cost protection for the paid AI call:** ticket creation is limited to 5 per client IP
  per hour (`429` + `Retry-After`), descriptions are capped at 2,000 characters, API Gateway
  throttles all traffic, and triage uses the cheapest Claude model (`claude-haiku-5-5`) at low
  effort. Every AI call logs its token usage.
- **Full CRUD REST API** with Bean Validation and a global exception handler that returns
  RFC 7807 problem-detail JSON (`400` with per-field errors, `404`, generic `500`).
- **React + TypeScript UI:** ticket list filtered by status and priority, a detail view with the
  AI's reasoning, a status update action, and a create form with client-side validation.
- **Serverless deploy:** Spring Boot on AWS Lambda with SnapStart (via SAM), Postgres on Neon,
  frontend on Vercel.

## Architecture

```mermaid
flowchart LR
    UI[React + TS<br/>Vercel] -->|HTTPS JSON| GW[API Gateway<br/>HTTP API]
    GW --> L[Spring Boot on Lambda<br/>SnapStart]
    L -->|JPA / Flyway| DB[(Neon Postgres)]
    L -->|on create| AI[Claude API<br/>structured output]
```

Details, request flow, and the reasoning behind each choice: [ARCHITECTURE.md](ARCHITECTURE.md).

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tickets?status=&priority=` | List tickets, newest first; both filters optional |
| `GET` | `/api/tickets/{id}` | One ticket |
| `POST` | `/api/tickets` | Create `{title, description}`; AI assigns category and priority. Max 5 per IP per hour |
| `PUT` | `/api/tickets/{id}` | Full update (lets an agent override the AI's triage) |
| `PATCH` | `/api/tickets/{id}/status` | Change status `{status}` |
| `DELETE` | `/api/tickets/{id}` | Delete |
| `GET` | `/api/health` | Health check |

Statuses: `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`.

## Run it locally

**Prerequisites:** Java 17, Node 20+, Docker (for Postgres). An Anthropic API key is optional:
without one, every ticket gets the fallback triage.

**1. Database**
```bash
cd backend
docker compose up -d          # Postgres 17 on localhost:5432 (user/password/db: tickets)
```

**2. Backend** (http://localhost:8080)
```bash
cd backend
# optional: enable AI triage (PowerShell: $env:ANTHROPIC_API_KEY="sk-ant-...")
export ANTHROPIC_API_KEY=sk-ant-...
./mvnw spring-boot:run        # Windows: mvnw.cmd spring-boot:run
```
Flyway creates the schema on startup.

**3. Frontend** (http://localhost:5173)
```bash
cd frontend
cp .env.example .env.local    # VITE_API_URL=http://localhost:8080
npm install
npm run dev
```

### Configuration

All configuration comes from environment variables; nothing secret lives in the repo.

| Variable | Default | Purpose |
|---|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5432/tickets` | Postgres JDBC URL (Neon in production) |
| `SPRING_DATASOURCE_USERNAME` / `_PASSWORD` | `tickets` / `tickets` | DB credentials |
| `ANTHROPIC_API_KEY` | _(empty: fallback triage)_ | Claude API key |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | Model used for triage (e.g. `claude-sonnet-5-5`) |
| `ANTHROPIC_TIMEOUT_SECONDS` | `15` | Per-request timeout for the AI call |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated frontend origins |
| `TICKETS_PER_HOUR_PER_IP` | `5` | Ticket creations (AI calls) allowed per client IP per hour |
| `VITE_API_URL` (frontend) | `http://localhost:8080` | Backend base URL |

## Tests

```bash
cd backend && ./mvnw test     # 31 tests: JUnit 5 + Mockito, H2 in-memory DB
cd frontend && npm test       # 17 tests: Vitest + React Testing Library
```

- **Service layer** (`TicketServiceTest`): Mockito mocks the repository *and* the AI client,
  covering AI success, AI failure → fallback, not-found, update, and delete.
- **HTTP contract** (`TicketControllerTest`): `@WebMvcTest` checks status codes, validation
  errors, and problem-detail bodies.
- **Persistence** (`TicketRepositoryTest`): runs the real Flyway migration on H2.
- **Rate limiting** (`TicketCreationRateLimiterTest`): limit, per-IP separation, sliding window,
  and IP hashing, on H2 with a controllable clock.
- **Full stack** (`TicketTriageApplicationTest`): create tickets end-to-end with no API key, check
  the fallback is applied, and check the per-IP limit returns `429`.
- **Frontend:** `TicketCard`, `TicketFilters`, `TicketDetail`, `CreateTicketForm`, and `App`
  (with the API module mocked).

No test calls the real Claude API or needs a key.

> **Windows note:** if Vitest fails with *"failed to find the current suite"* or
> *"Cannot read properties of undefined (reading 'config')"*, your terminal's path probably has a
> lowercase drive letter (`c:\...`). `cd C:\Users\...\frontend` (capital `C:`) and run again.

## Deploy

Same pattern as my [Fallout-Terminal](https://github.com/PaytonDennis/Fallout-Terminal) project.

**Backend → AWS Lambda (SAM).** Requires the AWS CLI and SAM CLI.
```bash
cd backend
cp deploy.env.example deploy.env   # fill in Neon + Anthropic values (gitignored)
./deploy.sh                        # builds target/backend-lambda.zip and runs sam deploy
```
`deploy.sh` passes the secrets as `NoEcho` CloudFormation parameters straight from `deploy.env`.
It never uses `sam deploy --guided`, so no secret is ever written to `samconfig.toml`. Defaults:
profile `default`, region `us-east-2`, stack `ticket-triage-ai` (override with `AWS_PROFILE`,
`AWS_REGION`, `STACK_NAME`). The stack outputs `ApiUrl`; check `<ApiUrl>/api/health`.

**Database → Neon.** Create a project and use its *pooled* connection string as
`jdbc:postgresql://<host>-pooler.<region>.aws.neon.tech/<db>?sslmode=require`.

**Frontend → Vercel.** Import the repo, set **Root Directory** to `frontend`, and add the
environment variable `VITE_API_URL=<ApiUrl>`. Then set `CORS_ALLOWED_ORIGINS` in `deploy.env` to the
Vercel URL and run `./deploy.sh` again.

## Repository layout

```
backend/    Spring Boot API (Maven), SAM template, docker-compose for local Postgres
frontend/   React + TypeScript + Vite app
```

An earlier Python/FastAPI prototype of this project is preserved at the git tag
`python-prototype`.

*All tickets and customer data in this project are fictional.*
