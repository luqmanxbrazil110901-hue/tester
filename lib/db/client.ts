import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { drizzle, type SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";

import * as schema from "@/db/schema";
import { getConfig } from "@/lib/config";

type DatabaseContext = {
  client: DatabaseSync;
  db: SqliteRemoteDatabase<typeof schema>;
  filePath: string | null;
};

declare global {
  var __walletMatcherDatabasePromise: Promise<DatabaseContext> | undefined;
  var __walletMatcherWriteChain: Promise<void> | undefined;
}

export async function getDatabase() {
  if (!globalThis.__walletMatcherDatabasePromise) {
    globalThis.__walletMatcherDatabasePromise = initializeDatabase();
  }

  return globalThis.__walletMatcherDatabasePromise;
}

export async function withDatabase<T>(
  callback: (context: DatabaseContext) => T | Promise<T>,
) {
  const context = await getDatabase();
  return callback(context);
}

export async function withDatabaseWrite<T>(
  callback: (context: DatabaseContext) => T | Promise<T>,
) {
  const run = async () => {
    const context = await getDatabase();
    return callback(context);
  };

  const next = (globalThis.__walletMatcherWriteChain ?? Promise.resolve())
    .catch(() => undefined)
    .then(run);

  globalThis.__walletMatcherWriteChain = next.then(
    () => undefined,
    () => undefined,
  );

  return next;
}

export async function resetDatabaseForTests() {
  const existing = globalThis.__walletMatcherDatabasePromise
    ? await globalThis.__walletMatcherDatabasePromise.catch(() => null)
    : null;

  existing?.client.close();

  globalThis.__walletMatcherDatabasePromise = undefined;
  globalThis.__walletMatcherWriteChain = undefined;
}

async function initializeDatabase(): Promise<DatabaseContext> {
  const config = getConfig();
  const filePath = resolveDatabasePath(config.databaseUrl);

  if (filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }

  const client = new DatabaseSync(filePath ?? ":memory:");
  client.exec("PRAGMA foreign_keys = ON;");
  initializeSchema(client);

  const db = drizzle<typeof schema>(
    async (query, params, method) =>
      executeQuery(client, query, params, method) as unknown as { rows: unknown[] },
    { schema },
  );

  return { client, db, filePath };
}

function resolveDatabasePath(databaseUrl: string) {
  if (databaseUrl === ":memory:") {
    return null;
  }

  return path.isAbsolute(databaseUrl)
    ? databaseUrl
    : path.join(process.cwd(), databaseUrl);
}

function executeQuery(
  client: DatabaseSync,
  query: string,
  params: unknown[],
  method: "run" | "all" | "values" | "get",
) {
  const statement = client.prepare(query);
  const normalizedParams = params.map(normalizeSqliteParam) as any[];
  switch (method) {
    case "run": {
      const result = statement.run(...normalizedParams);
      return {
        rows: [
          {
            changes: Number(result.changes),
            lastInsertRowid:
              result.lastInsertRowid === undefined
                ? null
                : Number(result.lastInsertRowid),
          },
        ],
      };
    }
    case "get": {
      statement.setReturnArrays(true);
      const row = statement.get(...normalizedParams);
      return { rows: row };
    }
    case "values": {
      statement.setReturnArrays(true);
      return {
        rows: statement.all(...normalizedParams),
      };
    }
    case "all":
    default:
      statement.setReturnArrays(true);
      return { rows: statement.all(...normalizedParams) };
  }
}

function initializeSchema(client: DatabaseSync) {
  client.exec(`
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL,
      seed_key_id TEXT,
      suffix_len INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      started_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      finished_at INTEGER,
      stop_requested_at INTEGER,
      matcher_session_id TEXT,
      session_status TEXT,
      next_match_cursor INTEGER NOT NULL DEFAULT 0,
      cycle_count INTEGER NOT NULL DEFAULT 0,
      total_incoming_targets INTEGER NOT NULL DEFAULT 0,
      total_appended_targets INTEGER NOT NULL DEFAULT 0,
      total_duplicate_targets INTEGER NOT NULL DEFAULT 0,
      total_pruned_targets INTEGER NOT NULL DEFAULT 0,
      total_matched_targets INTEGER NOT NULL DEFAULT 0,
      total_attempted_wallets INTEGER NOT NULL DEFAULT 0,
      active_unmatched_count INTEGER NOT NULL DEFAULT 0,
      active_bucket_count INTEGER NOT NULL DEFAULT 0,
      avg_keys_per_sec REAL NOT NULL DEFAULT 0,
      peak_keys_per_sec REAL NOT NULL DEFAULT 0,
      avg_gpu_util REAL NOT NULL DEFAULT 0,
      peak_gpu_util REAL NOT NULL DEFAULT 0,
      avg_cpu_util REAL NOT NULL DEFAULT 0,
      peak_cpu_util REAL NOT NULL DEFAULT 0,
      latest_host_memory_used_mb REAL NOT NULL DEFAULT 0,
      latest_host_memory_total_mb REAL NOT NULL DEFAULT 0,
      latest_host_memory_percent REAL NOT NULL DEFAULT 0,
      error_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS run_cycles (
      id TEXT PRIMARY KEY NOT NULL,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      cycle_index INTEGER NOT NULL,
      scheduled_at INTEGER NOT NULL,
      source_fetched_at INTEGER,
      source_wallet_count INTEGER NOT NULL DEFAULT 0,
      append_mode TEXT,
      matcher_session_status TEXT,
      incoming_target_count INTEGER NOT NULL DEFAULT 0,
      appended_target_count INTEGER NOT NULL DEFAULT 0,
      duplicate_target_count INTEGER NOT NULL DEFAULT 0,
      pruned_target_count INTEGER NOT NULL DEFAULT 0,
      matched_target_count INTEGER NOT NULL DEFAULT 0,
      attempted_wallets INTEGER NOT NULL DEFAULT 0,
      generator_rate_per_sec REAL,
      matcher_started_at INTEGER,
      matcher_finished_at INTEGER,
      matcher_duration_ms INTEGER,
      gpu_util_percent REAL,
      gpu_memory_used_mb REAL,
      cpu_util_percent REAL,
      host_memory_used_mb REAL,
      host_memory_total_mb REAL,
      host_memory_percent REAL,
      session_total_appended_targets INTEGER NOT NULL DEFAULT 0,
      session_total_matched_targets INTEGER NOT NULL DEFAULT 0,
      active_unmatched_count INTEGER NOT NULL DEFAULT 0,
      active_bucket_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      error_message TEXT,
      source_window_label TEXT,
      source_window_start_block INTEGER,
      source_window_end_block INTEGER,
      source_head_block INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS run_matches (
      id TEXT PRIMARY KEY NOT NULL,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      cycle_id TEXT REFERENCES run_cycles(id) ON DELETE SET NULL,
      discovered_at INTEGER,
      original_address TEXT NOT NULL,
      generated_address TEXT NOT NULL,
      matched_suffix TEXT NOT NULL,
      stream_id INTEGER NOT NULL,
      round INTEGER NOT NULL,
      found_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS run_cycles_run_id_idx
      ON run_cycles(run_id, cycle_index);

    CREATE INDEX IF NOT EXISTS runs_status_idx
      ON runs(status, started_at DESC);

    CREATE INDEX IF NOT EXISTS run_matches_run_id_idx
      ON run_matches(run_id, discovered_at DESC, created_at DESC);

    CREATE UNIQUE INDEX IF NOT EXISTS run_matches_run_token_idx
      ON run_matches(run_id, stream_id, round, found_id);
  `);

  ensureTableColumns(client, "runs", [
    ["seed_key_id", "TEXT"],
    ["matcher_session_id", "TEXT"],
    ["session_status", "TEXT"],
    ["next_match_cursor", "INTEGER NOT NULL DEFAULT 0"],
    ["total_incoming_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["total_appended_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["total_duplicate_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["total_pruned_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["active_unmatched_count", "INTEGER NOT NULL DEFAULT 0"],
    ["active_bucket_count", "INTEGER NOT NULL DEFAULT 0"],
    ["avg_cpu_util", "REAL NOT NULL DEFAULT 0"],
    ["peak_cpu_util", "REAL NOT NULL DEFAULT 0"],
    ["latest_host_memory_used_mb", "REAL NOT NULL DEFAULT 0"],
    ["latest_host_memory_total_mb", "REAL NOT NULL DEFAULT 0"],
    ["latest_host_memory_percent", "REAL NOT NULL DEFAULT 0"],
  ]);

  ensureTableColumns(client, "run_cycles", [
    ["append_mode", "TEXT"],
    ["matcher_session_status", "TEXT"],
    ["incoming_target_count", "INTEGER NOT NULL DEFAULT 0"],
    ["appended_target_count", "INTEGER NOT NULL DEFAULT 0"],
    ["duplicate_target_count", "INTEGER NOT NULL DEFAULT 0"],
    ["pruned_target_count", "INTEGER NOT NULL DEFAULT 0"],
    ["cpu_util_percent", "REAL"],
    ["host_memory_used_mb", "REAL"],
    ["host_memory_total_mb", "REAL"],
    ["host_memory_percent", "REAL"],
    ["session_total_appended_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["session_total_matched_targets", "INTEGER NOT NULL DEFAULT 0"],
    ["active_unmatched_count", "INTEGER NOT NULL DEFAULT 0"],
    ["active_bucket_count", "INTEGER NOT NULL DEFAULT 0"],
  ]);
}

function ensureTableColumns(
  client: DatabaseSync,
  tableName: string,
  definitions: [columnName: string, columnSql: string][],
) {
  const existingColumns = new Set(
    client
      .prepare(`PRAGMA table_info(${tableName})`)
      .all() as Array<{ name?: string }>,
  );

  const names = new Set(
    [...existingColumns]
      .map((column) => column.name)
      .filter((value): value is string => Boolean(value)),
  );

  for (const [columnName, columnSql] of definitions) {
    if (names.has(columnName)) {
      continue;
    }

    client.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnSql}`);
  }
}

function normalizeSqliteParam(param: unknown): unknown {
  if (param === null || param === undefined) {
    return param ?? null;
  }

  if (
    typeof param === "string" ||
    typeof param === "number" ||
    typeof param === "boolean" ||
    typeof param === "bigint"
  ) {
    return typeof param === "bigint" ? Number(param) : param;
  }

  if (param instanceof Date) {
    return param.getTime();
  }

  if (ArrayBuffer.isView(param) || param instanceof ArrayBuffer) {
    return param;
  }

  if (typeof param === "object" && "value" in param) {
    return normalizeSqliteParam((param as { value: unknown }).value);
  }

  if (typeof param === "object" && typeof param.valueOf === "function") {
    const primitive = param.valueOf();
    if (primitive !== param) {
      return normalizeSqliteParam(primitive);
    }
  }

  return String(param);
}
