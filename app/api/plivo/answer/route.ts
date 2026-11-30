import { userIdFromPhone } from "@/lib/data";
import { startCall } from "@/lib/engine";
import { plivoOrigin, renderPlivo } from "@/lib/plivo-xml";

export const dynamic = "force-dynamic";

async function readFrom(req: Request): Promise<string> {
  const url = new URL(req.url);
  const fromQuery = url.searchParams.get("From") || url.searchParams.get("from") || "";
  if (fromQuery) return fromQuery;
  const form = await req.formData().catch(() => null);
  return String(form?.get("From") || form?.get("from") || "");
}

async function answer(req: Request): Promise<Response> {
  const from = await readFrom(req);
  const userId = userIdFromPhone(from, {
    sunita: process.env.SUNITA_PHONE,
    ganesh: process.env.GANESH_PHONE,
  });
  const turn = startCall({ userId, kind: "in" });
  const xml = renderPlivo(turn, plivoOrigin(req));
  return new Response(xml, { headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

export const GET = answer;
export const POST = answer;
