"use client";

import { getCycleStatusLabel, type Dictionary } from "@/lib/i18n";
import type { LocaleCode, RunCycle } from "@/lib/types";
import {
  formatDurationShort,
  formatInteger,
  formatPercent,
  formatRate,
} from "@/lib/ui-format";

export function RunCycleTable({
  cycles,
  dictionary,
  locale,
}: Readonly<{
  cycles: RunCycle[];
  dictionary: Dictionary;
  locale: LocaleCode;
}>) {
  if (cycles.length === 0) {
    return null;
  }

  return (
    <div className="cycle-table-shell">
      <table className="cycle-table">
        <thead>
          <tr>
            <th>{dictionary.cycles}</th>
            <th>{dictionary.sourceWindow}</th>
            <th>{dictionary.incomingTargets}</th>
            <th>{dictionary.appendedTargets}</th>
            <th>{dictionary.matchedTargets}</th>
            <th>{dictionary.matchRate}</th>
            <th>{dictionary.keysPerSec}</th>
            <th>{dictionary.cpuUsage}</th>
            <th>{dictionary.gpuUsage}</th>
            <th>{dictionary.activeBacklog}</th>
            <th>{dictionary.cycleDuration}</th>
            <th>{dictionary.status}</th>
          </tr>
        </thead>
        <tbody>
          {cycles.map((cycle) => (
            <tr key={cycle.id}>
              <td>{cycle.cycleIndex}</td>
              <td>{cycle.sourceWindowLabel ?? dictionary.noData}</td>
              <td>{formatInteger(locale, cycle.incomingTargetCount, dictionary)}</td>
              <td>{formatInteger(locale, cycle.appendedTargetCount, dictionary)}</td>
              <td>{formatInteger(locale, cycle.matchedTargetCount, dictionary)}</td>
              <td>{formatPercent(locale, cycle.matchRate)}</td>
              <td>{formatRate(locale, cycle.generatorRatePerSec ?? 0)}</td>
              <td>
                {cycle.cpuUtilPercent !== null
                  ? `${formatInteger(locale, Math.round(cycle.cpuUtilPercent), dictionary)}%`
                  : dictionary.noData}
              </td>
              <td>
                {cycle.gpuUtilPercent !== null
                  ? `${formatInteger(locale, Math.round(cycle.gpuUtilPercent), dictionary)}%`
                  : dictionary.noData}
              </td>
              <td>{formatInteger(locale, cycle.activeUnmatchedCount, dictionary)}</td>
              <td>
                {cycle.matcherDurationMs !== null
                  ? formatDurationShort(locale, cycle.matcherDurationMs)
                  : dictionary.noData}
              </td>
              <td>
                <span className={`table-status ${cycle.status}`}>
                  {getCycleStatusLabel(locale, cycle.status)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
