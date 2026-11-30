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

export function plivoOrigin(req: Request): string {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000").split(",")[0].trim();
  const proto = (req.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  return `${proto}://${host}`;
}
