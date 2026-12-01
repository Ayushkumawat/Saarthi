import { LIMIT_DAY, LIMIT_ONCE, findUser, type BillId, type Lang, type User } from "./data";
import { lines } from "./lines";

export type Pending = {
  kind: "bill" | "recharge" | "transfer";
  billId?: BillId;
  payeeId?: string;
  amount?: number | null;
};

export type Step = "listen" | "confirm" | "pin" | "which" | "amount" | "payee" | "unrelated";

export type Session = {
  userId: string | null;
  lang: Lang;
  balance: number;
  spentToday: number;
  step: Step;
  pending: Pending | null;
  attempts: number;
  misses: number;
  payBlocked: boolean;
  offerKeypad: boolean;
  lastSaid: string;
  ended: boolean;
};

export type Receipt = {
  id: string;
  title: string;
  detail: string;
  amount: number;
  balance: number;
  purpose: string;
  phone: string;
  at: string;
  kind: "pay" | "topup";
};

export type Turn = {
  session: Session;
  say: string;
  listen: "speech" | "pin" | "none";
  end: boolean;
  receipt?: Receipt;
};

const UNIT: Record<string, number> = {
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, cheh: 6, saat: 7, aath: 8, nau: 9, das: 10, bees: 20, tees: 30,
  chalis: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80,
  nabbe: 90, sau: 100, hazaar: 1000, hazar: 1000, ninyanve: 99, ninanve: 99,
};

export function parseAmount(text: string): number | null {
  const digit = text.replace(/,/g, "").match(/\b(\d{2,5})\b/);
  if (digit) return Number(digit[1]);
  let total = 0;
  let current = 0;
  let seen = false;
  for (const raw of text.toLowerCase().split(/\s+/)) {
    const token = raw.replace(/[^a-z]/g, "");
    if (!(token in UNIT)) continue;
    seen = true;
    const n = UNIT[token];
    if (n === 100 || n === 1000) {
      total += (current || 1) * n;
      current = 0;
    } else {
      current += n;
    }
  }
  total += current;
  return seen && total > 0 ? total : null;
}

function detectLang(text: string, fallback: Lang): Lang {
  const parts = text
    .toLowerCase()
    .split(/[,.!?]| \band\b |\baur\b|\bphir\b|\bthen\b/)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
  const tags = (parts.length ? parts : [text.toLowerCase()]).map(classifySpeech);
  const last = tags[tags.length - 1];
  const earlier = tags.slice(0, -1).filter((tag) => tag !== "none");
  if (
    last !== "none" &&
    last !== "hinglish" &&
    earlier.length > 0 &&
    earlier.every((tag) => tag !== "hinglish" && tag !== last)
  ) {
    return last;
  }
  if (tags.includes("hinglish")) return fallback === "mr" || fallback === "ta" ? fallback : "hi";
  const picked = [...tags].reverse().find((tag) => tag !== "none" && tag !== "hinglish");
  if (!picked) return fallback;
  if (picked === "hi" && (fallback === "mr" || fallback === "ta")) return fallback;
  return picked;
}

function classifySpeech(text: string): Lang | "hinglish" | "none" {
  const hindi = /\b(bijli|bijali|paani|pani|bhej\w*|haan|nahi|nahin|kya|hai|hoon|main|mera|meri|aap|rupaye|karo|kar|bhar\w*|kitne|kaunsa|chahiye|paise|namaste|abhi|theek|thik|ka|ki|ke)\b/.test(text);
  const english = /\b(please|electricity|balance|send|money|water|shall|pay|payment|what|today|my|your)\b/.test(text);
  const marathi = /\b(nako|pathva|pathvay|karaycha|mala|aahe|tumcha|kay)\b/.test(text);
  const tamil = /\b(illai|venum|pannunga|thanni|vanakkam|enna|naan)\b/.test(text);
  const indic = marathi || tamil || hindi;
  if (indic && english) return "hinglish";
  if (marathi && !hindi && !tamil) return "mr";
  if (tamil && !hindi && !marathi) return "ta";
  if (hindi) return "hi";
  if (english) return "en";
  if (marathi) return "mr";
  if (tamil) return "ta";
  return "none";
}

