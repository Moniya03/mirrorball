# Movie & Series Tracking Platform — Architecture & Implementation Plan

## 1. Product Scope & Goals
- Unified web app where users search TMDB titles, manage watchlists, log progress, rate (1–5 stars stored exactly as entered) and optionally review.
- Mood-based AI recommendation flow: user mood + watch history → FastAPI LLM microservice → curated list returned via Next.js API route.
- Memory layer (graph + vector + optional Mem0) builds persistent taste profiles for personalized suggestions.
- Deliverable for this phase: approved plan only; no feature implementation until sign-off.

## 2. Core Technology Stack (Bun-first, OSS-friendly)
- **Frontend + BFF**: Next.js (App Router, v15+/16) running on **Bun 1.x**; UI stack = Shadcn UI, Tailwind CSS 3.4+, Zustand, Lucide, Framer Motion.
- **Auth**: Better Auth with **Google OAuth** as the sole provider; secure cookies + session persisted via Prisma.
- **Database**: PostgreSQL 15/16 managed instance; Prisma ORM (6.19+/7) with Bun-compatible client singleton.
- **LLM service**: FastAPI (Python 3.11+) microservice using httpx + provider SDK (OpenAI, Anthropic, etc.) with structured responses. Only Next.js calls it.
- **External data**: TMDB API consumed via Next.js proxy route to keep keys server-side.
- **Memory stores**: Neo4j (graph) + Qdrant (vector). Optional Mem0 if we need faster long-term memory bootstrapping.
- **Runtime tooling**: Bun for package management/scripts, Docker Compose for local Postgres/Neo4j/Qdrant/FastAPI, pnpm optional for ancillary tooling, Ruff + mypy for FastAPI linting.

## 3. High-Level Architecture & Data Flow
1. **User session** handled by Better Auth → Google sign-in → session cookie scoped to Next.js domain.
2. **Frontend** interacts only with Next.js REST endpoints (`/app/api/...`). App Router route handlers validate auth, interact with Prisma, and broker external calls.
3. **Watchlist CRUD / ratings / reviews / moods** write to Postgres inside transactions. Each transaction also appends an `OutboxEvent` record for downstream sync.
4. **Sync worker (MVP)** runs as an internal Next.js API route (cron-triggered) that consumes `OutboxEvent` rows, updates Neo4j relationships and Qdrant embeddings, and optionally propagates to Mem0. It becomes a dedicated service only in a later phase.
5. **Suggestion flow**: `/api/suggestions` verifies user, gathers recent watch history, ratings, reviews, mood logs, fetches enriched memory snippets (graph traversals + vector profiles), calls FastAPI internal endpoint with signed request, receives ranked TMDB IDs + explanations.
6. **FastAPI** orchestrates LLM prompt assembly using provided context and internal provider secrets, returns normalized payload to Next.js. Model selection is configurable via environment variable (`LLM_MODEL_NAME`).
7. **TMDB data**: Next.js proxy route caches metadata using `unstable_cache` and only re-fetches TMDB when `TitleRef.lastSyncedAt` is stale (e.g., older than 24 hours). Frontend fetches via `/api/tmdb/...` to avoid exposing API keys.

### Trust Boundaries
- Public boundary: Browser ↔ Next.js.
- Private boundary: Next.js ↔ FastAPI (shielded via VPC/private network, shared secret/mTLS).
- Memory stores are private backends accessed by worker + FastAPI only.

## 4. Monorepo Folder Structure (proposed, flattened)
```
/                         # repo root
├─ apps/
│  ├─ web/                # Next.js + Bun app (frontend + API routes + cron routes)
│  │  ├─ app/
│  │  │  ├─ (marketing|auth|dashboard)/...
│  │  │  └─ api/
│  │  │     ├─ auth/[...all]/route.ts
│  │  │     ├─ me/route.ts
│  │  │     ├─ watchlist/(root|[id])/route.ts
│  │  │     ├─ ratings/(root|[mediaType]/[tmdbId])/route.ts
│  │  │     ├─ reviews/(root|[mediaType]/[tmdbId])/route.ts
  │  │  │     ├─ mood-logs/route.ts
  │  │  │     ├─ suggestions/route.ts
  │  │  │     ├─ tmdb/[[...path]]/route.ts           # proxy + caching
  │  │  │     └─ internal/memory-sync/route.ts       # cron-triggered outbox consumer
│  │  ├─ lib/
│  │  │  ├─ db/           # Prisma schema, generated client, migrations
│  │  │  ├─ auth/         # Better Auth wiring & middleware helpers
│  │  │  ├─ shared/       # Zod schemas, TS DTOs shared by routes + FastAPI client
│  │  │  ├─ events/       # Event contracts + outbox utilities
│  │  │  └─ tmdb/         # TMDB client + caching helpers (replaces separate package)
│  │  ├─ components/, hooks/, stores/ (Zustand)
│  │  ├─ middleware.ts (Better Auth)
│  │  └─ package.json / bunfig.toml
│  └─ llm-service/       # FastAPI service
│     ├─ app/
│     │  ├─ api/v1/suggest.py
│     │  ├─ core/config.py
│     │  ├─ schemas/
│     │  └─ services/
│     ├─ tests/
│     ├─ pyproject.toml
│     └─ Dockerfile
├─ infra/
│  ├─ docker-compose.dev.yml
│  ├─ terraform/ or k8s/
│  └─ monitoring/
├─ scripts/
├─ .env.example (Next, FastAPI, DB, TMDB, Neo4j, Qdrant, Mem0 vars)
└─ README.md
```
*No Turborepo or standalone packages directory is required; everything shares `apps/web/lib` to keep MVP setup simple.*

