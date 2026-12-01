import { GoogleGenAI } from "@google/genai";
import { LIVE_API_VERSION, LIVE_MODEL, geminiConfigured, liveConfig, saathiPrompt } from "@/lib/prompt";
import { findCaller, rememberCaller } from "@/lib/registry";
import { phoneTail } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  if (!geminiConfigured()) {
    return Response.json({ error: "GEMINI_API_KEY is not set" }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { name?: string; phone?: string; balance?: number } | null;
  const phone = phoneTail(String(body?.phone || ""));
  const name = String(body?.name || "").trim();
  if (phone.length === 10 && name.length >= 2) {
    rememberCaller({ name, phone, balance: Number(body?.balance ?? 2000) });
  }
  const caller = phone.length === 10 ? findCaller(phone) : null;
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: LIVE_API_VERSION } });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
        liveConnectConstraints: { model: LIVE_MODEL, config: liveConfig(saathiPrompt(caller)) },
        httpOptions: { apiVersion: LIVE_API_VERSION },
      },
    });
    if (!token.name) return Response.json({ error: "Gemini did not return a session" }, { status: 502 });
    return Response.json(
      { token: token.name, model: LIVE_MODEL, apiVersion: LIVE_API_VERSION },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gemini could not start";
    console.error("[live/token]", message);
    return Response.json({ error: message }, { status: 502 });
  }
}
