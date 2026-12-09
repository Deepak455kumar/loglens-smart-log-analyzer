/**
 * Deterministic synthetic log generator for LogLens v0.1.0 Demo Mode.
 * Generates 2,360 fictional operational records using RFC 5737 documentation IPs
 * and RFC 2606 .example/.invalid placeholders — zero real user or account data.
 */

function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_TEMPLATES = [
  // CRITICAL (~0.4%)
  {
    weight: 4,
    level: 'CRITICAL',
    service: 'db-cluster',
    messages: [
      'Primary replica failover triggered: write quorum temporarily degraded on shard-02',
      'Connection pool exhausted (250/250 active); rejecting new transactions on replica-east',
    ],
  },
  {
    weight: 2,
    level: 'CRITICAL',
    service: 'payment-service',
    messages: [
      'Settlement ledger checksum mismatch on synthetic batch #SYN-9041; circuit breaker opened',
    ],
  },

  // ERROR (~7.5%)
  {
    weight: 34,
    level: 'ERROR',
    service: 'order-service',
    messages: [
      'HTTP 500: Internal Server Error at /api/v1/orders/checkout (upstream timeout after 5000 ms)',
      'HTTP 500: Internal Server Error at /api/v1/orders/sync — inventory lock contention',
      'Failed to serialize order receipt payload for synthetic order ord_syn_48210',
    ],
  },
  {
    weight: 32,
    level: 'ERROR',
    service: 'auth-service',
    messages: [
      "Authentication failed for synthetic account 'demo.operator@example.test' (invalid token signature)",
      "Session refresh rejected for synthetic account 'svc.audit@example.test' (expired refresh grant)",
      'JWKS key rotation fetch timed out after 3000 ms from internal-idp.example.invalid',
    ],
  },
  {
    weight: 20,
    level: 'ERROR',
    service: 'web-gateway',
    messages: [
      "Unhandled exception in edge middleware: TypeError: Cannot read properties of undefined (reading 'traceId')",
      'Upstream 502 Bad Gateway received from catalog-worker:8443 during GET /api/v1/catalog',
    ],
  },
  {
    weight: 14,
    level: 'ERROR',
    service: 'payment-service',
    messages: [
      'Sandbox gateway declined authorization for synthetic ref pay_syn_7731 (code: GATEWAY_TIMEOUT)',
      'Webhook signature verification failed on /webhooks/sandbox-billing from 198.51.100.44',
    ],
  },

  // WARN (~13.5%)
  {
    weight: 56,
    level: 'WARN',
    service: 'api-gateway',
    messages: [
      'High response latency detected: 2,184 ms for GET /api/v1/reports (SLO threshold: 800 ms)',
      'Rate limit approaching for documentation IP 192.0.2.34 (85% of burst window consumed)',
      'Client retry spike observed on /api/v1/search (retry-attempt=2, backoff=400ms)',
    ],
  },
  {
    weight: 48,
    level: 'WARN',
    service: 'cache-service',
    messages: [
      'Cache miss ratio elevated: 43.2% over trailing 5m window (threshold: 30.0%)',
      'Eviction pressure rising on redis-cache-01: memory utilization at 82.5%',
    ],
  },
  {
    weight: 36,
    level: 'WARN',
    service: 'notification-worker',
    messages: [
      'Outbound digest queue lag reached 42 s (128 synthetic notifications buffered)',
      'SMTP sandbox relay responded with 451 temporary deferral; scheduled retry in 30 s',
    ],
  },
  {
    weight: 28,
    level: 'WARN',
    service: 'auth-service',
    messages: [
      'MFA challenge timeout for synthetic session sess_demo_8192 from 203.0.113.19',
      'Deprecated OAuth scope requested by synthetic client app_sandbox_portal',
    ],
  },

  // INFO (~69%)
  {
    weight: 210,
    level: 'INFO',
    service: 'api-gateway',
    messages: [
      'HTTP 200 GET /api/v1/healthz completed in 4 ms',
      'HTTP 200 GET /api/v1/dashboard/summary completed in 38 ms',
      'HTTP 201 POST /api/v1/events/ingest completed in 19 ms',
      'TLS session resumed via ticket for documentation client 192.0.2.12',
    ],
  },
  {
    weight: 185,
    level: 'INFO',
    service: 'user-service',
    messages: [
      'Synthetic user session initialized: sessionId=sess_demo_4f8a21',
      'Profile preferences read from replica in 6 ms (tenant=demo-workspace)',
      'Role permissions cache warmed for synthetic group ops-viewer',
    ],
  },
  {
    weight: 160,
    level: 'INFO',
    service: 'payment-service',
    messages: [
      'Sandbox transaction settled: orderId=ord_syn_34721, amount=1299.00 INR (fictional)',
      'Idempotency key verified for synthetic checkout chk_demo_99201',
      'Daily reconciliation heartbeat succeeded across 3 synthetic ledgers',
    ],
  },
  {
    weight: 145,
    level: 'INFO',
    service: 'scheduler',
    messages: [
      'Periodic log compaction job completed in 1.24 s (0 cold segments archived)',
      'Metrics rollup task finished: 64 synthetic series aggregated cleanly',
      'Temp artifact cleanup job removed 14 expired sandbox snapshots',
    ],
  },
  {
    weight: 140,
    level: 'INFO',
    service: 'order-service',
    messages: [
      'Synthetic order ord_syn_50912 transitioned from CREATED to CONFIRMED',
      'Inventory reservation confirmed for SKU-DEMO-104 (qty=2, warehouse=syn-west)',
    ],
  },

  // DEBUG (~9.6%)
  {
    weight: 60,
    level: 'DEBUG',
    service: 'cache-service',
    messages: [
      'Key lookup hit: ns=session:demo:4f8a21 ttl_remaining=1740s',
      'Pipeline batch flushed 16 commands to cluster node 10.0.0.14:6379 in 0.8 ms',
    ],
  },
  {
    weight: 58,
    level: 'DEBUG',
    service: 'db-cluster',
    messages: [
      'Query planner selected index idx_orders_created_at (cost=1.14..8.42 rows=10)',
      'Read connection acquired from pool in 0.4 ms (active=24, idle=76)',
    ],
  },
];

