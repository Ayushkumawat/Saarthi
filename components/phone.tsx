"use client";

import { useEffect, useRef, useState } from "react";
import { SAATHI_NUMBER, USERS, inr, type UserId } from "@/lib/data";
import { hear, keypad, startCall, type Receipt, type Session, type Turn } from "@/lib/engine";

type Phase = "idle" | "speaking" | "listening" | "pin" | "ended";
type Caller = UserId | "unknown";
type Line = { who: "saathi" | "you"; text: string };
type Purse = Record<UserId, { balance: number; spentToday: number }>;

const STORE = "saathi-v1";
const SAMPLES = ["bijli ka bill bharna hai", "mera recharge kar do 299 ka", "Ramesh ko 500 bhejo", "balance batao"];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function seed(): Purse {
  return {
    sunita: { balance: USERS.sunita.balance, spentToday: 0 },
    ganesh: { balance: USERS.ganesh.balance, spentToday: 0 },
  };
}

function readStore(): { purse: Purse; receipts: Receipt[] } {
  const purse = seed();
  try {
    const data = JSON.parse(localStorage.getItem(STORE) || "null") as {
      users?: Record<string, { balance: number; spentToday: number; day: string }>;
      receipts?: Receipt[];
    } | null;
    if (!data?.users) return { purse, receipts: [] };
    const day = today();
    (["sunita", "ganesh"] as UserId[]).forEach((id) => {
      const row = data.users?.[id];
      if (!row || !Number.isFinite(row.balance)) return;
      purse[id] = { balance: row.balance, spentToday: row.day === day ? row.spentToday || 0 : 0 };
    });
    return { purse, receipts: Array.isArray(data.receipts) ? data.receipts.slice(0, 8) : [] };
  } catch {
    return { purse, receipts: [] };
  }
}

function writeStore(purse: Purse, receipts: Receipt[]) {
  const day = today();
  const users: Record<string, { balance: number; spentToday: number; day: string }> = {};
  (["sunita", "ganesh"] as UserId[]).forEach((id) => {
    users[id] = { ...purse[id], day };
  });
  localStorage.setItem(STORE, JSON.stringify({ users, receipts: receipts.slice(0, 8) }));
}

