import type { SystemStatus } from "@/lib/types";
import { MatcherClient } from "@/lib/services/matcher-client";
import { SourceClient } from "@/lib/services/source-client";
import {
  getHostTelemetry,
  resetHostTelemetryForTests,
} from "@/lib/services/host-telemetry";

const CACHE_WINDOW_MS = 2000;

let cachedStatus: { expiresAt: number; value: SystemStatus } | null = null;
let inFlightStatus: Promise<SystemStatus> | null = null;

export async function getSystemStatus(options?: { force?: boolean }) {
  const now = Date.now();

  if (!options?.force && cachedStatus && cachedStatus.expiresAt > now) {
    return cachedStatus.value;
  }

  if (!options?.force && inFlightStatus) {
    return inFlightStatus;
  }

  const run = fetchSystemStatus().then((value) => {
    cachedStatus = {
      value,
      expiresAt: Date.now() + CACHE_WINDOW_MS,
    };
    return value;
  });

  inFlightStatus = run.finally(() => {
    inFlightStatus = null;
  });

  return inFlightStatus;
}

export async function fetchSystemStatus() {
  const sourceClient = new SourceClient();
  const matcherClient = new MatcherClient();

  const [health, readiness, indexer, matcherHealth, matcherMetrics] =
    await Promise.all([
      sourceClient.getHealth(),
      sourceClient.getReadiness(),
      sourceClient.getIndexerStatus(),
      matcherClient.getHealth(),
      matcherClient.getMetrics(),
    ]);

  return composeSystemStatus({
    health,
    host: getHostTelemetry(),
    readiness,
    indexer,
    matcherHealth,
    matcherMetrics,
  });
}

export function composeSystemStatus(input: {
  health: Awaited<ReturnType<SourceClient["getHealth"]>>;
  host: SystemStatus["host"];
  readiness: Awaited<ReturnType<SourceClient["getReadiness"]>>;
  indexer: Awaited<ReturnType<SourceClient["getIndexerStatus"]>>;
  matcherHealth: Awaited<ReturnType<MatcherClient["getHealth"]>>;
  matcherMetrics: Awaited<ReturnType<MatcherClient["getMetrics"]>>;
}) {
  return {
    capturedAt: new Date().toISOString(),
    host: input.host,
    source: {
      health: input.health,
      readiness: input.readiness,
      indexer: input.indexer,
    },
    matcher: {
      health: {
        ...input.matcherHealth,
        gpus:
          input.matcherHealth.gpus.length > 0
            ? input.matcherHealth.gpus
            : input.matcherMetrics.gpus,
      },
      metrics: {
        ...input.matcherMetrics,
        gpus:
          input.matcherMetrics.gpus.length > 0
            ? input.matcherMetrics.gpus
            : input.matcherHealth.gpus,
      },
    },
  } satisfies SystemStatus;
}

export function resetSystemStatusCacheForTests() {
  cachedStatus = null;
  inFlightStatus = null;
  resetHostTelemetryForTests();
}