function billOf(text: string): BillId | null {
  const t = text.toLowerCase();
  if (/bijli|bijali|electric|current|vidyut/.test(t)) return "electricity";
  if (/\bgas\b|lpg|cylinder|gais/.test(t)) return "gas";
  if (/paani|pani|water|thanni|neer/.test(t)) return "water";
  if (/dth|dish|tata sky|tata play|cable/.test(t)) return "dth";
  return null;
}

function isYes(text: string): boolean {
  return /\b(haan|han|yes|okay|ok|theek hai|thik hai|sahi|ho jaye|hoy|aam|kar do|bhar do|bharun|bharu|ha)\b/.test(text) || /(?:^|\s)ho(?:\s|$|[?.!,])/.test(text);
}

function isNo(text: string): boolean {
  return /\b(nahi|nahin|nako|illai|no|cancel|ruko|ruk|rok do|mat|vendam)\b/.test(text);
}

function isRepeat(text: string): boolean {
  return /\b(repeat|phir se bolo|dobara bolo|fir se bolo|thirumba sollu)\b/.test(text);
}

function isHuman(text: string): boolean {
  return /\b(human|insaan|insaam|agent|vyakti|aadmi|admi|customer|person)\b/.test(text);
}

function isBalance(text: string): boolean {
  return /\bbalance\b|bacha|remaining|shesh|kitna paisa|evvalavu irukku/.test(text);
}

function isUpcoming(text: string): boolean {
  return /upcoming|kaunsa bill|kaun se bill|kontu bill due|list|bakaya|varugira|aane wale|yenare/.test(text);
}

function isRecharge(text: string): boolean {
  return /recharge|talktime/.test(text);
}

function isSend(text: string): boolean {
  return /bhej|send money|transfer|pathva|pathvay|anuppu|paise bhej/.test(text);
}

function isGenericBill(text: string): boolean {
  return /\bbill\b|bharna|bhar do|bhugtan|payment/.test(text);
}

function wantsCapabilities(text: string): boolean {
  return /kya kar sakti|kya kya kar|what can you|kaunse kaam|kya karoge|what do you do/.test(text.toLowerCase());
}

function isUnsupported(text: string): boolean {
  return /\b(flight|train|ticket|loan|hotel|pizza|weather|mausam|movie|cricket)\b/.test(text);
}

function isFiller(text: string): boolean {
  return /^(namaste|namaskar|hello|hi|ji|accha|achha|hmm+|haan ji|ok)[!.? ]*$/.test(text.trim().toLowerCase());
}

function blank(partial: Pick<Session, "userId" | "lang" | "balance" | "spentToday">): Session {
  return {
    userId: partial.userId,
    lang: partial.lang,
    balance: partial.balance,
    spentToday: partial.spentToday,
    step: "listen",
    pending: null,
    attempts: 0,
    misses: 0,
    payBlocked: false,
    offerKeypad: false,
    lastSaid: "",
    ended: false,
  };
}

function speak(session: Session, say: string, patch: Partial<Session> = {}, extra?: { end?: boolean; receipt?: Receipt; listen?: Turn["listen"] }): Turn {
  const next: Session = { ...session, ...patch, lastSaid: say, offerKeypad: patch.offerKeypad ?? false };
  const end = extra?.end === true;
  next.ended = end;
  const listen = end ? "none" : extra?.listen ?? (next.step === "pin" ? "pin" : "speech");
  return { session: next, say, listen, end, receipt: extra?.receipt };
}

function userOf(session: Session): User | null {
  return findUser(session.userId);
}

function namesOf(user: User): string {
  return user.payees.map((p) => p.name).join(", ");
}

export function startCall(opts: {
  userId: string;
  kind: "in" | "reminder";
  balance?: number;
  spentToday?: number;
  lang?: Lang;
}): Turn {
  const user = findUser(opts.userId);
  if (!user) {
    const lang = opts.lang || "hi";
    const session = blank({ userId: null, lang, balance: 0, spentToday: 0 });
    return speak(session, lines(lang).unknown, {}, { end: true });
  }
  const lang = opts.lang || user.lang;
  const session = blank({
    userId: user.id,
    lang,
    balance: opts.balance ?? user.balance,
    spentToday: opts.spentToday ?? 0,
  });
  const book = lines(lang);
  if (opts.kind === "reminder") {
    const bill = user.bills.gas;
    return speak(session, book.reminder(user.name, bill.amount), {
      step: "confirm",
      pending: { kind: "bill", billId: "gas", amount: bill.amount },
    });
  }
  return speak(session, book.greet(user.name));
}

