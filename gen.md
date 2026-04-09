• Public

  - GET /healthz
    Basic liveness check. Returns { ok, role, chain }. It only tells you the process is up, not that indexing is ready. Route: src/api/server.ts#L54
  - GET /readyz
    Readiness check for the qualified window. Returns 200 { ok: true } only when the latest high-value window is built and synchronized. Returns 503 if backfill is still
    required or the latest qualified window is not ready. Route: src/api/server.ts#L60
  - GET /metrics
    Prometheus-style text metrics. Includes window head block, total transactions, candidate/qualified address counts, and backfill/live indexer gauges. Route: src/api/
    server.ts#L86

  Protected
  All /v1/* endpoints require header x-api-key: <API_KEY>. Auth hook: src/api/server.ts#L114

  - GET /v1/indexer/status
    Returns indexer progress and sync state: backfill complete flag, next backfill block, backfill head, live indexed block, and latest qualified window head block. Route: src/
    api/server.ts#L124
  - GET /v1/windows/latest?mode=unique|over-10k
    Returns the latest cached 10-block window. Route: src/api/server.ts#L128
    mode=unique returns all unique wallets seen in the last 10 blocks, unfiltered.
    mode=over-10k returns only wallets currently valued over $10,000.
    Omitted mode defaults to the high-value mode. Accepted aliases are high-value, over10k, and qualified. Parser: src/api/server.ts#L294
    Response shape is LatestWindowPayload: src/types.ts#L136
  - POST /v1/windows/latest/deliver
    Enqueues delivery of the latest high-value window to the configured downstream webhook. It does not deliver the unique mode. Route: src/api/server.ts#L173
    Optional JSON body:

    {
      "clientRequestId": "your-idempotency-key",
      "metadata": { "anything": "json-object" }
    }

    Body type: src/types.ts#L151
    Returns 202 with a delivery summary, or the existing summary if the same clientRequestId was already used.

  Examples:

  curl -H 'x-api-key: local-dev-key' 'http://100.100.0.123:3000/v1/windows/latest?mode=unique'
  curl -H 'x-api-key: local-dev-key' 'http://100.100.0.123:3000/v1/windows/latest?mode=over-10k'
  curl -H 'x-api-key: local-dev-key' 'http://100.100.0.123:3000/v1/indexer/status'
