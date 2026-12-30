# Ticket Triage AI

Support-ticket tracker for a fictional home medical device company. The customer enters a title,
name, age, description and priority (LOW, MEDIUM or URGENT; there is no HIGH). Claude assigns only
the category, a list summary and a one-line reason; if the AI call fails, the category is UNCATEGORIZED. All data is fictional.

Live: frontend https://ticket-triage-ai-phi.vercel.app, backend
https://qbg4ohsk5e.execute-api.us-east-2.amazonaws.com (`/api/health`).

## Stack

- `backend/`: Spring Boot 3.5 (stay on 3.x: the AWS Lambda adapter targets Boot 3), Java 17, Maven
  wrapper, Spring Data JPA, Bean Validation, Flyway, Postgres (Neon) in production, H2 in tests.
  No Anthropic dependency: it calls the triage service over HTTP.
- `triage-service/`: Node.js (ESM, no build step), `@anthropic-ai/sdk` (`claude-haiku-5-5`,
  structured output), tests with `node --test`. The only holder of the Claude API key.
- `contracts/triage.json`: example triage request/response checked by both services' tests.
- `frontend/`: React 19, TypeScript, Vite, Vitest + Testing Library, oxlint.
- Deploy: backend on AWS Lambda with SnapStart, and the triage service as a second Lambda with a
  function URL, both via SAM (`backend/template.yaml`, us-east-2);
  frontend on Vercel (root directory `frontend`, env `VITE_API_URL`).

## Backend layout (`com.tickettriage`)

- `ticket/`: entity, enums, DTO records, repository + specifications, service, controller
  (`/api/tickets`). `TicketService.create()` is deliberately not `@Transactional` so no DB
  connection is held during the LLM call.
- `triage/`: `TriageClient` interface, `HttpTriageClient` (calls `POST /triage` with the
  `X-Triage-Secret` and `X-Request-Id` headers), `TriageResult.fallback()`.
- `ratelimit/`: per-IP limit on ticket creation (5/hour), stored in Postgres with SHA-256-hashed
  IPs, because Lambda instances don't share memory.
- `common/`: RFC 7807 exception handler, CORS config, health endpoint, `Clock` bean.
- Schema changes go in a new Flyway migration (`src/main/resources/db/migration/V<n>__*.sql`);
  never edit an applied one. Hibernate runs with `ddl-auto: validate`.

## Commands

```bash
cd backend && ./mvnw test                  # JUnit + Mockito on H2; never calls the real API
cd triage-service && npm test              # node:test with a fake Claude client
cd frontend && npm test && npm run lint && npx tsc -b
cd frontend && npm run dev                 # http://localhost:5173
```

Run the backend locally on H2 (no Docker) by setting `SPRING_DATASOURCE_URL` to
`jdbc:h2:mem:tickets;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH`,
username `sa`, empty password, then `./mvnw spring-boot:run -Dspring-boot.run.useTestClasspath=true`.
For real triage, start `triage-service` with `npm start` (port 8081, needs `ANTHROPIC_API_KEY` and
`TRIAGE_SHARED_SECRET`) and give the backend `TRIAGE_SERVICE_URL=http://localhost:8081` and the
same secret.

## Deploy

`cd backend && ./deploy.sh` builds the Lambda zip, installs the triage service's production
dependencies and runs `sam deploy`. Secrets come from
`backend/deploy.env` (gitignored; template in `deploy.env.example`) and are passed as NoEcho
parameters. Never use `sam deploy --guided` or `--save-params`, and never write `samconfig.toml`.

## Rules

- Ask before deploying or creating anything that costs money, and before any destructive git
  command or push.
- Never commit, print or paste secrets. Don't read `deploy.env` contents; check only whether a
  value is set.
- Small commits, one feature each, with clear messages.
- No code comments.
- Tests must not call the real Claude API: mock `TriageClient`, pin `triage.service-url=` in
  `@SpringBootTest` properties (environment variables would otherwise override it), and use a
  fake client in triage-service tests.
- Keep README.md in step with behaviour changes.

## Windows quirks

- Vitest fails ("failed to find the current suite") if the working directory has a lowercase
  `c:` drive letter. Run it from `C:\...` in PowerShell.
- `sam` isn't on the Git Bash PATH, and a path containing a space breaks `sam.cmd`. Run
  `SAM="C:/PROGRA~1/Amazon/AWSSAMCLI/bin/sam.cmd" ./deploy.sh`.
- `app/` holds untracked `__pycache__` leftovers from the old Python prototype (tag
  `python-prototype`); ignore it.
