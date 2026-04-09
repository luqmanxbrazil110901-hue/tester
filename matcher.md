# bnb matcher

This project has 2 local runtimes:

- Fast local Windows mode: host-native `/v2` service
- Legacy compatibility mode: Docker/Python `/v1` service

If you want the high-throughput local path on this machine, use the host-native `/v2` service.

## Quick Start

### Build

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-host-native.ps1
```

This builds:

- `native/bin/bnb_matcher_host.exe`
- `native/bin/bsc_matcher_opencl.exe`

### Run

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-host-native.ps1
```

Default address:

```text
http://127.0.0.1:8000
```

Use another port:

```powershell
$env:BNB_MATCHER_HOST_PORT = "8010"
powershell -ExecutionPolicy Bypass -File .\scripts\run-host-native.ps1
```

### Health Check

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

What you want:

- `"status": "ok"`
- `"warmed": true`
- at least one entry in `opencl_devices`

The host caches its tuned search profile in:

```text
config/host_search_profile.json
```

The first uncached startup can take longer because the host benchmarks lane/profile combinations before writing that cache.

## Main `/v2` Endpoints

### `POST /v2/benchmark`

Raw engine speed benchmark.

Body:

```json
{
  "window_ms": 1500
}
```

Example:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:8000/v2/benchmark `
  -ContentType "application/json" `
  -Body '{"window_ms":1500}'
```

Important fields:

- `attempted_wallets`
- `generator_rate_per_sec`
- `search_duration_ms`
- `selected_lane_count`
- `selected_search_kernel_profile`

### `POST /v2/search-json`

Small/dev one-shot search path.

- up to `10,000` targets
- supports `suffix_len` `1..40`

Body:

```json
{
  "batch_id": "json-test",
  "seed_key_id": "example-seed-1",
  "targets": [
    "0x111111111111111111111111111111111111111f",
    "0x222222222222222222222222222222222222222a"
  ],
  "suffix_len": 1
}
```

Example:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:8000/v2/search-json `
  -ContentType "application/json" `
  -Body '{
    "batch_id": "json-test",
    "seed_key_id": "example-seed-1",
    "targets": [
      "0x111111111111111111111111111111111111111f",
      "0x222222222222222222222222222222222222222a"
    ],
    "suffix_len": 1
  }'
```

### `POST /v2/search`

High-scale one-shot fast path.

- `multipart/form-data`
- up to `1,000,000` packed targets
- optimized for `suffix_len` `1..8`
- use `/v2/search-json` for `suffix_len` `9..40`

Parts:

- `metadata`: JSON with `batch_id`, `seed_key_id`, `suffix_len`
- `targets_file`: `.bmt2.zst` packed target file

The `/v2/search` and `/v2/search-json` responses include:

- `attempted_wallets`
- `generator_rate_per_sec`
- `matched_target_count`
- `ingest_duration_ms`
- `preprocess_duration_ms`
- `search_duration_ms`
- `stream_range_start`
- `stream_range_end`
- `matches`

Each match includes:

- `original_address`
- `generated_address`
- `matched_suffix`
- `stream_id`
- `round`
- `found_id`
- `discovered_at`

## Packed Target Files

Create a packed target file with:

```powershell
.\.venv\Scripts\python.exe -m bnb_matcher.pack_targets pack `
  --input targets.json `
  --output targets.bmt2.zst
```

Example `targets.json`:

```json
{
  "targets": [
    "0x0000000000000000000000000000000000001000",
    "0x0000015c44f962855f7184b8ca65a4f1812d6000",
    "0x00000688768803bbd44095770895ad27ad6b0d95"
  ]
}
```

Example multipart request:

```powershell
curl.exe -X POST http://127.0.0.1:8000/v2/search `
  -F "metadata=@metadata.json;type=application/json" `
  -F "targets_file=@targets.bmt2.zst;type=application/octet-stream"
```

Example `metadata.json`:

```json
{
  "batch_id": "multipart-test",
  "seed_key_id": "example-seed-1",
  "suffix_len": 1
}
```

## Rolling Incremental Sessions

Use rolling sessions when you want the service to keep searching continuously while you keep appending fresh wallet batches.

