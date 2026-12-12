# Architecture

This document covers how a request moves through the system, the main classes, and why each
technology and design choice was made.

## System overview

```mermaid
flowchart LR
    subgraph Vercel
        UI[React + TypeScript SPA]
    end
    subgraph AWS
        GW[API Gateway HTTP API] --> L[Lambda: Spring Boot<br/>SnapStart]
    end
    UI -->|fetch JSON| GW
    L -->|JDBC, Hikari pool of 2| DB[(Neon Postgres)]
    L -->|HTTPS, on ticket create| AI[Claude API]
```

The backend is an ordinary Spring Boot app. Locally it runs on embedded Tomcat; on AWS the
`StreamLambdaHandler` hands each API Gateway event to the same app through
`aws-serverless-java-container`. No code changes between the two.

## Request flow: creating a ticket

```mermaid
sequenceDiagram
    participant UI as CreateTicketForm
    participant C as TicketController
    participant S as TicketService
    participant AI as ClaudeTriageClient
    participant R as TicketRepository
    UI->>UI: validate title/description
    UI->>C: POST /api/tickets {title, description}
    C->>C: @Valid (Bean Validation)
    C->>C: rate limit (5/IP/hour) → 429 if exceeded
    C->>S: create(request)
    S->>AI: triage(title, description)
    alt AI succeeds
        AI-->>S: TriageResult(category, priority, reason)
    else no key / timeout / API error / bad output
        AI--xS: TriageException (or any RuntimeException)
        S->>S: TriageResult.fallback() → UNCATEGORIZED / MEDIUM
    end
    S->>R: save(ticket)
    R-->>S: ticket with id, createdAt
    S-->>C: Ticket
    C-->>UI: 201 Created, Location: /api/tickets/{id}
```

Other requests are simpler: controller → service → repository. Errors are thrown as exceptions
from the service and turned into HTTP responses in one place, `GlobalExceptionHandler`.

## Main classes

### Backend (`backend/src/main/java/com/tickettriage`)

| Class | Responsibility |
|---|---|
| `ticket/Ticket` | JPA entity: title, description, category, priority, status, triageReason, createdAt. `@PrePersist` stamps `createdAt` and defaults status to `OPEN`. |
| `ticket/Category`, `Priority`, `Status` | Enums, stored as strings (`@Enumerated(STRING)`). |
| `ticket/TicketRepository` | Spring Data `JpaRepository` + `JpaSpecificationExecutor`. |
| `ticket/TicketSpecifications` | Optional `status` / `priority` filters; `null` means "don't filter". |
| `ticket/TicketService` | Business rules: list/filter, get-or-404, create with triage + fallback, update, status change, delete. |
| `ticket/TicketController` | REST endpoints under `/api/tickets`; maps entities to `TicketResponse`. |
| `ticket/*Request`, `TicketResponse` | Records that define the HTTP contract, with validation annotations. |
| `triage/TriageClient` | Interface: `triage(title, description) → TriageResult`. |
| `triage/ClaudeTriageClient` | Implementation using the Anthropic Java SDK with structured output. |
| `triage/TriageResult` | Category + priority + reason; `fallback()` gives Uncategorized / Medium. |
| `common/GlobalExceptionHandler` | `@RestControllerAdvice`: RFC 7807 problem details for every error. |
| `common/WebConfig` | CORS for `/api/**`, origins from `CORS_ALLOWED_ORIGINS`. |
| `ratelimit/TicketCreationRateLimiter` | Per-IP sliding-window limit on ticket creation, stored in Postgres. |
| `ratelimit/RateLimitEvent`, `RateLimitEventRepository` | One row per creation attempt (hashed IP + time), expired after the window. |
| `common/ClockConfig` | `Clock` bean so time-based code can be tested with a fixed clock. |
| `StreamLambdaHandler` | AWS Lambda entry point. |

Schema: `src/main/resources/db/migration/` (Flyway): `V1` tickets, `V2` rate-limit events.