export const DEMO_RECORD_COUNT = 2360;

export function generateSyntheticDemoLogs(count = DEMO_RECORD_COUNT) {
  const rng = createSeededRng(0x0141061e);
  const totalWeight = DEMO_TEMPLATES.reduce((sum, item) => sum + item.weight, 0);

  // Start at 2026-12-09T09:15:00.000Z and step forward deterministically
  let currentEpochMs = Date.UTC(2026, 11, 9, 9, 15, 0, 112);
  const generated = [];

  for (let i = 0; i < count; i += 1) {
    // Step 150 ms – 2400 ms between events (~45 minutes span for 2,360 events)
    const deltaMs = Math.floor(150 + rng() * 2250);
    currentEpochMs += deltaMs;

    let pick = rng() * totalWeight;
    let chosen = DEMO_TEMPLATES[DEMO_TEMPLATES.length - 1];
    for (let t = 0; t < DEMO_TEMPLATES.length; t += 1) {
      pick -= DEMO_TEMPLATES[t].weight;
      if (pick <= 0) {
        chosen = DEMO_TEMPLATES[t];
        break;
      }
    }

    const msgIndex = Math.floor(rng() * chosen.messages.length);
    const message = chosen.messages[msgIndex];
    const iso = new Date(currentEpochMs).toISOString();
    const displayTimestamp = iso.replace('T', ' ').replace('Z', '');
    const rowNumber = i + 1;

    generated.push({
      id: `demo-${rowNumber}`,
      rowNumber,
      csvLineNumber: rowNumber + 1,
      timestamp: displayTimestamp,
      rawTimestamp: iso,
      timestampValid: true,
      timestampMs: currentEpochMs,
      level: chosen.level,
      rawLevel: chosen.level,
      service: chosen.service,
      message,
    });
  }

  return generated;
}