type Rec = {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function recognition(): Rec | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitSpeechRecognition?: new () => Rec; SpeechRecognition?: new () => Rec };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export default function Phone() {
  const [caller, setCaller] = useState<Caller>("sunita");
  const [phase, setPhase] = useState<Phase>("idle");
  const [caption, setCaption] = useState("Call Saathi. Say the bill in your own words.");
  const [lines, setLines] = useState<Line[]>([]);
  const [interim, setInterim] = useState("");
  const [draft, setDraft] = useState("");
  const [pin, setPin] = useState("");
  const [purse, setPurse] = useState<Purse>(seed);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [micNote, setMicNote] = useState("");
  const [listening, setListening] = useState(false);
  const sessionRef = useRef<Session | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const purseRef = useRef(purse);
  const receiptsRef = useRef(receipts);
  const listRef = useRef<HTMLUListElement>(null);
  const recRef = useRef<Rec | null>(null);
  const timerRef = useRef<number | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    const saved = readStore();
    setPurse(saved.purse);
    setReceipts(saved.receipts);
    purseRef.current = saved.purse;
    receiptsRef.current = saved.receipts;
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight);
  }, [lines, interim]);

  function setPhaseBoth(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function stopListen() {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setListening(false);
    const rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try { rec.stop(); } catch { /* already stopped */ }
  }

  function speak(text: string, then: () => void) {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      window.setTimeout(then, 400);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const lang = sessionRef.current?.lang;
    utterance.lang = lang === "mr" ? "mr-IN" : lang === "ta" ? "ta-IN" : lang === "en" ? "en-IN" : "hi-IN";
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2))) || null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(backup);
      then();
    };
    const backup = window.setTimeout(finish, Math.min(9000, 900 + text.length * 40));
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  }

  function apply(turn: Turn) {
    sessionRef.current = turn.session;
    setCaption(turn.say);
    setLines((prev) => [...prev, { who: "saathi", text: turn.say }]);
    if (turn.receipt && turn.session.userId) {
      const id = turn.session.userId;
      const nextPurse = {
        ...purseRef.current,
        [id]: { balance: turn.session.balance, spentToday: turn.session.spentToday },
      };
      const nextReceipts = [turn.receipt, ...receiptsRef.current].slice(0, 8);
      purseRef.current = nextPurse;
      receiptsRef.current = nextReceipts;
      setPurse(nextPurse);
      setReceipts(nextReceipts);
      writeStore(nextPurse, nextReceipts);
    }
    if (turn.end) {
      setPhaseBoth("ended");
      stopListen();
      speak(turn.say, () => undefined);
      return;
    }
    if (turn.listen === "pin") {
      setPin("");
      setPhaseBoth("pin");
      stopListen();
      speak(turn.say, () => undefined);
      return;
    }
    setPhaseBoth("speaking");
    speak(turn.say, beginListen);
  }

  function beginListen() {
    if (phaseRef.current === "idle" || phaseRef.current === "ended" || phaseRef.current === "pin") return;
    if (!sessionRef.current || sessionRef.current.ended || sessionRef.current.step === "pin") return;
    stopListen();
    handledRef.current = false;
    setInterim("");
    setPhaseBoth("listening");
    const rec = recognition();
    if (!rec) {
      setMicNote("This browser has no speech recognition. Type what you would say.");
      return;
    }
    const lang = sessionRef.current.lang;
    rec.lang = lang === "mr" ? "mr-IN" : lang === "ta" ? "ta-IN" : lang === "en" ? "en-IN" : "hi-IN";
    rec.interimResults = true;
    rec.onresult = (ev) => {
      const result = ev.results[0];
      const text = result?.[0]?.transcript || "";
      if (!result?.isFinal) {
        setInterim(text);
        return;
      }
      if (handledRef.current) return;
      handledRef.current = true;
      stopListen();
      take(text);
    };
    rec.onerror = (ev) => {
      if (handledRef.current) return;
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        handledRef.current = true;
        stopListen();
        setMicNote("Mic is off. Type what you would say.");
        return;
      }
      if (ev.error === "no-speech") {
        handledRef.current = true;
        stopListen();
        const session = sessionRef.current;
        if (session) apply(hear(session, ""));
      }
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
      setMicNote("");
      timerRef.current = window.setTimeout(() => {
        if (handledRef.current) return;
        handledRef.current = true;
        stopListen();
        const session = sessionRef.current;
        if (session && phaseRef.current === "listening") apply(hear(session, ""));
      }, 5000);
    } catch {
      setMicNote("Mic is off. Type what you would say.");
    }
  }

  function take(text: string) {
    const session = sessionRef.current;
    if (!session || session.ended) return;
    const clean = text.trim();
    if (clean) setLines((prev) => [...prev, { who: "you", text: clean }]);
    setInterim("");
    setDraft("");
    apply(hear(session, clean));
  }

  function call(kind: "in" | "reminder") {
    if (kind === "reminder" && caller === "unknown") return;
    stopListen();
    window.speechSynthesis?.cancel();
    const stored = caller === "unknown" ? undefined : purseRef.current[caller];
    const turn = startCall({
      userId: caller,
      kind,
      balance: stored?.balance,
      spentToday: stored?.spentToday,
    });
    setLines([]);
    setPin("");
    setInterim("");
    apply(turn);
  }

  function hangup() {
    sessionRef.current = null;
    setPhaseBoth("idle");
    stopListen();
    window.speechSynthesis?.cancel();
    setListening(false);
    setPin("");
    setInterim("");
    setCaption("Call ended.");
  }

  function press(digit: string) {
    const session = sessionRef.current;
    if (!session || phaseRef.current === "idle" || phaseRef.current === "ended") return;
    if (phaseRef.current !== "pin") {
      stopListen();
      window.speechSynthesis?.cancel();
      setLines((prev) => [...prev, { who: "you", text: `Key ${digit}` }]);
      apply(keypad(session, digit));
      return;
    }
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    if (next.length === 4) {
      setLines((prev) => [...prev, { who: "you", text: "PIN ••••" }]);
      setPin("");
      apply(keypad(session, next));
    }
  }

  function resetDemo() {
    hangup();
    const purse = seed();
    purseRef.current = purse;
    receiptsRef.current = [];
    setPurse(purse);
    setReceipts([]);
    localStorage.removeItem(STORE);
    setCaption("Wallets are back to ₹2,000.");
  }

  const inCall = phase !== "idle" && phase !== "ended";
  const status = phase === "listening" ? "Listening" : phase === "pin" ? "Enter PIN" : phase === "speaking" ? "Saathi is speaking" : phase === "ended" ? "Call ended" : "Ready";

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <p className="kicker">Voice bill payments</p>
          <h1>Saathi</h1>
          <p className="lede">Call one number. Hear the amount. Enter a PIN on the keypad. The money comes out of a small wallet.</p>
        </div>
        <p className="number">
          <span>Saathi number</span>
          <b>{SAATHI_NUMBER}</b>
        </p>
      </header>

      <div className="stage">
        <section className="phone" aria-label="Saathi phone">
          <div className={phase === "pin" ? "screen pin" : "screen"}>
            <div className="status">
              <span>{caller === "unknown" ? "Unknown number" : USERS[caller].name}</span>
              <span className="pill">{status}</span>
            </div>
            <p className="caption">{caption}</p>
            <ul className="transcript" ref={listRef} aria-live="polite">
              {lines.slice(-6).map((line, i) => (
                <li key={`${line.who}-${i}`} className={line.who}><b>{line.who === "saathi" ? "Saathi" : "You"}</b> {line.text}</li>
              ))}
            </ul>
            <p className="interim">{interim || micNote}</p>
            <div className="mic-row">
              <button className={listening ? "mic on" : "mic"} type="button" onClick={beginListen} disabled={!inCall || phase === "pin"} aria-label={listening ? "Listening" : "Speak"}>
                Mic
              </button>
              <form className="say" onSubmit={(ev) => { ev.preventDefault(); if (draft.trim() && sessionRef.current) { stopListen(); window.speechSynthesis?.cancel(); take(draft); } }}>
                <input
                  value={draft}
                  onChange={(ev) => setDraft(ev.target.value)}
                  onFocus={stopListen}
                  disabled={!inCall || phase === "pin"}
                  placeholder={phase === "pin" ? "PIN is the keypad" : "bijli ka bill bharna hai"}
                  aria-label="What you would say"
                />
                <button type="submit" disabled={!inCall || phase === "pin" || !draft.trim()}>Send</button>
              </form>
            </div>
            <p className="dots" aria-label="PIN entry">{phase === "pin" ? `${"●".repeat(pin.length)}${"○".repeat(4 - pin.length)}` : ""}</p>
            <div className="keys">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0"].map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={!inCall || (key === "⌫" && phase !== "pin")}
                  onClick={() => {
                    if (key === "⌫") setPin((value) => value.slice(0, -1));
                    else press(key);
                  }}
                >
                  {key}
                </button>
              ))}
              <span aria-hidden="true" />
            </div>
            <p className="hint">{phase === "pin" ? "The PIN stays on the keypad. Saathi never hears it." : "1 bijli · 2 gas · 3 paani · 4 recharge · 5 paise"}</p>
            <div className="row">
              {inCall ? (
                <button className="call hang" type="button" onClick={hangup}>Hang up</button>
              ) : (
                <button className="call" type="button" onClick={() => call("in")}>Call Saathi</button>
              )}
            </div>
          </div>
        </section>

        <aside className="side">
          <section className="card">
            <label htmlFor="caller">Call from</label>
            <select id="caller" value={caller} disabled={inCall} onChange={(ev) => setCaller(ev.target.value as Caller)}>
              <option value="sunita">Sunita · Hindi · {USERS.sunita.phone} · PIN {USERS.sunita.pin}</option>
              <option value="ganesh">Ganesh · Marathi · {USERS.ganesh.phone} · PIN {USERS.ganesh.pin}</option>
              <option value="unknown">Unknown number</option>
            </select>
            <div className="balances">
              <div><span>Sunita</span><b>{inr(purse.sunita.balance)}</b></div>
              <div><span>Ganesh</span><b>{inr(purse.ganesh.balance)}</b></div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="ghost" type="button" disabled={inCall || caller === "unknown"} onClick={() => call("reminder")}>Reminder call</button>
              <button className="ghost" type="button" onClick={resetDemo}>Reset wallets</button>
            </div>
          </section>

          <section className="card">
            <h2>Try saying</h2>
            <div className="chips">
              {SAMPLES.map((sample) => (
                <button key={sample} className="chip" type="button" disabled={!inCall || phase === "pin"} onClick={() => { stopListen(); window.speechSynthesis?.cancel(); take(sample); }}>
                  {sample}
                </button>
              ))}
            </div>
          </section>

          {receipts.map((receipt) => (
            <article className="sms" key={receipt.id}>
              <p className="sms-kicker">SMS · Saathi</p>
              <p className="sms-title">{receipt.title}</p>
              <p className="sms-amount">{inr(receipt.amount)}</p>
              <p className="sms-meta">{receipt.detail} · balance {inr(receipt.balance)}</p>
            </article>
          ))}

          <p className="note">
            No API key is needed for this screen. A real phone uses the same replies: point the Plivo answer URL at <b>/api/plivo/answer</b> and the hangup URL at <b>/api/plivo/hangup</b>.
            Sunita’s handset is {USERS.sunita.phone}. Ganesh’s is {USERS.ganesh.phone}. Set SUNITA_PHONE or GANESH_PHONE to recognise another handset.
          </p>
        </aside>
      </div>
    </main>
  );
}
