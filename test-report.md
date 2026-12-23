# Automated Test Report

Executed with Jest + Supertest + Socket.io Client (`npm test --prefix backend`).

## Summary
- **Test Suites:** 5 passed, 5 total
- **Tests:** 20 passed, 20 total
- **Total Execution Time:** 8.395 s

## Suite Breakdown

### 1. `backend/tests/acousticMatcher.test.js` (6/6 passed)
- Validates 24 Camelot key parsing and invalid key rejection (`13A`, `0B`, `8C`).
- Verifies Camelot compatibility rules including `12A <-> 1A` wrap-around and `8A <-> 8B` relative major/minor shifts, while rejecting clashes (`8A -> 10A`, `8A -> 9B`).
- Verifies `±8%` BPM tolerance boundaries (`110.4..129.6` for `120 BPM`) plus `0.5x` half-time (`128 -> 64`) and `2.0x` double-time (`86 -> 172`).
- Asserts **100% BPM & Camelot rule compliance across 25 simulated segue decisions**.
- Confirms strict hard-constraint disqualification when no candidate is compatible, and sentiment-aware energy curve adjustment (pull-back under fatigued sentiment vs. sustain/lift under positive sentiment).

### 2. `backend/tests/sentimentEngine.test.js` (2/2 passed)
- Evaluates `scoreMessage` against a 40-message manually labeled DJ lounge chat dataset (positive, neutral, negative, negations, intensifiers, DJ slang, emojis) and passes the `>= 85%` accuracy KPI.
- Verifies rolling-window aggregation visibly shifts from `> 0.68` to `< 0.38` within a single 120s window on a deliberate burst of negative messages.

### 3. `backend/tests/ragAndRecs.test.js` (4/4 passed)
- Verifies RAG transition script generation cites real track `timeline` `eventId`s.
- Verifies RAG conversational Q&A grounds answers in `sourceEvents` (e.g., `evt_5541`) and hedges gracefully (`hedged: true`, `sourceEvents: []`) when asked about absent metadata.
- Evaluates the hybrid Content-Based + Collaborative Filtering recommender on a held-out multi-user evaluation set and passes the `Precision@5 >= 0.6` KPI.
- Verifies recommendations update dynamically when new interaction records are added.

### 4. `backend/tests/queueStateAndRbac.test.js` (3/3 passed)
- Verifies JWT authentication (`401` on unauthenticated access) and refresh token rotation (`POST /api/v1/auth/refresh`).
- Verifies 4-tier RBAC server-side enforcement across `listener`, `co_dj`, `host`, and `admin` roles (`403` on unauthorized lounge creation, AI segue, or track upload) plus strict `400` validation on invalid acoustic profiles.
- Verifies mandatory PRD endpoints (`POST /api/v1/lounges`, `GET /api/v1/tracks/:id/acoustic-profile`, `POST /api/v1/lounges/:id/ai/segue`, `POST /api/v1/lounges/:id/ai/ask`) and reconciled session analytics (`GET /api/v1/lounges/lg_past01/analytics`).

### 5. `backend/tests/realtimeSocket.test.js` (5/5 passed)
- Rejects unauthenticated Socket.io handshakes.
- Confirms concurrent votes from multiple clients on different tracks resolve atomically with identical queue order across all connected clients and server.
- Exercises full Soundclash battle lifecycle (submit -> open -> vote -> resolve -> splice to Next Up #1) and verifies Listener RBAC rejection on battle open/resolve.
- Verifies deterministic Host disconnect behavior: freezes queue mutations (`hostDisconnected: true`) when no Co-DJ is connected, and deterministically promotes an active Co-DJ when present.
- Verifies mid-session join delivers full state in `< 2 s` and quick reconnect preserves chat context.

## Frontend Production Build
- `npm run build --prefix frontend` (`vite build`): **1599 modules transformed**, built in **2.79s** (`dist/assets/index-AonQZV0f.js` 237.03 kB, `dist/assets/index-Bu3tm9gQ.css` 6.11 kB).
