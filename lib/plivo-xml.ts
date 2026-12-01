import { pack } from "./codec";
import type { Turn } from "./engine";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function actionUrl(origin: string, turn: Turn, miss = false): string {
  const url = new URL("/api/plivo/turn", origin);
  url.searchParams.set("s", pack(turn.session));
  if (miss) url.searchParams.set("miss", "1");
  return url.toString();
}

function speakLang(turn: Turn): string {
  if (turn.session.lang === "en") return "en-IN";
  return "hi-IN";
}

export function renderPlivo(turn: Turn, origin: string): string {
  const said = `<Speak language="${speakLang(turn)}">${esc(turn.say)}</Speak>`;
  if (turn.end) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response>${said}<Hangup/></Response>`;
  }
  const next = esc(actionUrl(origin, turn));
  const missed = esc(actionUrl(origin, turn, true));
  if (turn.listen === "pin") {
    return `<?xml version="1.0" encoding="UTF-8"?><Response><GetInput action="${next}" method="POST" inputType="dtmf" numDigits="4" executionTimeout="25" redirect="true">${said}</GetInput><Redirect method="POST">${missed}</Redirect></Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><GetInput action="${next}" method="POST" inputType="speech" language="${speakLang(turn)}" speechTimeout="5" executionTimeout="12" redirect="true">${said}</GetInput><Redirect method="POST">${missed}</Redirect></Response>`;
}

export function renderGeminiStream(origin: string, caller: { name: string; phone: string; balance: number }): string {
  const ws = origin.replace(/^https:/, "wss:").replace(/^http:/, "ws:");
  const url = new URL(`${ws}/api/plivo/stream`);
  url.searchParams.set("phone", caller.phone);
  url.searchParams.set("name", caller.name);
  url.searchParams.set("balance", String(caller.balance));
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Stream bidirectional="true" keepCallAlive="true" streamTimeout="300" contentType="audio/x-l16;rate=16000" audioTrack="inbound">${esc(url.toString())}</Stream></Response>`;
}

export function renderUnregistered(): string {
  const say = esc("Yeh number register nahi hai. Website par apna naam, mobile number aur PIN save kijiye, phir call kijiye.");
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Speak language="hi-IN">${say}</Speak><Hangup/></Response>`;
}

export function plivoOrigin(req: Request): string {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000").split(",")[0].trim();
  const proto = (req.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  return `${proto}://${host}`;
}