export function hear(session: Session, text: string): Turn {
  const said = text.trim().toLowerCase();
  if (!said) return onMiss(session);
  const lang = detectLang(said, session.lang);
  const next: Session = { ...session, lang, misses: 0, offerKeypad: false };
  if (isRepeat(said) && next.lastSaid) return speak(next, next.lastSaid);
  if (next.step === "pin") {
    if (isNo(said) || isCancel(said)) return speak(next, lines(lang).stopped, { step: "listen", pending: null });
    return speak(next, lines(lang).pinOnly, {}, { listen: "pin" });
  }
  if (isHuman(said)) return speak(next, lines(lang).human, { step: "listen", pending: null });
  if (next.step === "confirm") return onConfirm(next, said);
  if (next.step === "which") return onWhich(next, said);
  if (next.step === "amount") return onAmount(next, said);
  if (next.step === "payee") return onPayee(next, said);
  if (next.step === "unrelated") return onUnrelated(next, said);
  if (isNo(said) && !taskOf(said)) return speak(next, lines(lang).goodbye, { step: "listen", pending: null }, { end: true });
  if (isCancel(said)) return speak(next, lines(lang).stopped, { step: "listen", pending: null });
  return onListen(next, said);
}

function isCancel(text: string): boolean {
  return /\b(ruko|ruk|cancel|rok do)\b/.test(text);
}

function taskOf(text: string): boolean {
  return Boolean(billOf(text) || isRecharge(text) || isSend(text) || isBalance(text) || isUpcoming(text) || isGenericBill(text));
}

export function keypad(session: Session, digits: string): Turn {
  const d = digits.replace(/\D/g, "");
  if (session.step === "pin") {
    if (d.length < 4) return speak(session, lines(session.lang).pin, {}, { listen: "pin" });
    return checkPin(session, d.slice(0, 4));
  }
  const menu: Record<string, string> = { "1": "bijli bill", "2": "gas bill", "3": "paani bill", "4": "recharge", "5": "paise bhejo" };
  const picked = menu[d[0] || ""];
  if (!picked) return speak(session, lines(session.lang).noise, { offerKeypad: true });
  return onListen({ ...session, step: "listen", misses: 0 }, picked);
}

function onMiss(session: Session): Turn {
  if (session.step === "pin") return speak(session, lines(session.lang).pin, {}, { listen: "pin" });
  const misses = session.misses + 1;
  const book = lines(session.lang);
  if (misses >= 3) return speak(session, book.later, { misses }, { end: true });
  if (misses >= 2) return speak(session, book.noise, { misses, offerKeypad: true });
  return speak(session, book.again, { misses });
}

function onConfirm(session: Session, said: string): Turn {
  const book = lines(session.lang);
  if (isNo(said) || isCancel(said)) return speak(session, book.stopped, { step: "listen", pending: null });
  if (samePayment(session, said)) return askPin(session);
  if (isYes(said) && !billOf(said) && !isRecharge(said) && !isSend(said)) return askPin(session);
  if (taskOf(said)) return onListen({ ...session, step: "listen", pending: null }, said);
  return speak(session, book.yesNo);
}

function samePayment(session: Session, said: string): boolean {
  const pending = session.pending;
  if (!pending?.amount) return false;
  if (pending.kind === "bill" && pending.billId) {
    return billOf(said) === pending.billId && !isRecharge(said) && !isSend(said);
  }
  if (pending.kind === "recharge") {
    if (!isRecharge(said)) return false;
    const amount = parseAmount(said);
    return amount == null || amount === pending.amount;
  }
  if (pending.kind === "transfer") {
    if (!isSend(said)) return false;
    const user = userOf(session);
    const payee = user ? findPayee(user, said) : undefined;
    const amount = parseAmount(said);
    return Boolean(payee && payee.id === pending.payeeId && (amount == null || amount === pending.amount));
  }
  return false;
}

function onUnrelated(session: Session, said: string): Turn {
  const book = lines(session.lang);
  if (taskOf(said)) return onListen({ ...session, step: "listen" }, said);
  if (isNo(said)) return speak(session, book.goodbye, { step: "listen", pending: null }, { end: true });
  if (isYes(said)) return speak(session, book.whatNow, { step: "listen", pending: null });
  return speak(session, book.unrelated, { step: "unrelated" });
}

