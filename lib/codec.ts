import type { Session } from "./engine";

export function pack(session: Session): string {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

export function unpack(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Session;
    if (!data || typeof data !== "object" || !data.step) return null;
    return data;
  } catch {
    return null;
  }
}
