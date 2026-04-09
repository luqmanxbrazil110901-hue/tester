import { describe, expect, it } from "vitest";

import { parseMatcherMetrics } from "@/lib/services/matcher-metrics";

const metricsFixture = `
# HELP bnb_matcher_generation_rate_per_sec Most recent aggregate wallet generation rate
# TYPE bnb_matcher_generation_rate_per_sec gauge
bnb_matcher_generation_rate_per_sec 5344792.56
# HELP bnb_matcher_active_batches Number of batches currently being processed
# TYPE bnb_matcher_active_batches gauge
bnb_matcher_active_batches 1
# HELP bnb_matcher_worker_up Worker backend health status
# TYPE bnb_matcher_worker_up gauge
bnb_matcher_worker_up{worker_id="worker-0"} 1
# HELP bnb_matcher_gpu_count Number of NVIDIA GPUs detected on the host
# TYPE bnb_matcher_gpu_count gauge
bnb_matcher_gpu_count 1
# HELP bnb_matcher_gpu_memory_total_mb Total GPU memory for each detected GPU in MiB
# TYPE bnb_matcher_gpu_memory_total_mb gauge
bnb_matcher_gpu_memory_total_mb{gpu_index="0",gpu_name="RTX"} 16376
# HELP bnb_matcher_gpu_memory_used_mb Used GPU memory for each detected GPU in MiB
# TYPE bnb_matcher_gpu_memory_used_mb gauge
bnb_matcher_gpu_memory_used_mb{gpu_index="0",gpu_name="RTX"} 3666
# HELP bnb_matcher_gpu_utilization_percent Current GPU utilization percentage for each detected GPU
# TYPE bnb_matcher_gpu_utilization_percent gauge
bnb_matcher_gpu_utilization_percent{gpu_index="0",gpu_name="RTX"} 6
`;

describe("parseMatcherMetrics", () => {
  it("maps top-level gauges and gpu samples", () => {
    const parsed = parseMatcherMetrics(metricsFixture);

    expect(parsed.generationRatePerSec).toBe(5_344_792.56);
    expect(parsed.activeBatches).toBe(1);
    expect(parsed.gpuCount).toBe(1);
    expect(parsed.gpus[0]).toEqual({
      index: 0,
      name: "RTX",
      utilizationGpuPercent: 6,
      memoryUsedMb: 3666,
      memoryTotalMb: 16376,
    });
  });
});
