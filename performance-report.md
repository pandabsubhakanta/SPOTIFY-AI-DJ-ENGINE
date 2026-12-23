# Performance & Load Benchmark Report

Measured locally via `node scripts/benchmark-load.js` against the live Express + Socket.io + Mongoose server with **10 concurrent simulated WebSocket clients** in the same DJ Lounge.

## Measured Results vs. PRD Section 10.2 Targets

| Dimension | PRD Target | Measured Result | Status |
| :--- | :--- | :--- | :--- |
| API Latency (non-AI, 30 samples) | `< 200 ms` (P95) | **P50: `2.77 ms` / P95: `5.99 ms`** | Pass |
| AI DJ Transition Generation (20 samples) | `< 3,000 ms` (P95) | **P50: `7.10 ms` / P95: `10.57 ms`** | Pass |
| Queue State Sync Drift (10 rounds, 10 clients) | `< 100 ms` | **P50: `0.23 ms` / P95: `0.56 ms` / Max: `0.56 ms`** | Pass |
| WebSocket Fan-Out (first emit to last client) | `< 500 ms` | **P50: `2.72 ms` / P95: `5.64 ms`** | Pass |
| Sentiment Shift on Negative Burst | Visible shift within 1 window | **`0.750 -> 0.263` (`-0.487` delta)** | Pass |
| RBAC Server-Side Enforcement | Reject unauthorized action | **Listener `/ai/segue` -> HTTP `403`** | Pass |

*Note: AI DJ transition latency reflects the built-in deterministic grounded RAG engine (`LLM_API_KEY` unset). When using an external hosted LLM API, `ragEngine.js` enforces a `2,400 ms` timeout with automatic deterministic fallback to protect the `< 3,000 ms` P95 SLA.*
