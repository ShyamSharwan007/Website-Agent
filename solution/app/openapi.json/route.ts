import { openApiSpec } from "@/lib/openapi";

export function GET(req: Request) {
  return Response.json(openApiSpec(new URL(req.url).origin));
}