## 5. API Design (Next.js App Router REST)
### Conventions
- All routes under `/api` and protected via middleware (except Better Auth internals).
- Request/response schemas enforced with Zod. Cursor-based pagination where relevant.

| Route | Method | Purpose | Notes |
| --- | --- | --- | --- |
| `/api/me` | GET | Return authenticated user profile + aggregated stats. | Cache: no-store.
| `/api/watchlist` | GET | Filter watchlist by status/mediaType, pagination. | Query params `status`, `mediaType`, `cursor`, `limit`.
| `/api/watchlist` | POST | Add/replace entry. | Body `{ tmdbId, mediaType, status, priority?, notes? }`.
| `/api/watchlist/:id` | PATCH | Update status/notes. |
| `/api/watchlist/:id` | DELETE | Remove entry. |
| `/api/ratings/:mediaType/:tmdbId` | PUT | Upsert rating (1–5 star stored directly as Int/Float). |
| `/api/ratings/:mediaType/:tmdbId` | DELETE | Remove rating. |
| `/api/reviews/:mediaType/:tmdbId` | PUT | Upsert review text + spoiler + visibility. |
| `/api/reviews/:mediaType/:tmdbId` | DELETE | Remove review. |
| `/api/mood-logs` | POST | Log current mood tag + optional free text + intensity (1–5). |
| `/api/mood-logs` | GET | List mood history (time range). |
| `/api/suggestions` | POST | Accept `mood`, `constraints`, `count` and return ranked TMDB IDs. | Validates session, fetches context, calls FastAPI.
| `/api/tmdb/[[...path]]` | GET | Proxy TMDB endpoints with caching + rate limit. | Uses `unstable_cache` + `TitleRef.lastSyncedAt` guard.

### Suggestion Route Workflow
1. Validate user & input.
2. Pull latest watchlist/rating/review/mood data from Postgres.
3. Fetch embeddings/profile from Qdrant + relationship snippets from Neo4j.
4. Build request payload for FastAPI (includes sanitized text, mood tokens, top-N history).
5. Call FastAPI `/v1/suggest` with signed HMAC header + request ID.
6. Return normalized results + trace metadata to frontend.

## 6. Mood Input Design (UI, Schema, Prompting)
- **UI controls**: grid of preset tags (e.g., Chill, Adventurous, Comfort), optional free-text field for nuance, and an intensity slider (1–5). Users can submit tag-only, text-only, or both.
- **Persistence**: `MoodLog` stores `moodTag` (slug/id), `moodText` (optional text), `intensity`, plus optional `context`/`tags` for extra metadata.
- **Suggestion payload**: `/api/suggestions` bundles both the structured tag and free text plus intensity when calling FastAPI so the LLM can reason over discrete categories and natural language nuance.
- **Prompt strategy**: FastAPI system prompt enumerates supported mood tags and explains intensity semantics. Recent moods are rendered as `Tag: <tag> (intensity x/5) — Free text: <text>` lines to ground the model.

