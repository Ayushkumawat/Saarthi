import { upgradeWebSocket } from "@vercel/functions";
import { attachGeminiCall, geminiConfigured } from "@/lib/gemini-live";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const runtime = "nodejs";

export function GET() {
  if (!geminiConfigured()) {
    return new Response("GEMINI_API_KEY is not set", { status: 503 });
  }
  return upgradeWebSocket((socket) => {
    attachGeminiCall(socket);
  });
}
