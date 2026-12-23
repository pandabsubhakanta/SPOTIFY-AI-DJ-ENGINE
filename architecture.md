# Architecture Overview

This document extends PRD Section 7 to reflect the implemented **Option B — MERN Full-Stack** architecture.

## 1. Five Cooperating Layers

```text
+-------------------------------------------------------------------+
| CLIENT (React 18 + Vite, JavaScript)                              |
|  - AuthScreen (JWT access + refresh, 4-role demo login)           |
|  - DashboardView (Taste Profile, Hybrid Recs, Analytics Charts)   |
|  - LoungeRoom (Now Playing + Audio, Queue, Soundclash, Chat, Q&A) |
|  - AdminTrackManager (Acoustic Profile & Timeline Uploader)       |
+-------------------------------+-----------------------------------+
        | REST (HTTP/JSON)      | Socket.io (JWT Handshake)
        v                       v
+-------------------------------+-----------------------------------+
| APPLICATION API LAYER         | QUEUE & STATE GATEWAY             |
| (Express.js v4)               | (Socket.io v4 + LoungeStateMgr)   |
|  - authRoutes, trackRoutes    |  - Per-lounge room mutex lock     |
|  - loungeRoutes, healthRoutes |  - In-memory authoritative state  |
|  - dashboardRoutes            |  - Batched DB event/chat flusher  |
+-------------------------------+-----------------------------------+
        \                       /
         v                     v
+-------------------------------------------------------------------+
| AI DJ & ANALYTICS ENGINE (Pure Node.js Service Modules)           |
|  - acousticMatcher.js (Hard BPM ±8%/0.5x/2x + Camelot Wheel)      |
|  - sentimentEngine.js (Lexicon + Negation + Rolling Window)       |
|  - ragEngine.js (Grounded Transition Scripts + Conversational Q&A)|
|  - recommendationEngine.js (50% Content + 50% Collaborative)      |
+-------------------------------------------------------------------+
        |
        v
+-------------------------------------------------------------------+
| PERSISTENCE LAYER                                                 |
|  - MongoDB via Mongoose (shared connection pool, maxPoolSize=20)  |
|  - Local WAV Audio Asset Store (/audio/*.wav via Express static)  |
+-------------------------------------------------------------------+
```

## 2. Managing Live Queue State Without DB Bottlenecks (PRD Section 9.4)

- **Authoritative In-Memory Room State:** Each active lounge is hydrated into `LoungeStateManager.rooms` (`Map<loungeId, RoomState>`). Votes, reorders, Soundclash tallies, and rolling sentiment windows execute atomically inside memory.
- **Per-Room Serialization (`withRoomLock`):** Concurrent vote or Soundclash mutations on the same `loungeId` are chained through a per-room Promise mutex so two simultaneous votes on different tracks can never interleave or produce divergent client views.
- **Batched Append-Only Logging:** High-frequency `QueueEvent` and `ChatMessage` writes are buffered in memory and flushed in bulk via `insertMany` every `1500ms` (or `15` queued events, whichever arrives first), and flushed immediately on session end.
- **Deterministic Host-Disconnect Policy:** If the Host's last socket disconnects while the session is live, `LoungeStateManager.leaveParticipant` checks for an active connected Co-DJ in `coDjUserIds`:
  - If an active Co-DJ is connected, leadership deterministically promotes to that Co-DJ and emits `lounge.presence.update` (`hostPromotedTo`).
  - Otherwise, the room enters `hostDisconnected: true`, freezing queue/Soundclash mutations until the Host reconnects.

## 3. Documented Scope Decisions & Deviations

1. **In-Memory MongoDB Option (`USE_INMEMORY_DB`):** In addition to full MongoDB support (`docker-compose.yml` + `MONGODB_URI`), `backend/src/config/db.js` supports `mongodb-memory-server` when `USE_INMEMORY_DB=true` or during Jest tests so a first-time evaluator can run all tests and a live demo without pre-installing MongoDB.
2. **Deterministic Grounded RAG Fallback:** When `LLM_API_KEY` / `LLM_API_URL` are not set, `ragEngine.js` runs a deterministic retrieval-and-template engine over each track's `timeline` entries (`sample_credit`, `trivia`, `glossary`). Even when a hosted LLM is enabled, returned `sourceEvents` are validated against retrieved metadata IDs to prevent hallucinated citations.
3. **Synthetic Local WAV Loops:** `backend/src/seed/generateAudio.js` synthesizes 16-second rhythmic WAV loops tuned to each seeded track's exact BPM so the Now Playing HTML5 audio player plays real audio locally with zero copyrighted assets.
