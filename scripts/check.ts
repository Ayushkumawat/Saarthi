import { hear, keypad, parseAmount, startCall } from "../lib/engine";

function must(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

must(parseAmount("do sau ninyanve") === 299, "299");
must(parseAmount("ek hazaar do sau chalis") === 1240, "1240");

let turn = startCall({ userId: "sunita", kind: "in", balance: 2000, spentToday: 0 });
must(turn.say.includes("Namaste Sunita"), "greet");
turn = hear(turn.session, "bijli ka bill bharna hai");
must(turn.say.split("1240").length - 1 >= 2, "read twice");
must(turn.session.step === "confirm", "confirm");
turn = hear(turn.session, "haan");
must(turn.listen === "pin", "pin");
turn = keypad(turn.session, "0000");
must(turn.say.toLowerCase().includes("galat") || turn.say.toLowerCase().includes("wrong"), "wrong pin");
turn = keypad(turn.session, "1234");
must(turn.session.balance === 760, "paid");
must(turn.receipt?.amount === 1240, "receipt");

turn = hear(turn.session, "gas bill bhar do");
must(turn.session.step === "confirm", "gas confirm");
turn = hear(turn.session, "haan");
must(turn.say.includes("140") || turn.say.includes("chahiye") || turn.say.includes("more"), "short");

turn = startCall({ userId: "unknown", kind: "in" });
must(turn.end && turn.say.toLowerCase().includes("register"), "unknown");

turn = startCall({ userId: "ganesh", kind: "reminder", balance: 2000, spentToday: 0 });
must(turn.say.includes("900") && turn.session.lang === "mr", "reminder");
turn = hear(turn.session, "ho");
must(turn.listen === "pin", "reminder pin");

turn = startCall({ userId: "sunita", kind: "in", balance: 2000, spentToday: 0 });
turn = hear(turn.session, "mera recharge kar do 299 ka");
must(turn.say.includes("299"), "recharge");
turn = hear(turn.session, "nahi");
must(turn.session.step === "listen", "cancel");

turn = hear(turn.session, "Ramesh ko 500 bhejo");
must(turn.say.includes("Ramesh Kumar"), "payee");
turn = hear(turn.session, "ruko");
turn = hear(turn.session, "cricket ka score");
must(turn.say.toLowerCase().includes("nahi kar"), "unsupported");
turn = hear(turn.session, "kal school jaana hai");
must(turn.session.step === "unrelated", "unrelated");

turn = startCall({ userId: "sunita", kind: "in", balance: 2000, spentToday: 0 });
turn = hear(turn.session, "please mera bijli bill pay kar do");
must(turn.session.lang === "hi", "hinglish stays hindi");
must(turn.say.toLowerCase().includes("phir se"), "hinglish confirm");

turn = startCall({ userId: "sunita", kind: "in", balance: 2000, spentToday: 0 });
turn = hear(turn.session, "bijli ka bill, pay the electricity bill");
must(turn.session.lang === "en", "mid-sentence switch");
must(turn.say.toLowerCase().includes("say it again"), "english confirm");

let misses = startCall({ userId: "sunita", kind: "in" });
misses = hear(misses.session, "");
misses = hear(misses.session, "");
must(misses.session.offerKeypad, "keypad offer");
misses = hear(misses.session, "");
must(misses.end, "third miss ends");

console.log("saathi checks passed");
