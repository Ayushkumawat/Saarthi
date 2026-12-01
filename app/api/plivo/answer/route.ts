import { customerPhone, userIdFromPhone } from "@/lib/data";
import { geminiConfigured } from "@/lib/prompt";
import { startCall } from "@/lib/engine";
import { resolveCaller } from "@/lib/registry";
import { plivoOrigin, renderGeminiStream, renderPlivo, renderUnregistered } from "@/lib/plivo-xml";

export const dynamic = "force-dynamic";

async function readParty(req: Request): Promise<string> {
  const url = new URL(req.url);
  const form = req.method === "GET" ? null : await req.formData().catch(() => null);
  const pick = (name: string) =>
    url.searchParams.get(name) || url.searchParams.get(name.toLowerCase()) || String(form?.get(name) || form?.get(name.toLowerCase()) || "");
  return customerPhone({ from: pick("From"), to: pick("To"), direction: pick("Direction") });
}

async function answer(req: Request): Promise<Response> {
  const from = await readParty(req);
  const userId = userIdFromPhone(from, {
    sunita: process.env.SUNITA_PHONE,
    ganesh: process.env.GANESH_PHONE,
  });
  const origin = plivoOrigin(req);
  if (geminiConfigured()) {
    const url = new URL(req.url);
    const caller = resolveCaller(from, {
      name: url.searchParams.get("name"),
      phone: url.searchParams.get("phone"),
      balance: url.searchParams.get("balance"),
    });
    const xml = caller ? renderGeminiStream(origin, caller) : renderUnregistered();
    return new Response(xml, { headers: { "Content-Type": "text/xml; charset=utf-8" } });
  }
  const turn = startCall({ userId, kind: "in" });
  const xml = renderPlivo(turn, origin);
  return new Response(xml, { headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

export const GET = answer;
export const POST = answer;
