import { agentGuide } from "@/lib/agent-docs";

export function GET(req: Request) {
  return new Response(agentGuide(new URL(req.url).origin), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
