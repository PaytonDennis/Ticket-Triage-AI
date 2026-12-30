# Ticket Triage AI

A full-stack support-ticket tracker for a fictional home medical device company. The customer
enters a title, their name and age, a description and a priority (Low, Medium or Urgent). Claude
reads the ticket and assigns a health triage **category**, writes a **one-sentence summary** of
the description for the ticket list, and gives a **one-line reason** for the category. The ticket
itself always keeps the customer's original description. If Claude flags a possible emergency,
the ticket shows a "Call 911 now" banner. Support agents then filter, review, edit and work the
tickets in a React UI.

| Category | Examples |
|---|---|
| Possible emergency | Chest pain, trouble breathing, fainting |
| Device-related symptom | Skin irritation from a mask, a reaction after using the device |
| Symptom report | Stomach ache, headache, fever |
| General treatment | How to treat a cold, flu, allergies or a minor injury |
| Medication question | Dosing, side effects, interactions |
| Device problem | Errors, alarms, not working |
| Appointments & follow-up | Booking, rescheduling, test results |
| Billing & insurance | Charges, coverage |
| Uncategorized | Anything unclear, or when the AI call fails |

**Live demo:** https://ticket-triage-ai-phi.vercel.app

## How this project was built

This project is an exercise in **architecture by a human, implementation by an AI**. I made the
architectural decisions: the stack, the layering, how the AI call behaves, how data is handled, how it is tested and deployed, and what protection the paid AI call needs.

## Architecture

```mermaid
flowchart LR
    UI[React + TypeScript<br/>Vercel] -->|HTTPS JSON| GW[API Gateway<br/>HTTP API]
    GW --> L[Spring Boot on AWS Lambda<br/>SnapStart]
    L -->|JPA / Flyway| DB[(Postgres on Neon)]
    L -->|on ticket create<br/>HTTP + shared secret| T[Triage service<br/>Node.js on AWS Lambda]
    T -->|structured output| AI[Claude API]
```

The app is two services. The **ticket API** (Spring Boot) owns tickets, the database and the
rate limit. The **triage service** (Node.js, `triage-service/`) owns the AI call: it is the only
part that holds the Claude API key, and it exposes one endpoint, `POST /triage`, which takes a
title and description and returns `{category, summary, reason}`.

Creating a ticket: the request is validated → the per-IP rate limit is checked → the ticket API
calls the triage service, which asks Claude for the category and a summary → the ticket is saved with the customer's priority, its original description, and Claude's category, summary and reason. Every other endpoint is
plain CRUD and never calls the AI.

## Decisions I made

