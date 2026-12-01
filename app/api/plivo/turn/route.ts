import { customerPhone, userIdFromPhone } from "@/lib/data";
import { unpack } from "@/lib/codec";
import { hear, keypad, startCall } from "@/lib/engine";
import { plivoOrigin, renderPlivo } from "@/lib/plivo-xml";

export const dynamic = "force-dynamic";

async function turn(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const from = customerPhone({
    from: String(form?.get("From") || form?.get("from") || ""),
    to: String(form?.get("To") || form?.get("to") || ""),
    direction: String(form?.get("Direction") || form?.get("direction") || ""),
  });
  const saved = unpack(url.searchParams.get("s"));
  if (!saved) {
    const opened = startCall({
      userId: userIdFromPhone(from, { sunita: process.env.SUNITA_PHONE, ganesh: process.env.GANESH_PHONE }),
      kind: "in",
    });
    return xml(renderPlivo(opened, plivoOrigin(req)));
  }
  const digits = String(form?.get("Digits") || form?.get("digits") || "");
  const speech = String(form?.get("Speech") || form?.get("speech") || "");
  const missed = url.searchParams.get("miss") === "1";
  const next = digits ? keypad(saved, digits) : hear(saved, missed ? "" : speech);
  return xml(renderPlivo(next, plivoOrigin(req)));
}

function xml(body: string): Response {
  return new Response(body, { headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

export const GET = turn;
export const POST = turn;
