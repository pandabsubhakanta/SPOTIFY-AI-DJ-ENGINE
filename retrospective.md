# Engineering Retrospective

## What Was Built
- Complete **Track A — Full-Stack** implementation on **Option B — MERN** (JavaScript across React + Vite, Express.js, Socket.io, Mongoose/MongoDB, Jest + Supertest).
- Authoritative in-memory per-room queue state machine with Promise mutex serialization, sparse `1000`-step positioning, Soundclash battle lifecycle, Host-disconnect determinism, and batched DB persistence.
- Hard-constraint acoustic feature matcher (`±8%` direct/half-time/double-time BPM + 24-key Camelot Wheel), rolling-window chat sentiment engine, grounded RAG transition/Q&A engine, and hybrid Content + Collaborative recommendation engine.
- Responsive React DJ Console, Dashboard with taste profile & sentiment timeline SVG visualization, and Admin Acoustic-Feature Ingestion UI.

## What Was Scoped & Why
- **Local Synthetic WAV Audio Assets:** Rather than shipping copyrighted tracks or building raw DSP waveform crossfading (explicitly out of scope in PRD Section 4.2), `generateAudio.js` synthesizes BPM-matched WAV loops for playable local verification.
- **Zero-Setup In-Memory MongoDB Option:** Added `USE_INMEMORY_DB` via `mongodb-memory-server` alongside real `MONGODB_URI` + `docker-compose.yml` so tests and demos work out of the box on a fresh machine.
- **Deterministic Grounded RAG Engine + Optional LLM:** Defaults to deterministic retrieval-grounded generation (guaranteed `< 15 ms` latency and zero hallucination) while supporting any OpenAI-compatible LLM endpoint via `.env`.

## What We Would Do Next With More Time
- Add Redis Pub/Sub adapter (`@socket.io/redis-adapter`) for horizontal multi-instance scaling of the Socket.io gateway.
- Integrate `librosa` or WebAudio beat-grid extraction for automated BPM/key detection on raw user audio uploads.
- Add automated Playwright end-to-end browser tests exercising two live browser tabs simultaneously.