| Decision | Why |
|---|---|
| **Spring Boot + Java 17, layered as Entity → Repository → Service → Controller** | A standard, well-understood structure. Each layer has one job, so it is easy to test and easy for a reviewer to follow. |
| **Triage happens when a ticket is created, and a failed AI call never blocks creation** | Triage adds value but isn't essential. If Claude is down, slow or returns bad output, the ticket is still saved as **Uncategorized** and a human can fix it. |
| **The customer sets the priority (Low / Medium / Urgent); Claude only assigns the category** | In live testing Claude marked ordinary symptom tickets (e.g. a stomach ache after spicy food) as Urgent. The customer knows how urgent their problem is; categorising is where the AI adds value. High was dropped to keep the choice simple, and existing High tickets were moved to Urgent. |
| **Health triage categories, not support-team routing** | Tickets are mostly health questions, so the categories describe the kind of health issue. Claude's instructions give examples for each category plus tie-break rules: any sign of a possible emergency wins, a symptom linked to a device is a device-related symptom, and treating a familiar minor illness (like a cold) is general treatment rather than a symptom report. |
| **Possible emergencies show "Call 911 now", but keep the customer's priority** | The banner appears as soon as the ticket is created, so the customer isn't left waiting on a queue. The priority stays the customer's choice, in line with the decision above. |
| **The ticket list shows an AI summary; the ticket keeps the original description** | Long descriptions made the list hard to scan. Claude writes a one-sentence summary in the same call that picks the category, so it adds a few output tokens but no extra request. The full description is never changed, so agents always see exactly what the customer wrote. If the AI call fails, or a description is edited later (edits never call Claude), the card shows the first 120 characters of the description instead. |
| **The AI call is its own microservice; everything else stays one service** | The AI call is the one part with different needs: it is paid, slow and can fail, it has its own secret, and it could be scaled, rate-limited or rewritten on its own. Splitting only that part gives a real service boundary without spreading simple CRUD across services. If the triage service is down, tickets are still saved as Uncategorized. |
| **The AI sits behind its own client interface** | The service can be unit-tested with the AI mocked, and the triage service, model or provider can change without touching business logic. |
| **Postgres (Neon) in production, H2 for tests** | A real relational database with a free serverless tier; tests run in memory with no setup. |
| **Secrets only from environment variables, never in git** | The API key and DB password are passed to AWS as `NoEcho` parameters from a gitignored file, not saved in `samconfig.toml`. |
| **React + TypeScript frontend, reusing my existing `TicketCard` component** | Typed API data end-to-end, and continuity with earlier work. |
| **Tests: JUnit + Mockito for the service layer with the AI mocked; Vitest for key components** | Tests run fast, need no API key and never spend money. |
| **Backend on AWS Lambda with SnapStart (via SAM), frontend on Vercel** | Close to zero cost when idle. SnapStart avoids slow Spring cold starts. Same pattern as my [Fallout-Terminal](https://github.com/PaytonDennis/Fallout-Terminal) project. |
| **Abuse and cost protection before going public** | The AI call costs money, so it is protected: 5 ticket creations per IP per hour, a 2,000-character description cap, the cheapest Claude model that triages well (`claude-haiku-5-5`), and a monthly spend limit in the Anthropic console. |
| **Process rules for the AI** | Ask before deploying or spending money; ask before any destructive git command; small commits with one feature each; no secrets in git; show me one real triage result before deploying. |

## Implementation choices made by the AI (reviewed by me)

Within those constraints, the agent made lower-level choices. These are the ones worth knowing:

- **Spring Boot 3.5 rather than 4.x**, because the AWS Lambda adapter for Spring supports Boot 3.
- **Rate-limit counts are stored in Postgres, not in memory.** Each Lambda instance has its own
  memory and SnapStart restores reset it, so only a shared store gives one limit across all
  instances. IPs are stored as SHA-256 hashes and deleted after an hour.
- **Structured output** makes Claude reply in JSON that maps straight onto Java enums, so there's
  no fragile text parsing. The prompt tells the model to ignore instructions inside the ticket.
- **Ticket creation does not hold a database transaction during the AI call**, so a slow model
  doesn't tie up a database connection.
- **Service-to-service calls are authenticated with a shared secret.** The triage service runs
  behind a Lambda function URL and rejects any request without the right `X-Triage-Secret`
  header (compared in constant time). Each call carries an `X-Request-Id` that both services
  log, so one ticket can be traced across them.
- **A shared contract file** (`contracts/triage.json`) holds an example request and response.
  The tests in both services check it, so the two sides can't drift apart.
- **The ticket API has no Anthropic dependency.** It calls the triage service with the JDK's
  built-in HTTP client.
- **Timeouts fit API Gateway's 29-second limit:** the ticket API waits up to 20 seconds for the
  triage service, and the triage service gives Claude 8 seconds per attempt with one retry.
- **Flyway owns the schema**; Hibernate only checks that the entities match it.
- **Errors use RFC 7807 problem details:** `400` with per-field messages, `404`, `429` with
  `Retry-After`, and a generic `500` that never exposes stack traces.
- **API Gateway throttling** (10 requests per second, burst 20) as a free backstop against
  floods.
- **Each AI call logs** the model, latency and token usage, so cost is visible in CloudWatch.

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tickets?status=&priority=` | List tickets, newest first; both filters optional |
| `GET` | `/api/tickets/{id}` | One ticket |
| `POST` | `/api/tickets` | Create `{title, customerName, customerAge, description, priority}`; the AI assigns the category and writes a summary. Max 5 per IP per hour |
| `PUT` | `/api/tickets/{id}` | Full update (lets an agent override the AI's triage) |
| `PATCH` | `/api/tickets/{id}/status` | Change status `{status}` |
| `DELETE` | `/api/tickets/{id}` | Delete |
| `GET` | `/api/health` | Health check |

Categories: `POSSIBLE_EMERGENCY`, `DEVICE_RELATED_SYMPTOM`, `SYMPTOM_REPORT`, `GENERAL_TREATMENT`,
`MEDICATION_QUESTION`, `DEVICE_PROBLEM`, `APPOINTMENTS_FOLLOW_UP`, `BILLING_INSURANCE`,
`UNCATEGORIZED`. Priorities: `LOW`, `MEDIUM`, `URGENT`. Statuses: `OPEN`,
`IN_PROGRESS`, `RESOLVED`, `CLOSED`.

## Run it locally

**Prerequisites:** Java 17 and Node 20+. Docker is optional. An Anthropic API key is optional:
without one, every ticket gets the fallback triage.

**Backend** (http://localhost:8080). Pick one option:

```bash
cd backend

# Option A: in-memory H2 database, no Docker needed (data is lost on restart)
SPRING_DATASOURCE_URL='jdbc:h2:mem:tickets;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH' \
SPRING_DATASOURCE_USERNAME=sa SPRING_DATASOURCE_PASSWORD= \
./mvnw spring-boot:run -Dspring-boot.run.useTestClasspath=true

# Option B: real Postgres in Docker
docker compose up -d
./mvnw spring-boot:run
```

Option A in PowerShell:

```powershell
$env:SPRING_DATASOURCE_URL = 'jdbc:h2:mem:tickets;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH'
$env:SPRING_DATASOURCE_USERNAME = 'sa'
$env:SPRING_DATASOURCE_PASSWORD = ''
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.useTestClasspath=true"
```

`useTestClasspath` adds the H2 driver, which is otherwise only a test dependency. Without the
triage service, every ticket gets the fallback triage.

**Triage service** (http://localhost:8081), for real AI triage (each ticket costs a fraction of a
cent):

```bash
cd triage-service
npm install
ANTHROPIC_API_KEY=... TRIAGE_SHARED_SECRET=any-local-secret npm start
```

Then start the backend with `TRIAGE_SERVICE_URL=http://localhost:8081` and the same
`TRIAGE_SHARED_SECRET`.

**Frontend** (http://localhost:5173):

```bash
cd frontend
npm install
npm run dev
```

The frontend calls `http://localhost:8080` by default. Set `VITE_API_URL` in
`frontend/.env.local` to point it elsewhere.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5432/tickets` | Postgres JDBC URL |
| `SPRING_DATASOURCE_USERNAME` / `_PASSWORD` | `tickets` / `tickets` | Database credentials (local dev only) |
| `TRIAGE_SERVICE_URL` | _(empty: fallback triage)_ | Base URL of the triage service |
| `TRIAGE_SHARED_SECRET` | _(empty)_ | Secret both services share (backend and triage service) |
| `TRIAGE_TIMEOUT_SECONDS` | `20` | How long the backend waits for the triage service |
| `ANTHROPIC_API_KEY` (triage service) | _(empty: returns 503)_ | Claude API key |
| `ANTHROPIC_MODEL` (triage service) | `claude-haiku-5-5` | Model used for triage |
| `PORT` (triage service, local only) | `8081` | Local port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Frontend origins allowed to call the API |
| `TICKETS_PER_HOUR_PER_IP` | `5` | Ticket creations allowed per client IP per hour |
| `VITE_API_URL` (frontend) | `http://localhost:8080` | Backend base URL |

## Tests

```bash
cd backend && ./mvnw test         # 36 tests: JUnit 5 + Mockito, H2 in-memory database
cd triage-service && npm test     # 17 tests: Node's built-in test runner, Claude client faked
cd frontend && npm test           # 28 tests: Vitest + React Testing Library
```

The backend tests cover the service layer (with the AI mocked), the HTTP contract and error
bodies, the database schema, the rate limiter (with a controllable clock), the triage-service
client against a fake HTTP server (contract, errors, timeout) and a full-stack create with no
triage service. The triage-service tests cover input validation, the shared secret, bad AI
output and the contract file. The frontend tests cover each component and the main app flow with the
API mocked. No test calls the real Claude API.

> **Windows:** if Vitest fails with *"failed to find the current suite"*, your terminal path has
> a lowercase drive letter. Run it from `C:\...` instead of `c:\...`.

## Repository layout

```
backend/          Spring Boot API (Maven), SAM template, deploy script, docker-compose for local Postgres
triage-service/   Node.js triage microservice (calls Claude)
contracts/        Example triage request and response shared by both services' tests
frontend/         React + TypeScript + Vite app
```

*All tickets and customer data in this project are fictional.*
