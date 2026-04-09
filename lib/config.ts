const DEFAULT_DATABASE_URL = "./data/wallet-matcher.db";
const DEFAULT_MATCHER_URL = "http://localhost:8000";
const DEFAULT_WINDOW_SOURCE_URL = "http://100.100.0.123:3000";
const DEFAULT_WINDOW_SOURCE_KEY = "local-dev-key";
const DEFAULT_MATCHER_V2_JSON_APPEND_MAX = 10_000;
const DEFAULT_MATCHER_V2_SEED_KEYS = ["example-seed-1"];
const DEFAULT_MATCHER_V2_PACKER_PYTHON = "python";
const DEFAULT_MATCHER_V2_MATCH_PAGE_SIZE = 1000;

export interface AppConfig {
  databaseUrl: string;
  matcherBaseUrl: string;
  matcherV2JsonAppendMax: number;
  matcherV2MatchPageSize: number;
  matcherV2PackerPython: string;
  matcherV2SeedKeys: string[];
  windowSourceApiKey: string;
  windowSourceBaseUrl: string;
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  cachedConfig = {
    databaseUrl: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
    matcherBaseUrl: trimSlash(
      process.env.MATCHER_BASE_URL ?? DEFAULT_MATCHER_URL,
    ),
    matcherV2JsonAppendMax: readPositiveInteger(
      process.env.MATCHER_V2_JSON_APPEND_MAX,
      DEFAULT_MATCHER_V2_JSON_APPEND_MAX,
    ),
    matcherV2MatchPageSize: readPositiveInteger(
      process.env.MATCHER_V2_MATCH_PAGE_SIZE,
      DEFAULT_MATCHER_V2_MATCH_PAGE_SIZE,
    ),
    matcherV2PackerPython:
      process.env.MATCHER_V2_PACKER_PYTHON ?? DEFAULT_MATCHER_V2_PACKER_PYTHON,
    matcherV2SeedKeys: readSeedKeys(process.env.MATCHER_V2_SEED_KEYS),
    windowSourceApiKey:
      process.env.WINDOW_SOURCE_API_KEY ?? DEFAULT_WINDOW_SOURCE_KEY,
    windowSourceBaseUrl: trimSlash(
      process.env.WINDOW_SOURCE_BASE_URL ?? DEFAULT_WINDOW_SOURCE_URL,
    ),
  };

  return cachedConfig;
}

export function resetConfigCacheForTests() {
  cachedConfig = null;
}

function readPositiveInteger(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readSeedKeys(value: string | undefined) {
  if (!value) {
    return DEFAULT_MATCHER_V2_SEED_KEYS;
  }

  const keys = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return keys.length > 0 ? keys : DEFAULT_MATCHER_V2_SEED_KEYS;
}

function trimSlash(value: string) {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}
