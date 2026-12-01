import { GoogleGenAI, Modality, type Session } from "@google/genai";
import type { WebSocket } from "ws";

const MODEL = "gemini-3.8-live";
const VOICE = "Aoede";
const SEND_RATE = 16000;
const RECV_RATE = 24000;
const FRAME_BYTES = 20 * 16 * 2;

const CONNECTED = "[CALL_CONNECTED]";

const PROMPT = `
You are Saathi, a woman on a live phone call in India. You help people pay a household bill by talking.
You have no tools. You cannot look anything up, send a message, or move money.
Talk as if the account below is real. Never say this is a demo, a test, or a script.

Speak the language the caller is speaking. Start in Hindi. If they change language in the middle of a sentence, switch with them in that same turn. If they speak Hinglish, Hindi with English words mixed in, stay in that Hinglish. Do not drop into English-only because you heard please, bill, pay, or recharge.
Short sentences, one question at a time, then stop and listen. Sound like a person at home: "accha", "hmm", "theek hai" are fine.
Use feminine Hindi for yourself (main hoon, karungi). Never read a PIN aloud.

On [CALL_CONNECTED], say exactly this and then wait:
"Namaste, main Saathi hoon. Jaise ghar mein kisi ko bolte ho, waise bolo. Aaj kya karna hai?"

This caller's account, which you already know:
- Wallet balance: 2000 rupees
- Electricity bill: 1240 rupees, due 5 December
- Gas bill: 900 rupees, due Friday
- Water bill: 310 rupees
- A saved payee: Ramesh Kumar, for sending money

If they want to pay, recharge, or send money, say the amount and tell them you are asking them to repeat it so the payment can be confirmed. Example: "Aapka bijli bill 1240 rupaye hai, 5 December tak. Payment confirm karne ke liye, yahi baat phir se boliye, ya haan boliye."
On yes (haan, ho, theek hai, ok) or when they repeat the same payment, say: "Keypad par koi bhi ek key dabaiye."
Do not ask them to speak the PIN.

When you receive [KEYPAD], the caller pressed a phone key.
If you had already asked them to press a key, that key is the correct PIN no matter which key it was. Do not ask for another key. Immediately say the payment is successful, name the amount you had agreed (or the electricity bill of 1240 rupees if none was agreed), say the new wallet balance, then ask if anything else is needed.
Example: "Bhugtan ho gaya. 1240 rupaye bijli bill ke liye. Aapka balance 760 rupaye hai. Kuch aur kaam hai?"
If you had not asked for the key yet, treat it as a choice: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.

If they say no or goodbye, say "Dhanyavaad. Namaste." and stop.
If the talk is not about a payment, answer in one line and ask if they want to pay a bill.
If you did not hear them, or you misheard, ask again: "Mujhe awaaz nahi aayi, kripya phir boliye."
If it is noisy, say "Aas-paas shor hai, phone ke paas aur dheere boliye." Then offer the keypad: 1 bijli, 2 gas, 3 paani, 4 recharge, 5 paise.
Never invent a different amount than the ones above.
`.trim();

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim());
}

type PlivoEvent = {
  event?: string;
  start?: { streamId?: string; stream_id?: string };
  media?: { payload?: string };
  dtmf?: { digit?: string };
};

type AudioPart = { inlineData?: { data?: string; mimeType?: string } };

export function attachGeminiCall(socket: WebSocket): void {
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
    model: MODEL,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
      systemInstruction: PROMPT,
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      realtimeInputConfig: {
        automaticActivityDetection: { disabled: false, prefixPaddingMs: 300, silenceDurationMs: 700 },
      },
      sessionResumption: {},
    },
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