### Flow

1. Create a session
2. Append wallets every few seconds
3. Poll new matches with a cursor
4. Stop the session when done
5. Delete it when you no longer need its state

### `POST /v2/rolling-sessions`

Creates a session and starts the background search loop.

Body:

```json
{
  "seed_key_id": "example-seed-1",
  "suffix_len": 1,
  "max_unmatched_targets": 1000000
}
```

Response includes:

- `session_id`
- `status`
- `seed_key_id`
- `suffix_len`
- `max_unmatched_targets`
- `started_at`

### `POST /v2/rolling-sessions/{session_id}/append-json`

Small/dev append path.

- up to `10,000` targets per call

Body:

```json
{
  "targets": [
    "0x0000000000000000000000000000000000001000",
    "0x0000000000000000000000000000000000002000"
  ]
}
```

Response includes:

- `incoming_count`
- `accepted_count`
- `duplicate_count`
- `pruned_count`
- `active_unmatched_count`
- `active_bucket_count`

### `POST /v2/rolling-sessions/{session_id}/append`

High-scale append path.

- `multipart/form-data`
- optional `metadata`
- required `targets_file`
- uses the same `.bmt2.zst` format as `/v2/search`

### `GET /v2/rolling-sessions/{session_id}`

Session status and counters.

Important fields:

- `status`
- `active_unmatched_count`
- `active_bucket_count`
- `total_appended_count`
- `total_matched_count`
- `total_pruned_count`
- `next_stream_base`
- `next_match_cursor`

### `GET /v2/rolling-sessions/{session_id}/matches?cursor=0&limit=1000`

Polling endpoint for new matched wallets.

Response includes:

- `cursor`
- `next_cursor`
- `has_more`
- `matches`

Each match includes:

- `original_address`
- `generated_address`
- `matched_suffix`
- `stream_id`
- `round`
- `found_id`
- `discovered_at`

### `POST /v2/rolling-sessions/{session_id}/stop`

Stops the background loop.

The session stays readable after stop until you delete it.

### `DELETE /v2/rolling-sessions/{session_id}`

Deletes the session and frees its in-memory state.

## Resolve Private Keys

### `POST /v2/resolve`

Resolves a `/v2` token to private key material.

Body:

```json
{
  "seed_key_id": "example-seed-1",
  "stream_id": 4,
  "round": 1,
  "found_id": 6403
}
```

Example:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:8000/v2/resolve `
  -ContentType "application/json" `
  -Body '{
    "seed_key_id": "example-seed-1",
    "stream_id": 4,
    "round": 1,
    "found_id": 6403
  }'
```

It returns:

- `offset_private_key_hex`
- `final_private_key_hex`

Use `final_private_key_hex` for wallet import.

Optional sealed-box response:

```json
{
  "seed_key_id": "example-seed-1",
  "stream_id": 4,
  "round": 1,
  "found_id": 6403,
  "seal_public_key_hex": "YOUR_LIBSODIUM_PUBLIC_KEY_HEX",
  "key_id": "your-key-id"
}
```

### Resolve Offline

```powershell
.\.venv\Scripts\python.exe -m bnb_matcher.resolve `
  --seed-key-id example-seed-1 `
  --stream-id 4 `
  --round 1 `
  --found-id 6403 `
  --seed-key-file config\seed_keys.json
```

Optional sealed-box output:

```powershell
.\.venv\Scripts\python.exe -m bnb_matcher.resolve `
  --seed-key-id example-seed-1 `
  --stream-id 4 `
  --round 1 `
  --found-id 6403 `
  --seed-key-file config\seed_keys.json `
  --seal-public-key-hex YOUR_LIBSODIUM_PUBLIC_KEY_HEX `
  --key-id your-key-id
```

## Seed Keys

Local seed registry:

```text
config/seed_keys.json
```

The included file is only an example for testing.

## Legacy Docker Mode

The Docker/Python service is still here for compatibility:

```text
POST /v1/batches/match
```

Run it with:

```powershell
docker compose --env-file compose.local.env up --build
```

That mode is not the local max-throughput target.

## Stop The Host Service

Press `Ctrl+C` in the terminal running `bnb_matcher_host.exe`.
