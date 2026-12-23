/**
 * Multi-client load, latency, queue sync drift, and sentiment shift benchmark.
 * Measures real numbers against PRD Section 10.2 targets:
 *   - API latency (P95, non-AI): < 200 ms
 *   - AI DJ transition generation latency (P95): < 3000 ms
 *   - Queue state sync drift: < 100 ms
 *   - WebSocket message fan-out: < 500 ms
 */
const http = require('http');
const path = require('path');
const { Server } = require(path.resolve(__dirname, '../backend/node_modules/socket.io'));
const { io: Client } = require(path.resolve(__dirname, '../backend/node_modules/socket.io-client'));

const { connectDatabase, disconnectDatabase } = require('../backend/src/config/db');
const { createApp } = require('../backend/src/app');
const { registerLoungeSockets } = require('../backend/src/sockets/loungeSocket');
const { loungeStateManager } = require('../backend/src/services/loungeStateManager');
const { seedDatabase } = require('../backend/src/seed/seedData');

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

function connectSock(baseUrl, token) {
  return new Promise((resolve, reject) => {
    const s = Client(baseUrl, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

function emitAck(sock, event, payload) {
  return new Promise((resolve) => sock.emit(event, payload, resolve));
}

async function runBenchmark() {
  process.env.NODE_ENV = 'test';
  await connectDatabase();
  await seedDatabase({ silent: true });

  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  registerLoungeSockets(io);

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function postJson(endpoint, body, token) {
    const t0 = performance.now();
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    return { status: res.status, data, ms: performance.now() - t0 };
  }

  async function getJson(endpoint, token) {
    const t0 = performance.now();
    const res = await fetch(`${baseUrl}${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    return { status: res.status, data, ms: performance.now() - t0 };
  }

  const hostLogin = await postJson('/api/v1/auth/login', {
    email: 'host@aidj.local',
    password: 'DemoPass123!'
  });
  const hostToken = hostLogin.data.accessToken;

  const listenerLogin = await postJson('/api/v1/auth/login', {
    email: 'listener@aidj.local',
    password: 'DemoPass123!'
  });
  const listenerToken = listenerLogin.data.accessToken;

  // 1. Measure non-AI REST API latencies (30 requests across tracks, dashboard, recommendations)
  const apiLatencies = [];
  for (let i = 0; i < 10; i++) {
    apiLatencies.push((await getJson('/api/v1/tracks', listenerToken)).ms);
    apiLatencies.push((await getJson('/api/v1/tracks/t_2001/acoustic-profile', listenerToken)).ms);
    apiLatencies.push((await getJson('/api/v1/recommendations', listenerToken)).ms);
  }

  // 2. Create benchmark lounge & connect 10 simulated WebSocket clients
  const created = await postJson(
    '/api/v1/lounges',
    { seedTrackId: 't_2001', vibeProfile: 'Benchmark Room' },
    hostToken
  );
  const loungeId = created.data.loungeId;

  const clients = [];
  clients.push(await connectSock(baseUrl, hostToken));
  for (let i = 0; i < 9; i++) {
    clients.push(await connectSock(baseUrl, listenerToken));
  }
  await Promise.all(clients.map((c) => emitAck(c, 'lounge:join', { loungeId })));

  // 3. Measure queue state sync drift across 10 concurrent clients over 10 vote rounds
  const room = await loungeStateManager.getOrLoadRoom(loungeId);
  const syncDrifts = [];
  const fanoutDurations = [];

  for (let round = 0; round < 10; round++) {
    const targetTrackId = room.queue[round % room.queue.length].trackId;
    const arrivals = [];
    const promises = clients.map(
      (c) =>
        new Promise((resolve) => {
          c.once('lounge.queue.update', () => {
            arrivals.push(performance.now());
            resolve();
          });
        })
    );
    const tSend = performance.now();
    clients[round % clients.length].emit('lounge:vote', { loungeId, trackId: targetTrackId });
    await Promise.all(promises);
    const tLast = Math.max(...arrivals);
    const tFirst = Math.min(...arrivals);
    syncDrifts.push(tLast - tFirst);
    fanoutDurations.push(tLast - tSend);
  }

  // 4. Measure AI DJ transition generation latency (20 calls)
  const aiLatencies = [];
  for (let i = 0; i < 20; i++) {
    const seg = await postJson(
      `/api/v1/lounges/${loungeId}/ai/segue`,
      { currentTrackId: 't_2001', currentTs: 195, candidateTrackIds: ['t_2002', 't_2003', 't_2004'] },
      hostToken
    );
    aiLatencies.push(seg.ms);
  }

  // 5. Sentiment burst test
  await emitAck(clients[1], 'lounge:chat:send', { loungeId, body: 'Pure fire banger! 🔥🙌' });
  const beforeSentiment = room.sentimentAggregator.getSummary().rollingScore;
  for (const txt of [
    'Skip this boring track 💀',
    'Vibe is dead 👎',
    'Terrible clashing mix',
    'Not feeling this at all 😴',
    'Energy dropped, turn it off'
  ]) {
    await emitAck(clients[2], 'lounge:chat:send', { loungeId, body: txt });
  }
  const afterSentiment = room.sentimentAggregator.getSummary().rollingScore;

  // 6. RBAC enforcement check
  const rbacCheck = await postJson(
    `/api/v1/lounges/${loungeId}/ai/segue`,
    { currentTrackId: 't_2001' },
    listenerToken
  );

  const report = {
    simulatedClients: clients.length,
    apiLatencyMs: {
      samples: apiLatencies.length,
      p50: percentile(apiLatencies, 50),
      p95: percentile(apiLatencies, 95),
      targetP95: 200
    },
    aiSegueLatencyMs: {
      samples: aiLatencies.length,
      p50: percentile(aiLatencies, 50),
      p95: percentile(aiLatencies, 95),
      targetP95: 3000
    },
    queueSyncDriftMs: {
      rounds: syncDrifts.length,
      p50: percentile(syncDrifts, 50),
      p95: percentile(syncDrifts, 95),
      max: Number(Math.max(...syncDrifts).toFixed(2)),
      targetMax: 100
    },
    wsFanoutMs: {
      p50: percentile(fanoutDurations, 50),
      p95: percentile(fanoutDurations, 95),
      targetMax: 500
    },
    sentimentBurstShift: {
      before: beforeSentiment,
      after: afterSentiment,
      delta: Number((beforeSentiment - afterSentiment).toFixed(3))
    },
    rbacListenerSegueStatus: rbacCheck.status
  };

  console.log(JSON.stringify(report, null, 2));

  clients.forEach((c) => c.disconnect());
  await loungeStateManager.stop();
  io.close();
  server.close();
  await disconnectDatabase();
  process.exit(0);
}

runBenchmark().catch((err) => {
  console.error(err);
  process.exit(1);
});
