export type Lang = "hi" | "mr" | "ta" | "en";
export type UserId = "sunita" | "ganesh";
export type BillId = "electricity" | "gas" | "water" | "dth";

export type Bill = {
  id: BillId;
  amount: number;
  due: string;
  speak: Record<Lang, string>;
};

export type Payee = { id: string; name: string; phone: string };

export type User = {
  id: string;
  name: string;
  phone: string;
  pin: string;
  lang: Lang;
  balance: number;
  usual: BillId;
  bills: Record<BillId, Bill>;
  payees: Payee[];
};

export type Registered = {
  id: string;
  phone: string;
  pin: string;
  name: string;
  balance: number;
  spentToday: number;
  day: string;
};

const sunitaBills: Record<BillId, Bill> = {
  electricity: { id: "electricity", amount: 1240, due: "5 December", speak: { hi: "bijli bill", mr: "light bill", ta: "current bill", en: "electricity bill" } },
  gas: { id: "gas", amount: 900, due: "Friday", speak: { hi: "gas bill", mr: "gas bill", ta: "gas bill", en: "gas bill" } },
  water: { id: "water", amount: 340, due: "12 December", speak: { hi: "paani ka bill", mr: "pani bill", ta: "thanni bill", en: "water bill" } },
  dth: { id: "dth", amount: 350, due: "18 December", speak: { hi: "DTH bill", mr: "DTH bill", ta: "DTH bill", en: "DTH bill" } },
};

const ganeshBills: Record<BillId, Bill> = {
  electricity: { id: "electricity", amount: 980, due: "8 December", speak: { hi: "bijli bill", mr: "light bill", ta: "current bill", en: "electricity bill" } },
  gas: { id: "gas", amount: 900, due: "Friday", speak: { hi: "gas bill", mr: "gas bill", ta: "gas bill", en: "gas bill" } },
  water: { id: "water", amount: 210, due: "15 December", speak: { hi: "paani ka bill", mr: "pani bill", ta: "thanni bill", en: "water bill" } },
  dth: { id: "dth", amount: 299, due: "20 December", speak: { hi: "DTH bill", mr: "DTH bill", ta: "DTH bill", en: "DTH bill" } },
};

export const USERS: Record<UserId, User> = {
  sunita: {
    id: "sunita",
    name: "Sunita",
    phone: "9811111110",
    pin: "1234",
    lang: "hi",
    balance: 2000,
    usual: "electricity",
    bills: sunitaBills,
    payees: [{ id: "ramesh", name: "Ramesh Kumar", phone: "9898989810" }],
  },
  ganesh: {
    id: "ganesh",
    name: "Ganesh",
    phone: "9822222220",
    pin: "5678",
    lang: "mr",
    balance: 2000,
    usual: "gas",
    bills: ganeshBills,
    payees: [{ id: "asha", name: "Asha Patil", phone: "9876501234" }],
  },
};

export const SAATHI_NUMBER = process.env.NEXT_PUBLIC_SAATHI_NUMBER || "912269988776";

const liveUsers = new Map<string, User>();

export function rememberUser(user: User) {
  liveUsers.set(user.id, user);
}

export function findUser(id: string | null | undefined): User | null {
  if (!id || id === "unknown") return null;
  return liveUsers.get(id) || USERS[id as UserId] || null;
}

export function seeds(day: string): Registered[] {
  return (["sunita", "ganesh"] as UserId[]).map((id) => ({
    id,
    phone: USERS[id].phone,
    pin: USERS[id].pin,
    name: USERS[id].name,
    balance: USERS[id].balance,
    spentToday: 0,
    day,
  }));
}

export const LIMIT_ONCE = 2000;
export const LIMIT_DAY = 5000;

export function inr(amount: number): string {
  return "₹" + amount.toLocaleString("en-IN");
}

export function phoneTail(value: string): string {
  return value.replace(/\D/g, "").slice(-10);
}

export function userIdFromPhone(from: string, extras?: Partial<Record<UserId, string>>): UserId | "unknown" {
  const tail = phoneTail(from);
  if (!tail) return "unknown";
  const sunita = phoneTail(extras?.sunita || USERS.sunita.phone);
  const ganesh = phoneTail(extras?.ganesh || USERS.ganesh.phone);
  if (tail === sunita || tail === phoneTail(USERS.sunita.phone)) return "sunita";
  if (tail === ganesh || tail === phoneTail(USERS.ganesh.phone)) return "ganesh";
  return "unknown";
}

export function accountUser(account: Pick<Registered, "id" | "phone" | "pin" | "name" | "balance">): User {
  return {
    id: account.id,
    name: account.name.trim(),
    phone: phoneTail(account.phone),
    pin: account.pin,
    lang: "hi",
    balance: account.balance,
    usual: "electricity",
    bills: sunitaBills,
    payees: [{ id: "ramesh", name: "Ramesh Kumar", phone: "9898989810" }],
  };
}

export function customerPhone(fields: { from?: string | null; to?: string | null; direction?: string | null }): string {
  const direction = (fields.direction || "").toLowerCase();
  if (direction === "outbound") return fields.to || fields.from || "";
  return fields.from || "";
}
