"use client";

import { useEffect, useRef, useState } from "react";
import {
  SAATHI_NUMBER,
  accountUser,
  inr,
  phoneTail,
  rememberUser,
  type Registered,
} from "@/lib/data";
import { BrowserLive } from "@/lib/browser-live";
import { hear, keypad, startCall, type Receipt, type Session, type Turn } from "@/lib/engine";

type Phase = "idle" | "opening" | "speaking" | "listening" | "pin" | "ended";
type Line = { who: "saathi" | "you"; text: string };
type Note = { tone: "ok" | "bad"; text: string };
type Outgoing = { phone: string; phase: "placing" | "ringing" | "failed"; note: string };

const STORE = "saathi-v3";
const DEMO_WALLET = 2000;
const TOP_UPS = [500, 1000, 2000];
const WALLET_CAP = 50000;

function publishPeople(rows: { name: string; phone: string; balance: number }[]) {
  const people = rows
    .filter((item) => item.name.trim().length >= 2 && item.phone)
    .map((item) => ({ name: item.name, phone: item.phone, balance: item.balance }));
  if (!people.length) return;
  void fetch("/api/registry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ people }),
  }).catch(() => undefined);
}

const SPOKEN = [
  { name: "Hindi", native: "हिन्दी" },
  { name: "Marathi", native: "मराठी" },
  { name: "Tamil", native: "தமிழ்" },
  { name: "Telugu", native: "తెలుగు" },
  { name: "Bengali", native: "বাংলা" },
  { name: "Gujarati", native: "ગુજરાતી" },
  { name: "Kannada", native: "ಕನ್ನಡ" },
  { name: "Malayalam", native: "മലയാളം" },
  { name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { name: "Odia", native: "ଓଡ଼ିଆ" },
  { name: "Assamese", native: "অসমীয়া" },
  { name: "Urdu", native: "اردو" },
  { name: "English", native: "English" },
];

const KEYS = [
  { digit: "1", sub: "bijli" },
  { digit: "2", sub: "gas" },
  { digit: "3", sub: "paani" },
  { digit: "4", sub: "recharge" },
  { digit: "5", sub: "paise" },
  { digit: "6", sub: "" },
  { digit: "7", sub: "" },
  { digit: "8", sub: "" },
  { digit: "9", sub: "" },
  { digit: "⌫", sub: "clear" },
  { digit: "0", sub: "" },
  { digit: "", sub: "" },
];

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onstart: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function pretty(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const rest = digits.slice(2);
    return `+91 ${rest.slice(0, 5)} ${rest.slice(5)}`;
  }
  if (digits.length === 10) return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  return digits || value;
}

function prettyInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(-10);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function whenLabel(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function recognition(): Rec | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitSpeechRecognition?: new () => Rec; SpeechRecognition?: new () => Rec };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function voiceLang(lang: string | undefined): string {
  if (lang === "mr") return "mr-IN";
  if (lang === "ta") return "ta-IN";
  if (lang === "en") return "en-IN";
  return "hi-IN";
}

function cleanAccount(raw: Partial<Registered> | null, day: string): Registered | null {
  if (!raw) return null;
  const phone = phoneTail(String(raw.phone || ""));
  const pin = String(raw.pin || "").replace(/\D/g, "").slice(0, 4);
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (phone.length !== 10 || pin.length !== 4 || name.length < 2) return null;
  if (raw.id === "sunita" || raw.id === "ganesh") return null;
  const balance = Number(raw.balance);
  const spent = Number(raw.spentToday);
  const sameDay = raw.day === day;
  return {
    id: phone,
    phone,
    pin,
    name,
    balance: Number.isFinite(balance) ? balance : DEMO_WALLET,
    spentToday: sameDay && Number.isFinite(spent) ? spent : 0,
    day,
  };
}

function normalizeReceipt(raw: Partial<Receipt> | null): Receipt | null {
  if (!raw || typeof raw.amount !== "number" || !raw.id) return null;
  const purpose = raw.purpose || raw.title || "Payment";
  return {
    id: String(raw.id),
    title: purpose,
    detail: raw.detail || "",
    amount: raw.amount,
    balance: typeof raw.balance === "number" ? raw.balance : 0,
    purpose,
    phone: raw.phone || "",
    at: raw.at || "",
    kind: raw.kind === "topup" ? "topup" : "pay",
  };
}

function readPeople(raw: Partial<Registered>[] | undefined, day: string): Registered[] {
  const people: Registered[] = [];
  (raw || []).forEach((item) => {
    const clean = cleanAccount(item, day);
    if (!clean || people.some((row) => row.phone === clean.phone)) return;
    people.push(clean);
  });
  return people;
}