### Frontend (`frontend/src`)

| File | Responsibility |
|---|---|
| `api.ts` | Typed `fetch` wrappers; converts problem-detail errors into readable `ApiError` messages. |
| `types.ts` | Types mirroring the backend contract; enum values as `const` arrays that also feed `<select>`s. |
| `App.tsx` | Owns state (tickets, filters, selected ticket, create mode); reloads the list when filters change or after a mutation. |
| `components/TicketCard` | One ticket in the list (status, priority badge, category, AI reason). |
| `components/TicketList`, `TicketFilters` | The list and its status/priority dropdowns. |
| `components/TicketDetail` | Full ticket and AI reasoning, plus the status update control. |
| `components/CreateTicketForm` | Create form with the same validation limits as the backend. |

Components receive data and callbacks through props and never call the API themselves. Only
`App` does, which keeps the components easy to test without mocking `fetch`.

## Design decisions

### Spring Boot 3.5 (not 4.x), Java 17
The AWS adapter (`aws-serverless-java-container-springboot3`) targets Spring Boot 3. Java 17 is
a Lambda-managed runtime that supports SnapStart.

### Layered: controller → service → repository
Each layer has one job. Controllers handle HTTP, the service holds the rules, and the
repository handles persistence. The service throws plain exceptions (`TicketNotFoundException`)
and doesn't know about status codes, so it is unit-testable with mocks and reusable outside
HTTP.

### DTOs (records) instead of exposing the entity
`CreateTicketRequest` only accepts `title` and `description`, so a client can't set the category
or priority. The AI does that. `TicketResponse` decouples the JSON shape from the JPA entity.

### AI behind an interface, with fallback in the service
`TicketService` depends on `TriageClient`, not on the SDK. That gives:
- **Testability:** the service tests mock the AI client and cover both the success path and the
  failure path.
- **Resilience:** `create()` catches *any* `RuntimeException` from triage and falls back to
  Uncategorized / Medium. An LLM outage degrades triage quality but never blocks ticket intake.
- **Swappability:** another provider would just be another `TriageClient` implementation.

### Structured output instead of parsing free text
`ClaudeTriageClient` passes a Java record (`ModelOutput`) to the SDK, which turns it into a JSON
schema the model is constrained to. The response is deserialized straight into our `Category`
and `Priority` enums, so there's no regex parsing and no invalid category strings. The code
still checks the stop reason and for missing fields, and treats any problem as a failure, which
triggers the fallback.

### Model, latency, and timeouts
- Default model is `claude-haiku-5-5`: triage is a short classification, so the cheapest, fastest
  model fits. It's configurable via `ANTHROPIC_MODEL`.
- `effort: low` reduces thinking time for this simple task.
- The SDK timeout (12 s on Lambda) and `maxRetries(1)` keep the worst case inside API Gateway's
  29-second limit.
- `create()` is deliberately **not** `@Transactional`, so no database connection is held open
  while waiting on the LLM.

### Prompt injection
Ticket text is customer input. It goes in the user message inside `<ticket>` tags. The system
prompt says to classify it and never follow instructions inside it, and the structured-output
schema limits what the model can return anyway.

