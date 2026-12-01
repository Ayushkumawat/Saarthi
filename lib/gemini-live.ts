import { GoogleGenAI, type Session } from "@google/genai";
import type { WebSocket } from "ws";
import { liveConfig, saathiPrompt, type Caller } from "./prompt";

const SEND_RATE = 16000;
const RECV_RATE = 24000;
const FRAME_BYTES = 20 * 16 * 2;

const CONNECTED = "[CALL_CONNECTED]";

export { geminiConfigured } from "./prompt";

type PlivoEvent = {
  event?: string;
  start?: { streamId?: string; stream_id?: string };
  media?: { payload?: string };
  dtmf?: { digit?: string };
};

type AudioPart = { inlineData?: { data?: string; mimeType?: string } };

export function attachGeminiCall(socket: WebSocket, caller: Caller | null): void {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
  let streamId = "";
  let inbox = Buffer.alloc(0);
  let session: Session | null = null;
  let closed = false;

  const send = (payload: Record<string, unknown>) => {
    if (socket.readyState !== 1) return;
    socket.send(JSON.stringify(payload));
  };

  const pump = setInterval(() => {
    if (!session || inbox.length < FRAME_BYTES) return;
    if (inbox.length > FRAME_BYTES * 25) inbox = Buffer.from(inbox.subarray(inbox.length - FRAME_BYTES * 5));
    const frame = Buffer.from(inbox.subarray(0, FRAME_BYTES));
    inbox = Buffer.from(inbox.subarray(FRAME_BYTES));
    try {
      session.sendRealtimeInput({
        audio: { data: frame.toString("base64"), mimeType: `audio/pcm;rate=${SEND_RATE}` },
      });
    } catch {
      /* the live socket may already be closing */
    }
  }, 10);

  const finish = () => {
    if (closed) return;
    closed = true;
    clearInterval(pump);
    try { session?.close(); } catch { /* already closed */ }
    session = null;
  };

  socket.on("close", finish);
  socket.on("error", finish);
  socket.on("message", (data) => {
    let event: PlivoEvent;
    try {
      const raw = typeof data === "string" ? data : Buffer.from(data as Buffer).toString("utf8");
      event = JSON.parse(raw) as PlivoEvent;
    } catch {
      return;
    }
    if (event.event === "start") {
      streamId = event.start?.streamId || event.start?.stream_id || "";
    } else if (event.event === "media" && event.media?.payload) {
      inbox = Buffer.concat([inbox, Buffer.from(event.media.payload, "base64")]);
    } else if (event.event === "dtmf") {
      const digit = event.dtmf?.digit || "?";
      try { session?.sendRealtimeInput({ text: `[KEYPAD] The caller pressed ${digit}.` }); } catch { /* session not ready */ }
    } else if (event.event === "stop") {
      finish();
      socket.close();
    }
  });

  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });
  void ai.live.connect({
    model: "gemini-3.8-live",
    config: liveConfig(saathiPrompt(caller)),
    callbacks: {
      onmessage: (message) => {
        const content = message.serverContent;
        if (!content) return;
        if (content.interrupted) {
          send({ event: "clearAudio", stream_id: streamId });
          return;
        }
        const parts = (content.modelTurn?.parts ?? []) as AudioPart[];
        for (const part of parts) {
          const inline = part.inlineData;
          if (!inline?.data || !(inline.mimeType || "").startsWith("audio/pcm")) continue;
          send({
            event: "playAudio",
            media: {
              contentType: "audio/x-l16",
              sampleRate: RECV_RATE,
              payload: inline.data,
            },
          });
        }
      },
      onerror: (error) => {
        console.error("[plivo/stream] gemini error", error instanceof Error ? error.message : "live error");
        finish();
      },
      onclose: finish,
    },
  }).then((live) => {
    session = live;
    if (closed) {
      try { live.close(); } catch { /* already finished */ }
      return;
    }
    try { live.sendRealtimeInput({ text: CONNECTED }); } catch { /* onopen may already have sent it */ }
  }).catch((error: unknown) => {
    console.error("[plivo/stream] gemini connect failed", error instanceof Error ? error.message : "connect failed");
    finish();
  });
}