function onWhich(session: Session, said: string): Turn {
  const id = billOf(said);
  if (!id) return speak(session, lines(session.lang).which);
  return confirmBill(session, id, false);
}

function onAmount(session: Session, said: string): Turn {
  const amount = parseAmount(said);
  const book = lines(session.lang);
  if (!amount) return speak(session, session.pending?.kind === "recharge" ? book.howMuch : amountAsk(session.lang));
  return confirmAmount(session, amount);
}

function onPayee(session: Session, said: string): Turn {
  const user = userOf(session);
  const book = lines(session.lang);
  if (!user) return speak(session, book.unknown, {}, { end: true });
  const payee = findPayee(user, said);
  if (!payee) return speak(session, book.noPayee(namesOf(user)), { step: "payee" });
  const amount = parseAmount(said) ?? session.pending?.amount;
  const pending: Pending = { kind: "transfer", payeeId: payee.id, amount };
  if (!amount) return speak(session, amountAsk(session.lang), { step: "amount", pending });
  return confirmAmount({ ...session, pending }, amount);
}

function onListen(session: Session, said: string): Turn {
  const user = userOf(session);
  const book = lines(session.lang);
  if (!user) return speak(session, book.unknown, {}, { end: true });
  if (isFiller(said)) return speak(session, book.whatNow, { step: "listen" });
  if (wantsCapabilities(said)) return speak(session, `${book.canDo} ${book.whatNow}`, { step: "listen" });
  if (isUnsupported(said)) return speak(session, `${book.cannot} ${book.canDo}`, { step: "listen", pending: null });
  if (isBalance(said)) return speak(session, book.balance(session.balance), { step: "listen" });
  if (isUpcoming(said)) return speak(session, book.upcoming(upcomingText(user, session.lang)), { step: "listen" });

  const bill = billOf(said);
  if (bill && !isRecharge(said) && !isSend(said)) return confirmBill(session, bill, false);
  if (isRecharge(said)) {
    const amount = parseAmount(said);
    const pending: Pending = { kind: "recharge", amount };
    if (!amount) return speak(session, book.howMuch, { step: "amount", pending });
    return confirmAmount({ ...session, pending }, amount);
  }
  if (isSend(said)) {
    const payee = findPayee(user, said);
    const amount = parseAmount(said);
    if (!payee) return speak(session, book.who(namesOf(user)), { step: "payee", pending: { kind: "transfer", amount } });
    const pending: Pending = { kind: "transfer", payeeId: payee.id, amount };
    if (!amount) return speak(session, amountAsk(session.lang), { step: "amount", pending });
    return confirmAmount({ ...session, pending }, amount);
  }
  if (isGenericBill(said)) return confirmBill(session, user.usual, true);
  return speak(session, book.unrelated, { step: "unrelated", pending: null });
}

function confirmBill(session: Session, billId: BillId, usual: boolean): Turn {
  const user = userOf(session);
  const book = lines(session.lang);
  if (!user) return speak(session, book.unknown, {}, { end: true });
  const bill = user.bills[billId];
  const what = bill.speak[session.lang];
  const twice = bill.amount > 1000;
  const say = usual ? book.usual(what, bill.amount, bill.due, twice) : book.confirmBill(what, bill.amount, bill.due, twice);
  return speak(session, say, { step: "confirm", pending: { kind: "bill", billId, amount: bill.amount } });
}

function confirmAmount(session: Session, amount: number): Turn {
  const user = userOf(session);
  const book = lines(session.lang);
  const pending = session.pending;
  if (!user || !pending) return speak(session, book.whatNow, { step: "listen" });
  const twice = amount > 1000;
  if (pending.kind === "recharge") {
    return speak(session, book.confirmRecharge(amount, twice), { step: "confirm", pending: { ...pending, amount } });
  }
  const payee = user.payees.find((p) => p.id === pending.payeeId);
  if (!payee) return speak(session, book.who(namesOf(user)), { step: "payee", pending: { ...pending, amount } });
  return speak(session, book.confirmSend(payee.name, amount, twice), { step: "confirm", pending: { ...pending, amount } });
}

