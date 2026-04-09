import os from "node:os";

import type { HostTelemetrySnapshot } from "@/lib/types";

interface CpuSample {
  idle: number;
  total: number;
}

const MB = 1024 * 1024;

let previousCpuSample = readCpuSample();

export function getHostTelemetry(): HostTelemetrySnapshot {
  const currentCpuSample = readCpuSample();
  const cpuPercent = calculateCpuPercent(previousCpuSample, currentCpuSample);
  previousCpuSample = currentCpuSample;

  const memoryTotalMb = os.totalmem() / MB;
  const memoryUsedMb = (os.totalmem() - os.freemem()) / MB;
  const memoryPercent =
    memoryTotalMb > 0 ? (memoryUsedMb / memoryTotalMb) * 100 : null;

  return {
    cpuPercent,
    memoryUsedMb,
    memoryTotalMb,
    memoryPercent,
  };
}

export function resetHostTelemetryForTests() {
  previousCpuSample = readCpuSample();
}

function calculateCpuPercent(previous: CpuSample, current: CpuSample) {
  const deltaTotal = current.total - previous.total;
  const deltaIdle = current.idle - previous.idle;

  if (deltaTotal <= 0) {
    return null;
  }

  return ((deltaTotal - deltaIdle) / deltaTotal) * 100;
}

function readCpuSample(): CpuSample {
  let idle = 0;
  let total = 0;

  for (const cpu of os.cpus()) {
    idle += cpu.times.idle;
    total +=
      cpu.times.idle +
      cpu.times.irq +
      cpu.times.nice +
      cpu.times.sys +
      cpu.times.user;
  }

  return { idle, total };
}
