"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { LocaleCode, RunCycle } from "@/lib/types";
import { formatCompact, formatPercent } from "@/lib/ui-format";

interface RunChartsProps {
  cycles: RunCycle[];
  labels: {
    appendAcceptanceRate: string;
    backlog: string;
    compute: string;
    cumulativeMatchRate: string;
    matchDelta: string;
    throughput: string;
  };
  locale: LocaleCode;
}

export function RunCharts({ cycles, labels, locale }: RunChartsProps) {
  if (cycles.length === 0) {
    return (
      <div className="empty-chart-state">
        Cycle charts will appear once the run records activity.
      </div>
    );
  }

  const chartData = cycles.map((cycle) => ({
    acceptanceRate: Number((cycle.appendAcceptanceRate * 100).toFixed(2)),
    backlog: cycle.activeUnmatchedCount,
    cpuUtil: cycle.cpuUtilPercent ?? 0,
    cycle: cycle.cycleIndex,
    gpuUtil: cycle.gpuUtilPercent ?? 0,
    keysPerSec: cycle.generatorRatePerSec ?? 0,
    matchDelta: cycle.matchedTargetCount,
    matchRate: Number((cycle.matchRate * 100).toFixed(2)),
  }));

  return (
    <div className="chart-grid">
      <ChartCard title={labels.cumulativeMatchRate}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" unit="%" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [formatPercent(locale, value / 100), labels.cumulativeMatchRate]}
            />
            <Line
              dataKey="matchRate"
              stroke="#68f5cf"
              strokeWidth={2.5}
              dot={false}
              type="monotone"
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={labels.matchDelta}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [formatCompact(locale, value), labels.matchDelta]}
            />
            <Bar dataKey="matchDelta" fill="#ff8d6d" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={labels.appendAcceptanceRate}>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="acceptGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#43c4ff" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#43c4ff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" unit="%" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [formatPercent(locale, value / 100), labels.appendAcceptanceRate]}
            />
            <Area
              dataKey="acceptanceRate"
              fill="url(#acceptGradient)"
              stroke="#43c4ff"
              strokeWidth={2.25}
              type="monotone"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={labels.throughput}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [formatCompact(locale, value), labels.throughput]}
            />
            <Line
              dataKey="keysPerSec"
              stroke="#43c4ff"
              strokeWidth={2.25}
              dot={false}
              type="monotone"
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={labels.compute}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" unit="%" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number, name: string) => [
                formatPercent(locale, value / 100),
                name === "cpuUtil" ? "CPU" : "GPU",
              ]}
            />
            <Line
              dataKey="cpuUtil"
              stroke="#f5cb68"
              strokeWidth={2.1}
              dot={false}
              type="monotone"
            />
            <Line
              dataKey="gpuUtil"
              stroke="#68f5cf"
              strokeWidth={2.1}
              dot={false}
              type="monotone"
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={labels.backlog}>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="backlogGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f5cb68" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#f5cb68" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="cycle" stroke="rgba(255,255,255,0.55)" />
            <YAxis stroke="rgba(255,255,255,0.55)" />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [formatCompact(locale, value), labels.backlog]}
            />
            <Area
              dataKey="backlog"
              fill="url(#backlogGradient)"
              stroke="#f5cb68"
              strokeWidth={2.25}
              type="monotone"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function ChartCard({
  children,
  title,
}: Readonly<{ children: React.ReactNode; title: string }>) {
  return (
    <div className="chart-card">
      <div className="chart-card-title">{title}</div>
      {children}
    </div>
  );
}

const tooltipStyle = {
  background: "rgba(18, 25, 33, 0.95)",
  border: "1px solid rgba(104, 245, 207, 0.16)",
  borderRadius: 14,
  color: "#eff6ff",
};
