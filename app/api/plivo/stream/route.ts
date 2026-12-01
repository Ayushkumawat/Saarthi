import { upgradeWebSocket } from "@vercel/functions";
import { attachGeminiCall } from "@/lib/gemini-live";
import { geminiConfigured } from "@/lib/prompt";
import { resolveCaller } from "@/lib/registry";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const runtime = "nodejs";

export function GET(req: Request) {
  if (!geminiConfigured()) {
    return new Response("GEMINI_API_KEY is not set", { status: 503 });
  }
  const url = new URL(req.url);
  const caller = resolveCaller(url.searchParams.get("phone") || "", {
    name: url.searchParams.get("name"),
    phone: url.searchParams.get("phone"),
    balance: url.searchParams.get("balance"),
  });
  return upgradeWebSocket((socket) => {
    attachGeminiCall(socket, caller);
  });
}
