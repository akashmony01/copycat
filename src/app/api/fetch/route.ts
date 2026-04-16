export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { assemblePage } from "@/lib/engine/project-assembler";

export async function POST(request: Request) {
  const { projectId, url } = await request.json();

  if (!projectId || !url) {
    return new Response(
      JSON.stringify({ error: "projectId and url are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: object) => {
        const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      try {
        const result = await assemblePage(projectId, url, (step, message, progress) => {
          send("status", { step, message, progress });
        });

        send("complete", {
          pageId: result.pageId,
          sectionCount: result.sections.length,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        send("error", { message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