## 7. FastAPI Service Contract
- Endpoint: `POST /v1/suggest`
- Auth: `X-Service-Key` + timestamped HMAC (shared secret) and optional mTLS.
- Request body:
```jsonc
{
  "request_id": "uuid",
  "user": {"id": "uuid", "profile": {...}},
  "mood": {"tag": "nostalgic", "text": "need mind-bending thrillers", "intensity": 4},
  "history": [{"tmdb_id": 123, "media_type": "movie", "rating": 4.5, "tags": ["heist"]}],
  "memory": {"graph_paths": [...], "vector_matches": [...]},
  "constraints": {"count": 6, "media_types": ["movie"]}
}
```
- Response (model name sourced from env, e.g., `LLM_MODEL_NAME`):
```jsonc
{
  "request_id": "uuid",
  "model": "${env.LLM_MODEL_NAME}",
  "items": [
    {"tmdb_id": 238, "media_type": "movie", "score": 0.93, "reasons": ["shares tone with Inception"]}
  ],
  "usage": {"prompt_tokens": 1200, "completion_tokens": 320}
}
```
- Service responsibilities: sanitize context, craft prompt/system instructions, enforce JSON output via response schema, log telemetry, surface fallback heuristics if LLM fails.

## 8. Database Schema (Prisma, summarized)
```prisma
enum MediaType { MOVIE TV }
enum WatchStatus { PLAN_TO_WATCH WATCHING COMPLETED ON_HOLD DROPPED }
enum ReviewVisibility { PRIVATE FRIENDS PUBLIC }

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  name         String?
  image        String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  watchlist    WatchlistEntry[]
  ratings      Rating[]
  reviews      Review[]
  moodLogs     MoodLog[]
}

model TitleRef {
  id          String   @id @default(cuid())
  tmdbId      Int
  mediaType   MediaType
  title       String
  posterPath  String?
  releaseDate DateTime?
  genres      Json?
  lastSyncedAt DateTime?
  watchlist   WatchlistEntry[]
  ratings     Rating[]
  reviews     Review[]

  @@unique([tmdbId, mediaType])
}

model WatchlistEntry {
  id         String    @id @default(cuid())
  userId     String
  titleRefId String
  status     WatchStatus
  priority   Int?
  notes      String?
  addedAt    DateTime  @default(now())
  updatedAt  DateTime  @updatedAt
  user       User      @relation(fields: [userId], references: [id])
  title      TitleRef  @relation(fields: [titleRefId], references: [id])

  @@unique([userId, titleRefId])
  @@index([userId, status, updatedAt])
}

model Rating {
  id         String   @id @default(cuid())
  userId     String
  titleRefId String
  score      Decimal  @db.Decimal(2,1) // stores 1.0–5.0 exactly as entered
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([userId, titleRefId])
}

model Review {
  id         String   @id @default(cuid())
  userId     String
  titleRefId String
  text       String
  spoiler    Boolean  @default(false)
  visibility ReviewVisibility @default(PRIVATE)
  sentiment  String?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([userId, titleRefId])
}

model MoodLog {
  id         String   @id @default(cuid())
  userId     String
  moodTag    String   // preset tag id/slug
  moodText   String?  // optional free text
  intensity  Int      // slider 1..5
  context    String?
  tags       Json?
  createdAt  DateTime @default(now())

  @@index([userId, createdAt])
}

model OutboxEvent {
  id             String   @id @default(cuid())
  aggregateType  String
  aggregateId    String
  eventType      String
  payload        Json
  status         String   @default("PENDING")
  attempts       Int      @default(0)
  nextAttemptAt  DateTime?
  lastError      String?
  idempotencyKey String   @unique
  createdAt      DateTime @default(now())
}

model SyncState {
  id          String   @id @default(cuid())
  userId      String
  sink        String   // NEO4J | QDRANT | MEM0 (Phase 4+ only)
  lastEventId String?
  lastSyncedAt DateTime?
  version     Int      @default(1)

  @@unique([userId, sink])
}

model SuggestionLog {
  id          String   @id @default(cuid())
  userId      String
  request     Json
  response    Json
  model       String
  latencyMs   Int
  createdAt   DateTime @default(now())
}
```

## 9. Memory & Personalization Strategy
### Components
- **Neo4j**: captures explicit taste graph (`User` ↔ `Title`, moods, genres, crew associations). Enables path-based reasoning/explainability.
- **Qdrant**: stores embeddings for (a) user episodic summaries, (b) title metadata, enabling semantic similarity + payload filters.
- **Mem0 (optional)**: if we want managed long-term memory with minimal setup; otherwise replicate functionality via custom pipeline above.

### Sync Pipeline
1. **Event emission**: Each CRUD/mood action writes domain event + outbox entry.
2. **Worker ingestion**:
   - Mark event `PROCESSING`, push to sinks.
   - **Neo4j**: upsert nodes + edges (status snapshots, rating/score properties, mood edges). Use Neo4j driver with retries.
   - **Qdrant**: update `user_profiles` vector (embedding of aggregated history) and `watch_events` vector (per-watch embedding). Use payload metadata for filtering (genre, mood tags, recency buckets).
   - **Mem0** (if enabled): send structured summary of event for long-term retention via Mem0 APIs.