function askPin(session: Session): Turn {
  const book = lines(session.lang);
  const amount = session.pending?.amount;
  if (!session.pending || !amount) return speak(session, book.whatNow, { step: "listen", pending: null });
  if (session.payBlocked) return speak(session, book.pinBlocked, { step: "listen", pending: null });
  if (amount > LIMIT_ONCE) return speak(session, book.limitOnce, { step: "listen", pending: null });
  if (session.spentToday + amount > LIMIT_DAY) return speak(session, book.limitDay, { step: "listen", pending: null });
  if (amount > session.balance) return speak(session, book.short(session.balance, amount - session.balance), { step: "listen", pending: null });
  return speak(session, book.pin, { step: "pin", attempts: session.attempts }, { listen: "pin" });
}

function checkPin(session: Session, pin: string): Turn {
  const user = userOf(session);
  const book = lines(session.lang);
  if (!user || !session.pending?.amount) return speak(session, book.whatNow, { step: "listen", pending: null });
  if (pin !== user.pin) {
    const attempts = session.attempts + 1;
    if (attempts >= 3) return speak(session, book.pinBlocked, { attempts, step: "listen", pending: null, payBlocked: true });
    return speak(session, book.pinWrong(3 - attempts), { attempts, step: "pin" }, { listen: "pin" });
  }
  const amount = session.pending.amount;
  if (amount > session.balance || session.spentToday + amount > LIMIT_DAY) return askPin(session);
  const balance = session.balance - amount;
  const what = labelOf(session);
  const purpose = purposeOf(session);
  const id = "S" + Date.now().toString().slice(-7);
  const say = book.paid(amount, what, balance, id);
  const receipt: Receipt = {
    id,
    title: purpose,
    detail: detailOf(session, user),
    amount,
    balance,
    purpose,
    phone: user.phone,
    at: new Date().toISOString(),
    kind: "pay",
  };
  return speak(
    session,
    say,
    { balance, spentToday: session.spentToday + amount, step: "listen", pending: null, attempts: 0, payBlocked: false },
    { receipt },
  );
}

function purposeOf(session: Session): string {
  const user = userOf(session);
  const pending = session.pending;
  if (!user || !pending) return "Payment";
  if (pending.kind === "bill" && pending.billId) {
    const names = { electricity: "Electricity bill", gas: "Gas bill", water: "Water bill", dth: "DTH bill" };
    return names[pending.billId];
  }
  if (pending.kind === "recharge") return "Mobile recharge";
  const payee = user.payees.find((p) => p.id === pending.payeeId);
  return payee ? `Sent to ${payee.name}` : "Money sent";
}

function detailOf(session: Session, user: User): string {
  const pending = session.pending;
  if (pending?.kind === "bill" && pending.billId) return `Due ${user.bills[pending.billId].due}`;
  if (pending?.kind === "recharge") return "Talk time on this mobile";
  if (pending?.kind === "transfer") {
    const payee = user.payees.find((p) => p.id === pending.payeeId);
    return payee ? payee.name : "Saved person";
  }
  return "Payment";
}

function labelOf(session: Session): string {
  const user = userOf(session);
  const pending = session.pending;
  if (!user || !pending) return "payment";
  if (pending.kind === "bill" && pending.billId) return user.bills[pending.billId].speak[session.lang];
  if (pending.kind === "recharge") return session.lang === "mr" ? "recharge" : "recharge";
  const payee = user.payees.find((p) => p.id === pending.payeeId);
  return payee ? payee.name : "transfer";
}

function upcomingText(user: User, lang: Lang): string {
  return (Object.keys(user.bills) as BillId[])
    .map((id) => {
      const bill = user.bills[id];
      return `${bill.speak[lang]} ${bill.amount} rupaye, ${bill.due}`;
    })
    .join(". ");
}

function amountAsk(lang: Lang): string {
  if (lang === "mr") return "Kiti rupaye?";
  if (lang === "ta") return "Evvalavu rupaye?";
  if (lang === "en") return "How many rupees?";
  return "Kitne rupaye?";
}

function findPayee(user: User, text: string) {
  const t = text.toLowerCase();
  return user.payees.find((p) => t.includes(p.name.split(" ")[0].toLowerCase()) || t.includes(p.phone.slice(-4)));
}
