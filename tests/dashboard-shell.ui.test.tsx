import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DashboardShell } from "@/components/dashboard-shell";
import { createRunDetail, createSnapshot } from "@/tests/fixtures";

vi.mock("@/components/run-charts", () => ({
  RunCharts: () => <div data-testid="run-charts">charts</div>,
}));

class MockEventSource {
  static instances: MockEventSource[] = [];

  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onopen: ((event: Event) => void) | null = null;
  readonly url: string;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  close() {}
}

describe("DashboardShell", () => {
  beforeEach(() => {
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource as unknown as typeof EventSource);
    vi.stubGlobal("fetch", vi.fn());
  });

  it("renders v2 analytics and applies live snapshot updates from the stream", async () => {
    render(
      <DashboardShell initialLocale="en" initialSnapshot={createSnapshot()} />,
    );

    expect(screen.getByText("Wallet Matcher Analytics")).toBeInTheDocument();
    expect(screen.getAllByText("Overall match rate").length).toBeGreaterThan(0);
    expect(screen.getAllByText("30%").length).toBeGreaterThan(0);

    const nextSnapshot = createSnapshot({
      overallMetrics: {
        ...createSnapshot().overallMetrics,
        latestKeysPerSec: 6_000_000,
      },
      systemStatus: {
        ...createSnapshot().systemStatus,
        matcher: {
          ...createSnapshot().systemStatus.matcher,
          metrics: {
            ...createSnapshot().systemStatus.matcher.metrics,
            generationRatePerSec: 6_000_000,
          },
        },
      },
    });

    await act(async () => {
      MockEventSource.instances[0]?.onmessage?.(
        new MessageEvent("message", { data: JSON.stringify(nextSnapshot) }),
      );
    });

    await waitFor(() => {
      expect(screen.getAllByText(/6M \/ s/)[0]).toBeInTheDocument();
    });
  });

  it("starts and stops a run through the API with a seed key", async () => {
    const activeRunSnapshot = createSnapshot({
      activeRun: createRunDetail({
        id: "active-run",
        matchCount: 0,
        status: "active",
      }),
      overallMetrics: {
        ...createSnapshot().overallMetrics,
        activeRuns: 1,
      },
      runs: [],
    });

    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ run: { id: "active-run" } }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(activeRunSnapshot), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ run: { id: "active-run" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(activeRunSnapshot), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    render(
      <DashboardShell initialLocale="en" initialSnapshot={createSnapshot()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Start run/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/runs",
        expect.objectContaining({
          method: "POST",
        }),
      );
    });

    const startCall = fetchMock.mock.calls[0];
    expect(startCall?.[1]).toMatchObject({
      method: "POST",
    });
    expect(String((startCall?.[1] as RequestInit)?.body)).toContain("seed-alpha");

    await act(async () => {
      MockEventSource.instances[0]?.onmessage?.(
        new MessageEvent("message", { data: JSON.stringify(activeRunSnapshot) }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Run active-r/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Stop active run/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/runs/active-run/stop",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });

  it("generates overall and session reports from the dashboard", async () => {
    render(
      <DashboardShell
        initialLocale="en"
        initialSnapshot={createSnapshot({
          activeRun: createRunDetail({
            id: "active-run",
            matchCount: 0,
            status: "active",
          }),
          runs: [],
        })}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Generate overall report/i }),
    );

    expect(screen.getByText("Overall matching report")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy report/i })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Generate session report/i }),
    );

    expect(screen.getByText("Session report")).toBeInTheDocument();
  });
});