3. **Idempotency**: Each event includes deterministic ID; sinks store last processed event ID per user to avoid duplicates.
4. **Batch jobs**: nightly reconciliation ensures sinks stay consistent; weekly compaction recalculates embeddings and prunes stale nodes.

### Retrieval in Suggestion Flow
- Pull top-K similar users/titles from Neo4j (cypher queries) for collaborative filtering signals.
- Pull vector neighbors from Qdrant combining `mood embedding` + `user profile` to capture semantic vibes.
- Merge signals into context envelope passed to LLM (include reasons, weights) to ground outputs.

### Mem0 vs Custom Decision
- **Mem0 Pros**: ready-made memory management, accelerated development.
- **Mem0 Cons**: less schema control, eventual need to mirror data elsewhere, extra dependency.
- **Custom (Neo4j+Qdrant) Pros**: full control + tailored features, better for explainability.
- **Custom Cons**: higher initial engineering effort.
- Recommendation: start with Neo4j + Qdrant; consider Mem0 if time-to-value becomes critical or for rapid experimentation.

## 10. Security & Compliance Highlights
- Better Auth middleware guards every API route; session cookies: `Secure`, `HttpOnly`, `SameSite=Lax/Strict`.
- FastAPI internal auth: HMAC signature (`X-Service-Key`, `X-Timestamp`) + request ID; optionally enforce mTLS in prod.
- Secrets management via `.env` → Vault/SSM in prod (TMDB key, database URLs, FastAPI secret, LLM key, Neo4j/Qdrant creds).
- Rate limiting & request validation on `/api/suggestions`, `/api/tmdb`, auth callbacks.
- Output hardening: enforce JSON schema from FastAPI responses; log + fallback if schema invalid.
- Data governance: support account deletion by cascading removal across Postgres, Neo4j, Qdrant, Mem0; maintain audit logs of recommendations.

## 11. Implementation Phases & Milestones
1. **Planning & Scaffolding**
   - Initialize monorepo structure, configure Bun + Next.js + FastAPI skeletons.
   - Add linting, formatting, CI scaffolds.
2. **Auth & Core CRUD (MVP)**
   - Wire Better Auth (Google-only) + session middleware.
   - Implement Prisma schema + migrations + basic CRUD API routes; connect TMDB proxy.
   - Simple heuristic recommendations (no LLM) for dev validation.
3. **LLM Microservice Integration**
   - Build FastAPI `/v1/suggest`, define request/response schema, integrate provider SDK, add retries + logging.
   - Next.js `/api/suggestions` route composes context + security handshake.
4. **Event Backbone & Memory v1**
   - Add `OutboxEvent`, sync worker service, local Docker Compose for Neo4j/Qdrant.
   - Implement initial projections (basic nodes/vectors) and retrieval used in suggestion payload.
5. **Personalization Enhancements**
   - Expand Neo4j schema for moods/genres/personnel, add scoring heuristics.
   - Extend Qdrant embeddings (hybrid weighting, recency decay). Optional Mem0 integration.
6. **Hardening & Observability**
   - Add structured logging, tracing (OpenTelemetry), metrics dashboards, alerting.
   - Load tests for `/api/suggestions`, finalize rate limiting, security reviews.

## 12. Testing, QA & Observability
- **Unit tests**: Zod schemas, Prisma services, FastAPI logic, worker sinks.
- **Integration tests**: API route tests via Bun test runner; FastAPI tests via pytest + httpx AsyncClient.
- **Contract tests**: Shared DTO package ensures Next.js ↔ FastAPI schema lock.
- **E2E tests**: Playwright covering auth flows, watchlist CRUD, suggestion flows (mock FastAPI + TMDB).
- **Observability**: structured logs (pino for Next, loguru for FastAPI), OpenTelemetry traces, Prometheus metrics for worker lag + FastAPI latency.
- **Feature flags**: use simple config (e.g., Unleash) for rolling out memory-backed recommendations.

## 13. Risks & Open Questions
- **Bun compatibility**: ensure Prisma + Better Auth operate reliably under Bun runtime; fallback is Node runtime for API routes while retaining Bun for toolchain.
- **LLM cost & latency**: need caching and fallbacks if model call fails; consider streaming suggestions vs batch.
- **Data retention**: confirm policy for mood logs/reviews in long-term memory; handle deletions.
- **Mem0 adoption**: decide after MVP whether faster iteration outweighs custom control.
- **TMDB quota**: monitor usage; ensure caching strategy keeps within limits.

---
This plan satisfies the research-first requirement and is ready for stakeholder review. Upon approval we can proceed to scaffold the repo following Section 4 and execute the phased roadmap.
