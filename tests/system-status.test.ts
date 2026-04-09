import { describe, expect, it } from "vitest";

import { composeSystemStatus } from "@/lib/services/system-status";
import { createSystemStatus } from "@/tests/fixtures";

describe("composeSystemStatus", () => {
  it("prefers matcher metrics gpu samples and falls back between sources", () => {
    const status = createSystemStatus();
    const composed = composeSystemStatus({
      health: status.source.health,
      readiness: status.source.readiness,
      indexer: status.source.indexer,
      matcherHealth: {
        ...status.matcher.health,
        gpus: [],
      },
      matcherMetrics: status.matcher.metrics,
    });

    expect(composed.matcher.health.gpus).toEqual(status.matcher.metrics.gpus);
    expect(composed.matcher.metrics.gpus).toEqual(status.matcher.metrics.gpus);
    expect(composed.source.readiness.ready).toBe(true);
  });
});