function readStore(): { people: Registered[]; receipts: Receipt[]; current: string | null } {
  const day = today();
  const empty = { people: [] as Registered[], receipts: [] as Receipt[], current: null as string | null };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null") as {
      people?: Partial<Registered>[];
      receipts?: Partial<Receipt>[];
      current?: string | null;
    } | null;
    const older = saved?.people ? null : JSON.parse(localStorage.getItem("saathi-v2") || "null") as {
      accounts?: Partial<Registered>[];
      receipts?: Partial<Receipt>[];
      active?: string;
    } | null;
    const people = readPeople(saved?.people || older?.accounts, day);
    const receipts = ((saved?.receipts || older?.receipts || []) as Partial<Receipt>[])
      .map((item) => normalizeReceipt(item))
      .filter((item): item is Receipt => Boolean(item))
      .slice(0, 40);
    const wanted = phoneTail(String(saved?.current || older?.active || ""));
    const current = people.some((item) => item.id === wanted) ? wanted : null;
    return { people, receipts, current };
  } catch {
    return empty;
  }
}

function Signal() {
  return (
    <svg width="17" height="12" viewBox="0 0 17 12" aria-hidden="true">
      <rect x="0" y="8" width="3" height="4" rx="0.6" fill="currentColor" />
      <rect x="4.5" y="5.5" width="3" height="6.5" rx="0.6" fill="currentColor" />
      <rect x="9" y="3" width="3" height="9" rx="0.6" fill="currentColor" />
      <rect x="13.5" y="0" width="3" height="12" rx="0.6" fill="currentColor" />
    </svg>
  );
}

function Wifi() {
  return (
    <svg width="15" height="12" viewBox="0 0 15 12" aria-hidden="true">
      <path fill="currentColor" d="M7.5 9.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6ZM3.4 7.4a5.8 5.8 0 0 1 8.2 0l-1.1 1.2a4.2 4.2 0 0 0-6 0L3.4 7.4ZM.8 4.6a9.4 9.4 0 0 1 13.4 0L13 5.8a7.8 7.8 0 0 0-11 0L.8 4.6Z" />
    </svg>
  );
}

function Battery() {
  return (
    <svg width="25" height="12" viewBox="0 0 25 12" aria-hidden="true">
      <rect x="0.6" y="0.6" width="21" height="10.8" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="2.2" y="2.2" width="16" height="7.6" rx="1" fill="currentColor" />
      <rect x="22.4" y="3.6" width="2" height="4.8" rx="0.6" fill="currentColor" />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M6.7 2.8c.4-.4 1-.5 1.5-.3l2.2.9c.5.2.8.7.9 1.3l-.3 2.4c0 .5-.3 1-.7 1.2l-1.5.7a12.6 12.6 0 0 0 6.2 6.2l.7-1.5c.2-.4.7-.7 1.2-.7l2.4-.3c.6 0 1.1.3 1.3.9l.9 2.2c.2.5 0 1.1-.3 1.5l-1.5 1.5c-.4.4-1 .6-1.6.5C9.6 18.8 5.2 14.4 4.6 6.1c-.1-.6.1-1.2.5-1.6l1.6-1.7Z" />
    </svg>
  );
}

function StatusBar({ time, light }: { time: string; light?: boolean }) {
  return (
    <div className={light ? "bar light" : "bar"}>
      <span>{time}</span>
      <span className="island" />
      <span className="sigs" aria-hidden="true">
        <Signal />
        <Wifi />
        <Battery />
      </span>
    </div>
  );
}