### Abuse and cost protection for the AI call
Every ticket creation is a paid LLM call on a public endpoint, so it has several layers of protection:
- **Per-IP rate limit (5 per hour)** in `TicketCreationRateLimiter`, checked after validation and
  before the AI call. Over-limit requests get `429` with a `Retry-After` header. The count lives in
  **Postgres**, not memory: each Lambda instance has its own memory and SnapStart restores would
  reset an in-memory counter, so only shared storage gives one limit across instances. (AWS WAF
  can't be attached to HTTP APIs and costs extra.) IPs are stored only as SHA-256 hashes, and rows
  are deleted once they leave the one-hour window. The client IP is API Gateway's `sourceIp`,
  which comes from the TCP connection and can't be spoofed with an `X-Forwarded-For` header.
  Trade-off: count-then-insert isn't atomic, so a simultaneous burst can slightly exceed the limit.
- **Description cap (2,000 characters)** bounds the input tokens per call.
- **API Gateway stage throttling** (10 req/s, burst 20) is a free backstop against floods.
- **Cheapest model** (`claude-haiku-5-5`) at `effort: low`, with token usage logged per call.
- **Monthly spend limit** set in the Anthropic Console as the final cap.

A determined attacker rotating IPs could still create tickets slowly; the spend limit bounds the
worst case. A global daily AI-call budget would be the next step.

### Postgres + Flyway, H2 for tests
- **Neon** is serverless Postgres with a free tier and scale-to-zero, which fits a low-traffic
  Lambda backend.
- **Flyway** owns the schema (versioned SQL in git) and Hibernate only **validates** it
  (`ddl-auto: validate`), so the schema never changes silently. The migration uses portable SQL,
  so the same file runs on Postgres and H2.
- **H2** (in Postgres mode) keeps tests fast and self-contained, with no Docker needed in CI.
- Enums are stored as strings so reordering an enum can't corrupt existing rows. `status` and
  `priority` are indexed because the list view filters on them.

### Filters via JPA Specifications
Two optional filters would need four derived query methods (none, status, priority, both).
Specifications compose instead, and a `null` filter is simply skipped.

### Error handling: RFC 7807 problem details
`GlobalExceptionHandler` extends Spring's `ResponseEntityExceptionHandler`, so framework errors
(malformed JSON, bad enum in a query string, wrong method) already get correct status codes. On
top of that it adds:
- `404` for `TicketNotFoundException`,
- `400` validation responses with an `errors` map (`{"title": "must not be blank"}`), which the
  frontend shows to the user,
- a catch-all `500` that logs the stack trace but returns only a generic message, so internals
  never leak.

### AWS Lambda + SnapStart + SAM
- **Lambda + HTTP API:** pay per request, near-zero cost at portfolio traffic.
- **SnapStart:** Spring Boot takes seconds to start. SnapStart runs initialization (including
  Flyway migrations) once when a version is published and restores from a snapshot on cold
  start, cutting cold starts from ~8 s to ~1 s.
- **Hikari pool of 2, min idle 0:** each Lambda instance handles one request at a time, and
  idle connections would go stale across snapshot/restore and waste Neon connections.
- **SAM template** = infrastructure as code. Secrets are `NoEcho` parameters that `deploy.sh`
  reads from the gitignored `deploy.env`. It never uses `--guided`, so they never land in
  `samconfig.toml`.
- The Lambda zip excludes embedded Tomcat. It is ~100 MB, mostly the Anthropic SDK jar, so SAM
  uploads it through S3; it is ~114 MB unzipped, under Lambda's 250 MB limit.

### Frontend: plain React state, no router or data library
The app has one screen with a list and a side panel, so `useState` + `useEffect` in `App` is
enough and keeps dependencies minimal. The list effect uses an `ignore` flag so a slow response
from an old filter can't overwrite a newer one. After any change, a `reloadKey` refetches the
list so filters stay accurate. The base URL comes from `VITE_API_URL`, so the same build points
at localhost or at production.

## Known limitations and next steps

- **No authentication.** Anyone with the URL can read and change tickets. Next step: Cognito or
  a JWT filter in Spring Security.
- **Secrets as Lambda environment variables.** They're not in git, but they're visible to
  anyone with Lambda console access. Next step: AWS Secrets Manager or SSM Parameter Store.
- **Triage is synchronous.** Ticket creation waits for the LLM (a few seconds). At scale, save
  first and triage asynchronously (SQS → worker), then update the ticket.
- **No pagination** on the list endpoint.
- **No re-triage endpoint.** Editing a ticket's text doesn't re-run the AI; an agent can
  override category and priority via `PUT`.
- **No eval set** measuring triage accuracy across prompt or model changes.
