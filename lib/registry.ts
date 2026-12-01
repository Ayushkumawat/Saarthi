import { mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { USERS, phoneTail } from "./data";

export type SavedCaller = { name: string; phone: string; balance: number };

const memory = globalThis as unknown as { __saathiCallers?: Map<string, SavedCaller> };

function store(): Map<string, SavedCaller> {
  if (!memory.__saathiCallers) memory.__saathiCallers = new Map();
  return memory.__saathiCallers;
}

function files(): string[] {
  return [path.join(process.cwd(), ".data", "registry.json"), path.join("/tmp", "saathi-registry.json")];
}

function readFiles(): SavedCaller[] {
  const rows: SavedCaller[] = [];
  for (const file of files()) {
    try {
      const parsed = JSON.parse(readFileSync(file, "utf8")) as SavedCaller[];
      if (Array.isArray(parsed)) rows.push(...parsed);
    } catch {
      /* this path is not writable yet */
    }
  }
  return rows;
}

function writeFiles(rows: SavedCaller[]) {
  const body = JSON.stringify(rows);
  for (const file of files()) {
    try {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body);
    } catch {
      /* the deployment filesystem may be read-only */
    }
  }
}

export function rememberCaller(input: SavedCaller) {
  const phone = phoneTail(input.phone);
  const name = input.name.trim().replace(/\s+/g, " ");
  if (phone.length !== 10 || name.length < 2) return;
  const row = { name, phone, balance: Number.isFinite(input.balance) ? input.balance : 2000 };
  const next = new Map<string, SavedCaller>();
  for (const item of readFiles()) {
    const tail = phoneTail(item.phone);
    if (tail.length === 10 && item.name) next.set(tail, { name: item.name, phone: tail, balance: item.balance });
  }
  for (const [key, value] of store()) next.set(key, value);
  next.set(phone, row);
  store().clear();
  for (const [key, value] of next) store().set(key, value);
  writeFiles([...next.values()]);
}

export function resolveCaller(
  phone: string,
  hint?: { name?: string | null; phone?: string | null; balance?: string | null },
): SavedCaller | null {
  const known = findCaller(phone) || findCaller(hint?.phone || "");
  if (known) return known;
  const name = (hint?.name || "").trim();
  const tail = phoneTail(hint?.phone || phone);
  if (name.length < 2 || tail.length !== 10) return null;
  const balance = Number(hint?.balance || 2000);
  return { name, phone: tail, balance: Number.isFinite(balance) ? balance : 2000 };
}

export function findCaller(phone: string): SavedCaller | null {
  const tail = phoneTail(phone);
  if (tail.length !== 10) return null;
  const saved = store().get(tail) || readFiles().find((item) => phoneTail(item.phone) === tail);
  if (saved?.name) return { name: saved.name, phone: tail, balance: saved.balance };
  for (const user of Object.values(USERS)) {
    if (phoneTail(user.phone) === tail) return { name: user.name, phone: tail, balance: user.balance };
  }
  return null;
}
