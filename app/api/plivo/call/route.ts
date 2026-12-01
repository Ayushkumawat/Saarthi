import { phoneTail } from "@/lib/data";
import { plivoOrigin } from "@/lib/plivo-xml";

export const dynamic = "force-dynamic";

function e164(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length === 10) return `+91${clean}`;
  return clean.startsWith("+") ? clean : `+${clean}`;
}

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { to?: string } | null;
  const tail = phoneTail(String(body?.to || ""));
  if (tail.length !== 10) {
    return Response.json({ ok: false, error: "Enter a 10-digit mobile number." }, { status: 400 });
  }

  const id = process.env.PLIVO_AUTH_ID?.trim();
  const token = process.env.PLIVO_AUTH_TOKEN?.trim();
  const from = process.env.PLIVO_FROM_NUMBER?.trim();
  if (!id || !token || !from) {
    return Response.json({ ok: false, error: "key not set" });
  }

  const origin = plivoOrigin(req);
  let placed = false;
  try {
    const res = await fetch(`https://api.plivo.com/v1/Account/${encodeURIComponent(id)}/Call/`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${token}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: e164(from),
        to: e164(tail),
        answer_url: `${origin}/api/plivo/answer`,
        answer_method: "POST",
        hangup_url: `${origin}/api/plivo/hangup`,
        hangup_method: "POST",
      }),
      signal: AbortSignal.timeout(12000),
    });
    placed = res.ok;
  } catch {
    placed = false;
  }

  if (!placed) {
    return Response.json({ ok: false, error: "Saathi could not place the call." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
