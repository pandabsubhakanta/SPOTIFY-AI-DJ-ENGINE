# Spotify AI DJ Studio — Collaborative Live Queue & Sentiment-Aware Audio Engine

> **Selected Track & Stack (PRD Section 4.3 & Section 8):**
> - **Delivery Track:** Track A — Full-Stack (React UI + Express REST API + Socket.io Gateway + MongoDB/Mongoose)
> - **Technology Stack:** **Option B — MERN Full-Stack** (JavaScript across all layers: Node.js, Express.js, Socket.io, MongoDB/Mongoose, React + Vite, JWT + custom RBAC middleware, Jest + Supertest)

---

## Key Capabilities

1. **Real-Time Collaborative Queue & Lounge War Room (Epic 1)**
   - Host creates a DJ Lounge with a unique invite code (`SP-XXXX`), configurable BPM tolerance (`±8%`), capacity limit (default `50`), AI verbosity, and Soundclash toggle.
   - Authoritative in-memory per-room queue state machine (`LoungeStateManager`) with per-room async mutex so concurrent votes never diverge across clients.
   - Three live zones: **Now Playing** (with local synthesized WAV audio playback), **Next Up** (vote-reordered queue with sparse `1000`-step positioning), and **Soundclash Stage** (2–4 challenger tracks, timed/manual resolution, atomic splice into Next Up #1).
   - Real-time chat with typing indicators, emoji reactions, connection RTT indicator (`lounge.sync.ping` / `lounge.sync.pong`), graceful reconnect/resync, Host moderation (`mute`, `remove`, `lock`, `promote_codj`, `transfer_host`), and deterministic Host-disconnect handling (auto-promote active Co-DJ or freeze queue mutations).

2. **Live AI DJ & Acoustic Sentiment Engine (Epic 2)**
   - **Hard-Constraint Acoustic Matcher:** Enforces `±8%` BPM tolerance (including clean `0.5x` half-time and `2.0x` double-time) and Camelot Wheel compatibility (identical, adjacent with `12 <-> 1` wrap, or relative `A <-> B`), then ranks valid candidates by **50% harmonic closeness + 30% sentiment-aware energy fit + 20% recency**.
   - **Rolling-Window Chat Sentiment Aggregator:** Buckets chat messages and emoji reactions into `positive` / `neutral` / `negative` energy (`0.0–1.0` rolling score) and dynamically influences AI segue energy curves.
   - **RAG-Grounded Transition Scripts & Q&A:** Grounds transition banter and listener questions in each track's `timeline` metadata (`sample_credit`, `trivia`, `glossary`), citing exact `eventId`s in `sourceEvents` and hedging gracefully when metadata is absent. Supports optional hosted OpenAI-compatible LLM via `.env` with a fast deterministic grounded engine fallback.

3. **User Dashboard, Hybrid Recommendations & Analytics (Epic 3)**
   - Personal acoustic taste profile (average BPM, BPM range, preferred Camelot keys, average energy/valence).
   - Hybrid **Content-Based + Collaborative Filtering** `"Recommended for You"` rail that updates dynamically as new listening interactions are recorded.
   - Session analytics reconciling duration, peak concurrent participants, Soundclash battles, AI questions, and sentiment timeline directly against `queue_events` and `chat_messages`.
   - Admin-only acoustic-feature & metadata timeline ingestion UI/API with strict validation.

---

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── config/          # Env loader, structured logger, MongoDB/in-memory connection
│   │   ├── middleware/      # JWT auth, 4-tier RBAC, XSS sanitization, error handling
│   │   ├── models/          # Mongoose schemas (User, Track, DjLounge, QueueEvent, ChatMessage, Interaction)
│   │   ├── routes/          # REST API v1 (auth, tracks, lounges, dashboard, recommendations, health)
│   │   ├── services/        # acousticMatcher, sentimentEngine, ragEngine, recommendationEngine, loungeStateManager, analyticsService
│   │   ├── sockets/         # Socket.io real-time gateway
│   │   ├── seed/            # Synthetic WAV audio generator + seed dataset
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # HTTP + Socket.io bootstrap
│   └── tests/               # Jest + Supertest + Socket.io automated tests
├── frontend/
│   └── src/
│       ├── api/             # Fetch API client with JWT refresh handling
│       └── components/      # AuthScreen, DashboardView, LoungeRoom, AdminTrackManager
├── scripts/
│   └── benchmark-load.js    # 10-client WebSocket load, sync drift, and latency benchmark
├── docs/                    # Architecture, DB schema, API reference, Postman collection, test & perf reports
├── docker-compose.yml       # MongoDB + Backend + Frontend (Nginx)
└── .env.example             # Environment variable template (never commit secrets)
```

---

## Quick Start (Zero-Setup Local Mode)

Prerequisites: **Node.js >= 20** and **npm**.

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment (optional — defaults to in-memory MongoDB in development):**
   ```bash
   cp .env.example .env
   ```
3. **Start the backend API & Socket.io server (port 4000):**
   ```bash
   npm run dev:backend
   ```
   On startup, the backend automatically seeds 6 demo accounts (covering all 4 RBAC roles), 12 tracks with synthetic WAV audio loops in `backend/public/audio/`, a live Lounge (`SP-9X2L`), a historical Lounge (`lg_past01`), and co-listening interactions.
4. **Start the React frontend (port 5173):**
   ```bash
   npm run dev:frontend
   ```
5. Open `http://localhost:5173` in two browser tabs (e.g., sign in as **DJ Nova (Host)** in Tab 1 and **Alex (Listener)** in Tab 2 — password `DemoPass123!`).

### Running with Docker Compose (Real MongoDB + Nginx)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API & Healthcheck: `http://localhost:4000/api/v1/health`

---

## Running Tests & Benchmarks

- **Automated Test Suite (Jest + Supertest + Socket.io Client):**
  ```bash
  npm test
  ```
- **Multi-Client Load & Latency Benchmark (10 concurrent Socket.io clients):**
  ```bash
  npm run benchmark
  ```
- **Production Frontend Build:**
  ```bash
  npm run build
  ```

---

## Demo Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@aidj.local` | `DemoPass123!` | Upload/validate track acoustic profiles + all Host/Listener actions |
| `host` | `host@aidj.local` | `DemoPass123!` | Create/end lounges, trigger AI segue, open/resolve Soundclash, moderate |
| `co_dj` | `codj@aidj.local` | `DemoPass123!` | Trigger AI segue, promote tracks, open/resolve Soundclash, moderate |
| `listener` | `listener@aidj.local` | `DemoPass123!` | Join lounges, vote, chat, submit Soundclash tracks, ask AI DJ Q&A |
