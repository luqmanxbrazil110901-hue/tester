import { getDashboardSnapshot } from "@/lib/dashboard";
import { getRunManager } from "@/lib/runs/manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STREAM_INTERVAL_MS = 3000;
const HEARTBEAT_INTERVAL_MS = 15000;

export async function GET(request: Request) {
  const manager = getRunManager();
  await manager.initialize();

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let pending = false;
      let sending = false;

      const pushSnapshot = async () => {
        if (closed) {
          return;
        }

        if (sending) {
          pending = true;
          return;
        }

        sending = true;

        try {
          const snapshot = await getDashboardSnapshot();
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(snapshot)}\n\n`),
          );
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Snapshot failed";
          controller.enqueue(
            encoder.encode(
              `event: error\ndata: ${JSON.stringify({ message })}\n\n`,
            ),
          );
        } finally {
          sending = false;
          if (pending) {
            pending = false;
            void pushSnapshot();
          }
        }
      };

      void pushSnapshot();

      const interval = setInterval(() => {
        void pushSnapshot();
      }, STREAM_INTERVAL_MS);

      const heartbeat = setInterval(() => {
        if (!closed) {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        }
      }, HEARTBEAT_INTERVAL_MS);

      const close = () => {
        if (closed) {
          return;
        }

        closed = true;
        clearInterval(interval);
        clearInterval(heartbeat);
        controller.close();
      };

      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
    },
  });
}