function AnswerSlide({ onAccept }: { onAccept: () => void }) {
  const drag = useRef({ y: 0, start: 0, on: false });
  const [lift, setLift] = useState(0);

  function down(event: React.PointerEvent<HTMLButtonElement>) {
    drag.current.on = true;
    drag.current.start = event.clientY;
    drag.current.y = 0;
    const rise = (clientY: number) => Math.max(0, Math.min(128, drag.current.start - clientY));
    const move = (ev: PointerEvent) => {
      const next = rise(ev.clientY);
      drag.current.y = next;
      setLift(next);
    };
    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      const done = Math.max(drag.current.y, rise(ev.clientY)) > 84;
      drag.current.on = false;
      drag.current.y = 0;
      setLift(0);
      if (done) onAccept();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  return (
    <div className="swipe">
      <p>Swipe up to answer</p>
      <div className="swipe-track">
        <span className="chevron" aria-hidden="true" />
        <button
          className="round go"
          type="button"
          style={{ transform: `translateY(${-lift}px)` }}
          onPointerDown={down}
          aria-label="Swipe up to answer Saathi in this browser"
        >
          <IconPhone />
        </button>
      </div>
    </div>
  );
}

function Device({ tone, children }: { tone: "dark" | "light"; children: React.ReactNode }) {
  return (
    <div className="device">
      <i className="side silent" />
      <i className="side vola" />
      <i className="side volb" />
      <i className="side power" />
      <div className={tone === "light" ? "glass light" : "glass"}>{children}</div>
    </div>
  );
}

export default function Phone() {
  const [people, setPeople] = useState<Registered[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(true);
  const [nameDraft, setNameDraft] = useState("");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [pinDraft, setPinDraft] = useState("");
  const [note, setNote] = useState<Note | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [caption, setCaption] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [interim, setInterim] = useState("");
  const [pin, setPin] = useState("");
  const [micNote, setMicNote] = useState("");
  const [adding, setAdding] = useState<number | null>(null);
  const [flash, setFlash] = useState("");
  const [beat, setBeat] = useState(0);
  const [clockOn, setClockOn] = useState(false);
  const [callStarted, setCallStarted] = useState<number | null>(null);

  const peopleRef = useRef(people);
  const receiptsRef = useRef(receipts);
  const currentRef = useRef<string | null>(currentId);
  const loadedRef = useRef(false);
  const addingRef = useRef<number | null>(null);
  const placingRef = useRef(false);
  const sessionRef = useRef<Session | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const listRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<Rec | null>(null);
  const timerRef = useRef<number | null>(null);
  const handledRef = useRef(false);
  const restartsRef = useRef(0);
  const silenceArmed = useRef(false);
  const speakGen = useRef(0);
  const pinRef = useRef("");
  const timers = useRef<number[]>([]);
  const beginRef = useRef<() => void>(() => undefined);
  const takeRef = useRef<(text: string) => void>(() => undefined);
  const applyRef = useRef<(turn: Turn) => void>(() => undefined);
  const liveRef = useRef<BrowserLive | null>(null);
  const liveWho = useRef<"you" | "saathi" | null>(null);

  const spoken = SPOKEN[beat % SPOKEN.length];
  const clock = clockOn ? new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "9:41";
  const active = people.find((item) => item.id === currentId) ?? null;
  const mine = receipts.filter((item) => active && item.phone === active.phone);
  const live = phase === "opening" || phase === "speaking" || phase === "listening" || phase === "pin";
  const elapsed = callStarted ? formatElapsed(Date.now() - callStarted) : "0:00";

  function later(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      timers.current = timers.current.filter((item) => item !== id);
      fn();
    }, ms);
    timers.current.push(id);
  }

  function setPhaseBoth(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function persist(nextPeople = peopleRef.current, nextReceipts = receiptsRef.current, nextCurrent = currentRef.current) {
    if (!loadedRef.current) return;
    localStorage.setItem(STORE, JSON.stringify({
      people: nextPeople,
      receipts: nextReceipts.slice(0, 40),
      current: nextCurrent,
    }));
  }

  function fillDrafts(person: Registered | null) {
    setNameDraft(person?.name || "");
    setPhoneDraft(person ? pretty(person.phone) : "");
    setPinDraft(person?.pin || "");
  }

  useEffect(() => {
    const saved = readStore();
    peopleRef.current = saved.people;
    receiptsRef.current = saved.receipts;
    currentRef.current = saved.current;
    saved.people.forEach((item) => rememberUser(accountUser(item)));
    setPeople(saved.people);
    setReceipts(saved.receipts);
    setCurrentId(saved.current);
    const current = saved.people.find((item) => item.id === saved.current) || null;
    fillDrafts(current);
    setEditing(!current);
    loadedRef.current = true;
    setReady(true);
    publishPeople(saved.people);
  }, []);

  useEffect(() => {
    setClockOn(true);
    const id = window.setInterval(() => setBeat((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      if (timerRef.current) window.clearTimeout(timerRef.current);
      const rec = recRef.current;
      recRef.current = null;
      if (rec) {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try { rec.stop(); } catch { /* already stopped */ }
      }
      window.speechSynthesis?.cancel();
      const live = liveRef.current;
      liveRef.current = null;
      void live?.stop();
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight);
  }, [lines, interim]);

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(""), 2400);
    return () => window.clearTimeout(id);
  }, [flash]);

  function clearSilence() {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }

  function armSilence() {
    clearSilence();
    timerRef.current = window.setTimeout(() => {
      if (handledRef.current || phaseRef.current !== "listening") return;
      handledRef.current = true;
      stopRec();
      const session = sessionRef.current;
      if (session) applyRef.current(hear(session, ""));
    }, 5000);
  }

  function stopRec() {
    const rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try { rec.stop(); } catch { /* already stopped */ }
  }

  function speak(text: string, then: () => void) {
    const gen = ++speakGen.current;
    if (typeof window === "undefined" || !window.speechSynthesis) {
      later(400, () => {
        if (gen === speakGen.current) then();
      });
      return;
    }
    const synth = window.speechSynthesis;
    let started = false;
    const start = () => {
      if (started || gen !== speakGen.current) return;
      started = true;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voiceLang(sessionRef.current?.lang);
      utterance.rate = 0.96;
      const match = synth.getVoices().find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2)));
      if (match) utterance.voice = match;
      let done = false;
      const finish = () => {
        if (done || gen !== speakGen.current) return;
        done = true;
        window.clearTimeout(backup);
        then();
      };
      const backup = window.setTimeout(finish, Math.min(16000, 1600 + text.length * 70));
      utterance.onend = finish;
      utterance.onerror = finish;
      synth.speak(utterance);
      synth.resume();
    };
    if (synth.getVoices().length > 0) {
      start();
      return;
    }
    const onVoices = () => {
      synth.removeEventListener("voiceschanged", onVoices);
      start();
    };
    synth.addEventListener("voiceschanged", onVoices);
    later(500, () => {
      synth.removeEventListener("voiceschanged", onVoices);
      start();
    });
  }

  function apply(turn: Turn) {
    sessionRef.current = turn.session;
    setCaption(turn.say);
    setLines((prev) => [...prev, { who: "saathi", text: turn.say }]);
    if (turn.receipt && turn.session.userId) {
      const id = turn.session.userId;
      const day = today();
      const nextPeople = peopleRef.current.map((item) => (
        item.id === id ? { ...item, balance: turn.session.balance, spentToday: turn.session.spentToday, day } : item
      ));
      const nextReceipts = [turn.receipt, ...receiptsRef.current].slice(0, 40);
      peopleRef.current = nextPeople;
      receiptsRef.current = nextReceipts;
      setPeople(nextPeople);
      setReceipts(nextReceipts);
      persist(nextPeople, nextReceipts);
    }
    if (turn.end) {
      setPhaseBoth("ended");
      clearSilence();
      stopRec();
      speak(turn.say, () => undefined);
      return;
    }
    if (turn.listen === "pin") {
      pinRef.current = "";
      setPin("");
      setPhaseBoth("pin");
      clearSilence();
      stopRec();
      speak(turn.say, () => undefined);
      return;
    }
    setPhaseBoth("speaking");
    speak(turn.say, () => beginRef.current());
  }

  function startRec() {
    if (handledRef.current || phaseRef.current !== "listening") return;
    if (restartsRef.current > 8) {
      setMicNote("The microphone keeps closing. Use the keypad.");
      return;
    }
    restartsRef.current += 1;
    const rec = recognition();
    if (!rec) {
      clearSilence();
      setMicNote("This browser cannot hear you. Use the keypad.");
      return;
    }
    rec.lang = voiceLang(sessionRef.current?.lang);
    rec.interimResults = true;
    rec.continuous = false;
    rec.onstart = () => {
      if (silenceArmed.current || phaseRef.current !== "listening") return;
      silenceArmed.current = true;
      armSilence();
    };
    rec.onresult = (ev) => {
      let text = "";
      let final = false;
      for (let i = 0; i < ev.results.length; i += 1) {
        const result = ev.results[i];
        text += result?.[0]?.transcript || "";
        if (result?.isFinal) final = true;
      }
      if (!final) {
        setInterim(text);
        armSilence();
        return;
      }
      if (handledRef.current) return;
      handledRef.current = true;
      clearSilence();
      stopRec();
      takeRef.current(text);
    };
    rec.onerror = (ev) => {
      if (ev.error === "aborted" || handledRef.current) return;
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        handledRef.current = true;
        clearSilence();
        stopRec();
        setMicNote("The microphone is blocked. Allow it, or use the keypad.");
      }
    };
    rec.onend = () => {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (handledRef.current || phaseRef.current !== "listening") return;
      later(180, () => startRec());
    };
    recRef.current = rec;
    try {
      rec.start();
      setMicNote("");
    } catch {
      later(250, () => {
        if (handledRef.current || phaseRef.current !== "listening" || recRef.current !== rec) return;
        try {
          rec.start();
          setMicNote("");
        } catch {
          setMicNote("The microphone did not start. Use the keypad.");
        }
      });
    }
  }

  function beginListen() {
    if (phaseRef.current === "idle" || phaseRef.current === "ended" || phaseRef.current === "pin" || phaseRef.current === "opening") return;
    if (!sessionRef.current || sessionRef.current.ended || sessionRef.current.step === "pin") return;
    stopRec();
    handledRef.current = false;
    restartsRef.current = 0;
    setInterim("");
    setPhaseBoth("listening");
    setMicNote("");
    silenceArmed.current = false;
    clearSilence();
    startRec();
  }

  function take(text: string) {
    const session = sessionRef.current;
    if (!session || session.ended) return;
    const clean = text.trim();
    if (clean) setLines((prev) => [...prev, { who: "you", text: clean }]);
    setInterim("");
    apply(hear(session, clean));
  }

  function needDetails(): boolean {
    if (currentRef.current && peopleRef.current.some((item) => item.id === currentRef.current)) return false;
    setEditing(true);
    setNote({ tone: "bad", text: "Register your name, mobile number, and PIN on this website. Then you can take the call." });
    document.getElementById("identity")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  }

  function noteLive(who: "you" | "saathi", text: string) {
    const clean = text.trim();
    if (!clean) return;
    const same = liveWho.current === who;
    liveWho.current = who;
    setLines((prev) => {
      const last = prev[prev.length - 1];
      if (same && last?.who === who) {
        const next = [...prev];
        const glue = last.text.endsWith(" ") || /^[,.!?।]/.test(clean) ? "" : " ";
        next[next.length - 1] = { who, text: `${last.text}${glue}${clean}` };
        return next;
      }
      return [...prev, { who, text: clean }];
    });
    if (who === "saathi") {
      setCaption((prev) => {
        if (!same) return clean;
        const glue = prev.endsWith(" ") || /^[,.!?।]/.test(clean) ? "" : " ";
        return `${prev}${glue}${clean}`;
      });
      setPhaseBoth("speaking");
    } else {
      setPhaseBoth("listening");
    }
  }

  function engineTalk(account: Registered) {
    const user = accountUser(account);
    rememberUser(user);
    const turn = startCall({
      userId: user.id,
      kind: "in",
      balance: account.balance,
      spentToday: account.day === today() ? account.spentToday : 0,
      lang: user.lang,
    });
    later(200, () => {
      if (phaseRef.current === "idle" || liveRef.current) return;
      applyRef.current(turn);
    });
  }

  async function startTalk() {
    const current = phaseRef.current;
    if (current === "opening" || current === "speaking" || current === "listening" || current === "pin") return;
    if (needDetails()) return;
    const account = peopleRef.current.find((item) => item.id === currentRef.current);
    if (!account) return;
    rememberUser(accountUser(account));
    publishPeople(peopleRef.current);
    speakGen.current += 1;
    window.speechSynthesis?.cancel();
    stopRec();
    clearSilence();
    setLines([]);
    pinRef.current = "";
    setPin("");
    setInterim("");
    setMicNote("");
    liveWho.current = null;
    setCallStarted(Date.now());
    setPhaseBoth("opening");
    setCaption("Picking up…");

    const live = new BrowserLive();
    liveRef.current = live;
    let connected = false;
    try {
      await live.start(
        { name: account.name, phone: account.phone, balance: account.balance },
        {
          onLive: () => {
            connected = true;
            if (liveRef.current !== live || phaseRef.current === "idle") return;
            setPhaseBoth("listening");
          },
          onCaption: (line) => {
            if (liveRef.current !== live) return;
            noteLive(line.who, line.text);
          },
          onError: () => {
            if (liveRef.current !== live) return;
            setMicNote("The voice connection stopped.");
          },
        },
      );
    } catch {
      if (liveRef.current === live) liveRef.current = null;
      await live.stop();
      if (phaseRef.current === "idle") return;
      engineTalk(account);
      return;
    }
    if (!connected || liveRef.current !== live) {
      if (liveRef.current === live) liveRef.current = null;
      await live.stop();
    }
  }

  function hangup() {
    speakGen.current += 1;
    const live = liveRef.current;
    liveRef.current = null;
    void live?.stop();
    sessionRef.current = null;
    setPhaseBoth("idle");
    clearSilence();
    stopRec();
    window.speechSynthesis?.cancel();
    pinRef.current = "";
    setPin("");
    setInterim("");
    setLines([]);
    setMicNote("");
    setCaption("");
    setCallStarted(null);
  }

  function press(digit: string) {
    if (liveRef.current && phaseRef.current !== "idle" && phaseRef.current !== "ended") {
      liveWho.current = "you";
      setLines((prev) => [...prev, { who: "you", text: `Key ${digit}` }]);
      liveRef.current.sendKey(digit);
      return;
    }
    const session = sessionRef.current;
    if (!session || phaseRef.current === "idle" || phaseRef.current === "ended" || phaseRef.current === "opening") return;
    if (phaseRef.current !== "pin") {
      handledRef.current = true;
      clearSilence();
      stopRec();
      window.speechSynthesis?.cancel();
      speakGen.current += 1;
      setLines((prev) => [...prev, { who: "you", text: `Key ${digit}` }]);
      apply(keypad(session, digit));
      return;
    }
    const next = (pinRef.current + digit).slice(0, 4);
    pinRef.current = next;
    setPin(next);
    if (next.length === 4) {
      pinRef.current = "";
      setPin("");
      setLines((prev) => [...prev, { who: "you", text: "PIN ••••" }]);
      apply(keypad(session, next));
    }
  }

  function saveDetails(): Registered | null {
    const name = nameDraft.trim().replace(/\s+/g, " ");
    const tail = phoneTail(phoneDraft);
    const code = pinDraft.replace(/\D/g, "");
    if (name.length < 2) {
      setNote({ tone: "bad", text: "Add your name." });
      return null;
    }
    if (tail.length !== 10) {
      setNote({ tone: "bad", text: "Add a 10-digit mobile number." });
      return null;
    }
    if (code.length !== 4) {
      setNote({ tone: "bad", text: "Set a 4-digit PIN. You will type it on the keypad, not say it." });
      return null;
    }
    const existing = peopleRef.current.find((item) => item.phone === tail);
    const account: Registered = existing
      ? { ...existing, name, pin: code, day: today() }
      : { id: tail, phone: tail, pin: code, name, balance: DEMO_WALLET, spentToday: 0, day: today() };
    const next = [account, ...peopleRef.current.filter((item) => item.phone !== tail)];
    peopleRef.current = next;
    currentRef.current = account.id;
    rememberUser(accountUser(account));
    setPeople(next);
    setCurrentId(account.id);
    fillDrafts(account);
    setEditing(false);
    setNote({
      tone: "ok",
      text: existing
        ? `${name}, your name and number are updated.`
        : `${name}, ₹2,000 has been added to your wallet for this demo.`,
    });
    persist(next, receiptsRef.current, account.id);
    publishPeople(next);
    return account;
  }

  async function requestCall() {
    if (placingRef.current || outgoing) return;
    if (phaseRef.current === "opening" || phaseRef.current === "speaking" || phaseRef.current === "listening" || phaseRef.current === "pin") {
      setNote({ tone: "bad", text: "End the browser call on the left phone first." });
      return;
    }
    if (needDetails()) return;
    const account = peopleRef.current.find((item) => item.id === currentRef.current);
    if (!account) return;
    publishPeople(peopleRef.current);
    placingRef.current = true;
    setOutgoing({ phone: account.phone, phase: "placing", note: "" });
    try {
      const res = await fetch("/api/plivo/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: account.phone, name: account.name, balance: account.balance }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!data?.ok) {
        const text = data?.error === "key not set"
          ? "A real handset cannot be rung in this demo. Answer Saathi on the left phone instead. Swipe the green button up."
          : data?.error || "The call could not be placed.";
        setOutgoing({ phone: account.phone, phase: "failed", note: text });
      } else {
        setOutgoing({
          phone: account.phone,
          phase: "ringing",
          note: "Answer on that mobile. She will ask which payment you need.",
        });
      }
    } catch {
      setOutgoing({ phone: account.phone, phase: "failed", note: "The call could not be placed." });
    } finally {
      placingRef.current = false;
    }
  }

  function addMoney(amount: number) {
    if (addingRef.current !== null) return;
    const current = peopleRef.current.find((item) => item.id === currentRef.current);
    if (!current || current.balance >= WALLET_CAP) return;
    addingRef.current = amount;
    setAdding(amount);
    later(650, () => {
      addingRef.current = null;
      const person = peopleRef.current.find((item) => item.id === currentRef.current);
      if (!person) {
        setAdding(null);
        return;
      }
      const balance = Math.min(WALLET_CAP, person.balance + amount);
      const day = today();
      const nextPeople = peopleRef.current.map((item) => (
        item.id === person.id ? { ...item, balance, day } : item
      ));
      const receipt: Receipt = {
        id: "W" + Date.now().toString().slice(-7),
        title: "Added to wallet",
        detail: "Wallet top-up",
        amount,
        balance,
        purpose: "Added to wallet",
        phone: person.phone,
        at: new Date().toISOString(),
        kind: "topup",
      };
      const nextReceipts = [receipt, ...receiptsRef.current].slice(0, 40);
      peopleRef.current = nextPeople;
      receiptsRef.current = nextReceipts;
      setPeople(nextPeople);
      setReceipts(nextReceipts);
      const session = sessionRef.current;
      if (session?.userId === person.id) sessionRef.current = { ...session, balance };
      persist(nextPeople, nextReceipts);
      setAdding(null);
      setFlash(`Added ${inr(amount)}`);
    });
  }

  function skipToListen() {
    speakGen.current += 1;
    window.speechSynthesis?.cancel();
    beginListen();
  }

  beginRef.current = beginListen;
  takeRef.current = take;
  applyRef.current = apply;

  const statusLabel = phase === "listening"
    ? "Hearing you"
    : phase === "pin"
      ? "Enter PIN"
      : phase === "speaking"
        ? "Saathi is speaking"
        : phase === "opening"
          ? "Picking up"
          : phase === "ended"
            ? "Call ended"
            : "Ready";

  return (
    <main className="shell">
      <header className="top">
        <div>
          <p className="mark">Saathi</p>
          <h1>Pay household bills from your mobile.</h1>
          <p className="sub">The left phone answers Saathi in this browser. The right phone rings your real number, or you call Saathi yourself.</p>
        </div>
        <div className="speak" aria-live="off">
          <p>You can speak in any language.</p>
          <p className="cycle" key={spoken.native}>speak in <bdi>{spoken.native}</bdi></p>
          <p className="cycle-name">{spoken.name}</p>
        </div>
      </header>

      <section className="identity" id="identity">
        {!ready ? (
          <div className="saved-person" aria-busy="true">
            <div>
              <p className="eyebrow">This browser</p>
              <h2>Your last visit</h2>
              <p className="fine">Name and number stay on this browser until you update them.</p>
            </div>
          </div>
        ) : editing || !active ? (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              saveDetails();
            }}
          >
            <div>
              <p className="eyebrow">Before either call</p>
              <h2>Your name and mobile</h2>
              <p className="fine">Both phones use these same details. The PIN is for payments, typed on the keypad.</p>
            </div>
            <label>
              <span>Name</span>
              <input
                autoComplete="name"
                maxLength={40}
                placeholder="Your name"
                aria-label="Your name"
                value={nameDraft}
                onChange={(ev) => setNameDraft(ev.target.value)}
              />
            </label>
            <label>
              <span>Mobile number</span>
              <input
                inputMode="numeric"
                autoComplete="tel"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={12}
                placeholder="10-digit mobile"
                aria-label="Mobile number"
                value={phoneDraft}
                onChange={(ev) => setPhoneDraft(prettyInput(ev.target.value))}
              />
            </label>
            <label>
              <span>PIN</span>
              <input
                className="pinbox"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder="4 digits"
                aria-label="4-digit PIN"
                value={pinDraft}
                onChange={(ev) => setPinDraft(ev.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </label>
            <button className="solid" type="submit" disabled={live}>{active ? "Update" : "Save"}</button>
            {note && <p className={note.tone === "ok" ? "oknote" : "badnote"} role="status">{note.text}</p>}
          </form>
        ) : (
          <div className="saved-person">
            <div>
              <p className="eyebrow">This browser</p>
              <h2>{active.name}</h2>
              <p className="fine">{pretty(active.phone)} · PIN {active.pin} · wallet {inr(active.balance)}</p>
            </div>
            <button className="solid" type="button" disabled={live} onClick={() => { fillDrafts(active); setEditing(true); setNote(null); }}>
              Update
            </button>
            {note && <p className={note.tone === "ok" ? "oknote" : "badnote"} role="status">{note.text}</p>}
          </div>
        )}
      </section>

      <section className="phones" aria-label="Phones">
        <div className="phone-col">
          <p className="phone-kicker">Answer in this browser</p>
          <p className="phone-note">Saathi is calling here. Swipe the green button up to take the call.</p>
          <Device tone="dark">
            <StatusBar time={clock} />
            {phase === "idle" ? (
              <div className="home-screen incoming">
                <p className="incoming-kicker">Incoming call</p>
                <div className="who">
                  <div className="ava pulse">S</div>
                  <h2>Saathi</h2>
                  <p>Bills, recharge, money</p>
                  <p className="phone-cycle" key={spoken.native}>speak in <bdi>{spoken.native}</bdi></p>
                </div>
                <AnswerSlide onAccept={startTalk} />
              </div>
            ) : (
              <div className="call-screen">
                <div className="call-top">
                  <div className="call-id">
                    <div className="ava tiny" data-state={phase}>S</div>
                    <div>
                      <h2>Saathi</h2>
                      <p className="live-state">{statusLabel}{phase !== "ended" && phase !== "opening" ? ` · ${elapsed}` : ""}</p>
                      <p className="from tight">From {active ? pretty(active.phone) : ""}</p>
                    </div>
                    {(phase === "listening" || phase === "speaking") && (
                      <span className="bars" aria-hidden="true"><i /><i /><i /><i /><i /></span>
                    )}
                  </div>
                  <p className="caption" aria-live="polite">{caption}</p>
                  <div className="bubbles" ref={listRef}>
                    {lines.slice(-3).map((line, index) => (
                      <p key={`${line.who}-${index}`} className={line.who === "saathi" ? "bubble her" : "bubble you"}>
                        {line.text}
                      </p>
                    ))}
                    {interim && <p className="bubble you ghost">{interim}</p>}
                  </div>
                  {micNote && <p className="mic">{micNote}</p>}
                </div>
                <div className="call-bottom">
                  {phase === "speaking" && (
                    <button className="skip" type="button" onClick={skipToListen}>Speak now</button>
                  )}
                  {phase === "pin" && (
                    <>
                      <p className="dots" aria-label="PIN entry">{"●".repeat(pin.length)}{"○".repeat(4 - pin.length)}</p>
                      <p className="hint">Your PIN is {active?.pin}. Type it here. Saathi cannot hear it.</p>
                    </>
                  )}
                  {phase !== "pin" && phase !== "ended" && phase !== "opening" && (
                    <p className="hint">1 electricity · 2 gas · 3 water · 4 recharge · 5 send money</p>
                  )}
                  {phase !== "ended" && phase !== "opening" && (
                    <div className="pad">
                      {KEYS.map((key) => (
                        key.digit ? (
                          <button
                            key={key.digit}
                            type="button"
                            disabled={key.digit === "⌫" && phase !== "pin"}
                            onClick={() => {
                              if (key.digit === "⌫") {
                                pinRef.current = pinRef.current.slice(0, -1);
                                setPin(pinRef.current);
                                return;
                              }
                              press(key.digit);
                            }}
                          >
                            <b>{key.digit}</b>
                            {key.sub && <small>{key.sub}</small>}
                          </button>
                        ) : <span key="blank" />
                      ))}
                    </div>
                  )}
                  <button className="round end" type="button" onClick={hangup} aria-label={phase === "ended" ? "Close the call" : "End the call"}>
                    <IconPhone />
                  </button>
                  <span className="end-label">{phase === "ended" ? "Close" : "End"}</span>
                </div>
              </div>
            )}
          </Device>
        </div>

        <div className="phone-col">
          <p className="phone-kicker">Call your phone</p>
          <p className="phone-note">Saathi dials the number you saved. Or call Saathi yourself from your handset.</p>
          <Device tone={outgoing ? "dark" : "light"}>
            <StatusBar time={clock} light={!outgoing} />
            {outgoing ? (
              <div className="call-screen">
                <div className="call-top">
                  <div className="who">
                    <div className={outgoing.phase === "failed" ? "ava" : "ava pulse"}><IconPhone /></div>
                    <p className="kicker-on">{outgoing.phase === "failed" ? "Not connected" : "Calling"}</p>
                    <h2>{pretty(outgoing.phone)}</h2>
                    <p>Your mobile</p>
                  </div>
                  <p className="caption">
                    {outgoing.phase === "placing" && "Saathi is dialling this number…"}
                    {outgoing.phase === "ringing" && "Saathi is ringing this mobile."}
                    {outgoing.phase === "failed" && "The call did not go through."}
                  </p>
                  {outgoing.note && <p className="hint light">{outgoing.note}</p>}
                </div>
                <div className="call-bottom">
                  <button className="round end" type="button" onClick={() => setOutgoing(null)} aria-label="Close the dialler">
                    <IconPhone />
                  </button>
                  <span className="end-label">End</span>
                </div>
              </div>
            ) : (
              <div className="dial-screen">
                <p className="eyebrow">Dial</p>
                <h2>{active ? pretty(active.phone) : "Your number"}</h2>
                <p className="fine">
                  {!ready
                    ? "Opening the number saved in this browser."
                    : active
                      ? active.name
                      : "Save your name and number above first."}
                </p>
                <button className="round go" type="button" onClick={requestCall} aria-label="Have Saathi call this mobile">
                  <IconPhone />
                </button>
                <span className="dial-label">Saathi calls this number</span>
                <div className="self-dial">
                  <p>Or call Saathi yourself</p>
                  <a href={`tel:+${SAATHI_NUMBER}`}>{pretty(SAATHI_NUMBER)}</a>
                </div>
              </div>
            )}
          </Device>
        </div>
      </section>

      <section className="ledger" id="ledger">
        {!ready ? (
          <div className="ledger-head">
            <h2>Your session</h2>
            <p>Opening the name and number saved in this browser.</p>
          </div>
        ) : active ? (
          <>
            <div className="ledger-head">
              <h2>{active.name}</h2>
              <p>{pretty(active.phone)} · this visit stays in the browser until you update it.</p>
            </div>
            <div className="wallet">
              <div>
                <b>Wallet {inr(active.balance)}</b>
                <span>Payments come out of this balance.</span>
              </div>
              <div className="amounts">
                {TOP_UPS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    disabled={adding !== null || active.balance >= WALLET_CAP}
                    onClick={() => addMoney(amount)}
                  >
                    {adding === amount ? "Adding…" : `Add ${inr(amount)}`}
                  </button>
                ))}
              </div>
              {flash && <p className="flash" role="status">{flash}</p>}
            </div>
            <div className="txns">
              <h3>Transactions</h3>
              <p>What this number paid for.</p>
              {mine.length === 0 ? (
                <p className="empty">No payments yet.</p>
              ) : (
                <ul>
                  {mine.map((item) => (
                    <li key={item.id}>
                      <div>
                        <b>{item.purpose || item.title}</b>
                        <span>
                          {item.detail ? `${item.detail} · ` : ""}
                          {item.at ? whenLabel(item.at) : ""}
                        </span>
                        <span>Balance {inr(item.balance)}</span>
                      </div>
                      <strong className={item.kind === "topup" ? "plus" : "minus"}>
                        {item.kind === "topup" ? "+" : "−"}{inr(item.amount)}
                      </strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <div className="ledger-head">
            <h2>Your session</h2>
            <p>After you save a name and number, they stay here, with the payments from that mobile.</p>
          </div>
        )}
      </section>
    </main>
  );
}
