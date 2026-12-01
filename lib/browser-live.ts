import { GoogleGenAI, type Session } from "@google/genai";

type Caption = { who: "you" | "saathi"; text: string };

export type BrowserLiveHandlers = {
  onLive: () => void;
  onCaption: (line: Caption) => void;
  onError: (message: string) => void;
};

const OUTPUT_RATE = 24000;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toPcm16(input: Float32Array, fromRate: number): Uint8Array {
  const ratio = fromRate / 16000;
  const length = Math.max(1, Math.floor(input.length / ratio));
  const pcm = new Int16Array(length);
  for (let i = 0; i < length; i += 1) {
    const sample = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)] || 0));
    pcm[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return new Uint8Array(pcm.buffer);
}

export class BrowserLive {
  private session: Session | null = null;
  private stream: MediaStream | null = null;
  private input: AudioContext | null = null;
  private output: AudioContext | null = null;
  private playhead = 0;
  private stopped = false;
  private sources = new Set<AudioBufferSourceNode>();

  async start(caller: { name: string; phone: string; balance: number }, handlers: BrowserLiveHandlers) {
    const response = await fetch("/api/live/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(caller),
    });
    const payload = (await response.json().catch(() => null)) as { token?: string; model?: string; apiVersion?: string; error?: string } | null;
    if (!response.ok || !payload?.token || !payload.model || !payload.apiVersion) {
      throw new Error(payload?.error || "Gemini is not available");
    }
    await this.openMic();
    await this.openSpeaker();
    const ai = new GoogleGenAI({ apiKey: payload.token, httpOptions: { apiVersion: payload.apiVersion } });
    this.session = await ai.live.connect({
      model: payload.model,
      callbacks: {
        onmessage: (message) => {
          const content = message.serverContent;
          if (!content) return;
          if (content.interrupted) this.interrupt();
          if (content.inputTranscription?.text) handlers.onCaption({ who: "you", text: content.inputTranscription.text });
          if (content.outputTranscription?.text) handlers.onCaption({ who: "saathi", text: content.outputTranscription.text });
          for (const part of content.modelTurn?.parts ?? []) {
            const inline = part.inlineData;
            if (inline?.data && inline.mimeType?.startsWith("audio/pcm")) this.play(fromBase64(inline.data));
          }
        },
        onerror: () => handlers.onError("The voice connection stopped."),
        onclose: () => undefined,
      },
    });
    if (this.stopped) {
      try { this.session.close(); } catch { /* already closed */ }
      this.session = null;
      return;
    }
    this.session.sendRealtimeInput({ text: "[CALL_CONNECTED]" });
    handlers.onLive();
  }

  sendKey(digit: string) {
    try { this.session?.sendRealtimeInput({ text: `[KEYPAD] The caller pressed ${digit}.` }); } catch { /* the call already ended */ }
  }

  async stop() {
    this.stopped = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    try { this.session?.close(); } catch { /* already closed */ }
    this.session = null;
    await this.input?.close().catch(() => undefined);
    await this.output?.close().catch(() => undefined);
    this.input = null;
    this.output = null;
  }

  private async openMic() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    this.input = new AudioContext();
    const source = this.input.createMediaStreamSource(this.stream);
    const processor = this.input.createScriptProcessor(2048, 1, 1);
    const mute = this.input.createGain();
    mute.gain.value = 0;
    processor.onaudioprocess = (event) => {
      if (!this.session || this.stopped) return;
      const pcm = toPcm16(event.inputBuffer.getChannelData(0), this.input?.sampleRate || 48000);
      try {
        this.session.sendRealtimeInput({ audio: { data: toBase64(pcm), mimeType: "audio/pcm;rate=16000" } });
      } catch { /* socket closing */ }
    };
    source.connect(processor);
    processor.connect(mute);
    mute.connect(this.input.destination);
    if (this.input.state === "suspended") await this.input.resume();
  }

  private async openSpeaker() {
    try {
      this.output = new AudioContext({ sampleRate: OUTPUT_RATE });
    } catch {
      this.output = new AudioContext();
    }
    if (this.output.state === "suspended") await this.output.resume();
    this.playhead = this.output.currentTime + 0.08;
  }

  private play(pcm: Uint8Array) {
    const context = this.output;
    if (!context || pcm.length < 2) return;
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    const samples = pcm.length >> 1;
    const buffer = context.createBuffer(1, samples, OUTPUT_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples; i += 1) channel[i] = view.getInt16(i * 2, true) / 0x8000;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => this.sources.delete(source);
    this.sources.add(source);
    const startAt = Math.max(this.playhead, context.currentTime + 0.02);
    source.start(startAt);
    this.playhead = startAt + buffer.duration;
  }

  private interrupt() {
    for (const source of this.sources) {
      try { source.stop(); } catch { /* already finished */ }
    }
    this.sources.clear();
    this.playhead = (this.output?.currentTime || 0) + 0.08;
  }
}
