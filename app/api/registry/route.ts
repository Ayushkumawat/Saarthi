import { rememberCaller } from "@/lib/registry";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { people?: { name?: string; phone?: string; balance?: number }[] } | null;
  for (const person of body?.people || []) {
    rememberCaller({
      name: String(person?.name || ""),
      phone: String(person?.phone || ""),
      balance: Number(person?.balance ?? 2000),
    });
  }
  return Response.json({ ok: true });
}
