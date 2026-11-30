import type { Lang } from "./data";

export type Lines = {
  greet: (name: string) => string;
  unknown: string;
  whatNow: string;
  again: string;
  noise: string;
  later: string;
  which: string;
  howMuch: string;
  who: (names: string) => string;
  pin: string;
  pinOnly: string;
  pinWrong: (left: number) => string;
  pinBlocked: string;
  paid: (amount: number, what: string, balance: number, txn: string) => string;
  confirmBill: (what: string, amount: number, due: string, twice: boolean) => string;
  confirmRecharge: (amount: number, twice: boolean) => string;
  confirmSend: (name: string, amount: number, twice: boolean) => string;
  usual: (what: string, amount: number, due: string, twice: boolean) => string;
  balance: (amount: number) => string;
  upcoming: (text: string) => string;
  cannot: string;
  canDo: string;
  unrelated: string;
  stopped: string;
  short: (balance: number, need: number) => string;
  limitOnce: string;
  limitDay: string;
  noPayee: (names: string) => string;
  human: string;
  reminder: (name: string, amount: number) => string;
  yesNo: string;
  goodbye: string;
};

const hi: Lines = {
  greet: (name) => `Namaste ${name} ji, main Saathi hoon. Aaj kya karna hai?`,
  unknown: "Yeh number register nahi hai. Ek baar apna mobile number aur 4 digit PIN save karvaiye, wallet mein paise jodiye, phir is number par call kijiye.",
  whatNow: "Aaj kya karna hai?",
  again: "Mujhe awaaz nahi aayi, kripya phir boliye.",
  noise: "Aas-paas shor hai, phone ke paas aur dheere boliye. Ya keypad dabaiye: 1 bijli, 2 gas, 3 paani, 4 recharge, 5 paise bhejna.",
  later: "Main thodi der baad call karungi.",
  which: "Kaunsa bill, bijli, gas ya paani?",
  howMuch: "Kitne ka recharge?",
  who: (names) => `Kisko bhejna hai? ${names}.`,
  pin: "Apna 4-digit PIN keypad par dabaiye.",
  pinOnly: "PIN keypad par dabaiye. Boliye mat.",
  pinWrong: (left) => `PIN galat hai. Phir se keypad par dabaiye. ${left} baar bache hain.`,
  pinBlocked: "Teen baar galat PIN. Is call par bhugtan band hai.",
  paid: (amount, what, balance, txn) => `Bhugtan ho gaya. ${amount} rupaye ${what} ke liye. Aapka balance ${balance} rupaye hai. Receipt ${txn}. Kuch aur kaam hai?`,
  confirmBill: (what, amount, due, twice) => `Aapka ${what} ${amount} rupaye hai, ${due} tak.${twice ? ` ${amount} rupaye.` : ""} Abhi bharein?`,
  confirmRecharge: (amount, twice) => `${amount} rupaye ka recharge.${twice ? ` ${amount} rupaye.` : ""} Karun?`,
  confirmSend: (name, amount, twice) => `${name} ko ${amount} rupaye bhejne hain.${twice ? ` ${amount} rupaye.` : ""} Sahi hai?`,
  usual: (what, amount, due, twice) => `Pichli baar jaise, ${what} ${amount} rupaye, ${due} tak.${twice ? ` ${amount} rupaye.` : ""} Abhi bharein?`,
  balance: (amount) => `Aapka balance ${amount} rupaye hai.`,
  upcoming: (text) => `Aane wale bill: ${text}.`,
  cannot: "Yeh main abhi nahi kar sakti.",
  canDo: "Main bijli, gas, paani ya DTH ka bill bhar sakti hoon, mobile recharge kar sakti hoon, save kiye hue vyakti ko paise bhej sakti hoon, balance bata sakti hoon.",
  unrelated: "Main bill aur paise ke kaam karti hoon. Kya aap bhugtan karna chahte hain?",
  stopped: "Theek hai, rok diya. Aaj kya karna hai?",
  short: (balance, need) => `Aapka balance ${balance} rupaye hai. ${need} rupaye aur chahiye. Wallet mein paise jodne ke baad call kijiye.`,
  limitOnce: "Ek baar mein 2000 rupaye tak. Chhoti rashi boliye.",
  limitDay: "Aaj ka limit 5000 rupaye hai. Aaj itna aur nahi bhej sakti.",
  noPayee: (names) => `Yeh naam meri list mein nahi hai. Main ${names} ko bhej sakti hoon.`,
  human: "Main aapka sandesh note kar leti hoon. Koi vyakti aapko call karega. Aaj kya karna hai?",
  reminder: (name, amount) => `Namaste ${name} ji. Aapka gas bill ${amount} rupaye Friday ko due hai. Bharun?`,
  yesNo: "Haan ya nahi?",
  goodbye: "Dhanyavaad. Namaste.",
};

const mr: Lines = {
  greet: (name) => `Namaskar ${name} ji, mi Saathi aahe. Aaj kay karaycha aahe?`,
  unknown: "Ha number register nahi aahe. Ekda mobile number ani 4 ankach PIN theva, wallet madhe paise taka, mag ya number la call kara.",
  whatNow: "Aaj kay karaycha aahe?",
  again: "Mala aikayla aala nahi, punha sanga.",
  noise: "Aaspaas awaaz aahe. Phone javal theva ani halka bola. Kimva keypad: 1 light, 2 gas, 3 pani, 4 recharge, 5 paise.",
  later: "Mi thodya velane call karte.",
  which: "Kontu bill, light, gas ki pani?",
  howMuch: "Kiti rupayancha recharge?",
  who: (names) => `Kona la pathvaycha aahe? ${names}.`,
  pin: "Tumcha 4 ankach PIN keypad var dabava.",
  pinOnly: "PIN keypad var dabava. Bolo naka.",
  pinWrong: (left) => `PIN chukicha aahe. Punha keypad var dabava. ${left} vela urale ahet.`,
  pinBlocked: "Teen vela chukicha PIN. Ya call var bhugtan band aahe.",
  paid: (amount, what, balance, txn) => `Paisa bharla. ${amount} rupaye ${what} sathi. Tumcha balance ${balance} rupaye aahe. Receipt ${txn}. Ajun kahi kaam aahe ka?`,
  confirmBill: (what, amount, due, twice) => `Tumcha ${what} ${amount} rupaye aahe, ${due} paryant.${twice ? ` ${amount} rupaye.` : ""} Aata bharu?`,
  confirmRecharge: (amount, twice) => `${amount} rupayancha recharge.${twice ? ` ${amount} rupaye.` : ""} Karu?`,
  confirmSend: (name, amount, twice) => `${name} la ${amount} rupaye pathvayche aahet.${twice ? ` ${amount} rupaye.` : ""} Barobar aahe?`,
  usual: (what, amount, due, twice) => `Magchya velesarakhe, ${what} ${amount} rupaye, ${due} paryant.${twice ? ` ${amount} rupaye.` : ""} Aata bharu?`,
  balance: (amount) => `Tumcha balance ${amount} rupaye aahe.`,
  upcoming: (text) => `Yenare bill: ${text}.`,
  cannot: "He mi aata karu shakat nahi.",
  canDo: "Mi light, gas, pani ki DTH bill bharte, recharge karte, save kelelya manala paise pathavte, balance sangte.",
  unrelated: "Mi bill ani paise yanchi madat karte. Tumhala bhugtan karaycha aahe ka?",
  stopped: "Thik aahe, thambavla. Aaj kay karaycha aahe?",
  short: (balance, need) => `Tumcha balance ${balance} rupaye aahe. ${need} rupaye kami padtat. Wallet madhe paise takun parat call kara.`,
  limitOnce: "Ekda 2000 rupaye paryant. Kami rakkam sanga.",
  limitDay: "Aajchi marvada 5000 rupaye aahe. Aaj itke paise nahi pathavu shakat.",
  noPayee: (names) => `He naav majhya list madhe nahi. Mi ${names} la pathavu shakte.`,
  human: "Mi tumcha sandesh lihun thevte. Koni tari tumhala call karnar. Aaj kay karaycha aahe?",
  reminder: (name, amount) => `Namaskar ${name} ji. Tumcha gas bill ${amount} rupaye Friday la due aahe. Bharu?`,
  yesNo: "Ho ka nako?",
  goodbye: "Dhanyavaad. Namaskar.",
};

const ta: Lines = {
  ...hi,
  greet: (name) => `Vanakkam ${name}. Naan Saathi. Innaiku enna venum?`,
  unknown: "Indha number register aagala. Oru thadava mobile number um 4-digit PIN um vechu, wallet la panam podunga, apram indha number ku call pannunga.",
  whatNow: "Innaiku enna venum?",
  again: "Enakku kevkala. Thirumba sollunga.",
  noise: "Saththam adhigam. Phone kitta medhuva pesunga. Illana keypad: 1 current, 2 gas, 3 thanni, 4 recharge, 5 panam.",
  later: "Konjam neram kazhichu naan call pannuren.",
  which: "Endha bill, current, gas, thanni?",
  howMuch: "Evvalavu recharge?",
  who: (names) => `Yaarukku anuppurathu? ${names}.`,
  pin: "Unga 4-digit PIN keypad la press pannunga.",
  pinOnly: "PIN keypad la dhaan. Pesadheenga.",
  pinWrong: (left) => `PIN thappu. Thirumba keypad la podunga. Innum ${left} thadava.`,
  pinBlocked: "Moonu thadava thappu PIN. Indha call la payment mudiyathu.",
  paid: (amount, what, balance, txn) => `Payment aayiduchi. ${amount} rupaye ${what}. Balance ${balance} rupaye. Receipt ${txn}. Vera edhavathu venuma?`,
  confirmBill: (what, amount, due, twice) => `Unga ${what} ${amount} rupaye, ${due} varai.${twice ? ` ${amount} rupaye.` : ""} Ippove pay pannattuma?`,
  confirmRecharge: (amount, twice) => `${amount} rupaye recharge.${twice ? ` ${amount} rupaye.` : ""} Pannattuma?`,
  confirmSend: (name, amount, twice) => `${name} kitta ${amount} rupaye anuppurathu.${twice ? ` ${amount} rupaye.` : ""} Sariya?`,
  usual: (what, amount, due, twice) => `Kadandha maadhari, ${what} ${amount} rupaye, ${due} varai.${twice ? ` ${amount} rupaye.` : ""} Ippove pay pannattuma?`,
  balance: (amount) => `Unga balance ${amount} rupaye.`,
  upcoming: (text) => `Varugira bill: ${text}.`,
  cannot: "Idha naan ippo panna mudiyathu.",
  canDo: "Naan current, gas, thanni, DTH bill, recharge, save panna manasarku panam, balance solluven.",
  unrelated: "Naan bill um panamum dhaan. Payment panna venuma?",
  stopped: "Sari, nirutten. Innaiku enna venum?",
  short: (balance, need) => `Balance ${balance} rupaye. Innum ${need} rupaye venum. Wallet la poditu call pannunga.`,
  limitOnce: "Oru thadava 2000 rupaye varai.",
  limitDay: "Innaiku limit 5000 rupaye. Inime anuppa mudiyathu.",
  noPayee: (names) => `Indha peyar list la illa. Naan ${names} kitta anuppuven.`,
  human: "Unga message note pannuren. Oru aal call pannuvaanga. Innaiku enna venum?",
  reminder: (name, amount) => `Vanakkam ${name}. Unga gas bill ${amount} rupaye Friday ku due. Pay pannattuma?`,
  yesNo: "Aam aa illai ya?",
  goodbye: "Nandri. Vanakkam.",
};

const en: Lines = {
  ...hi,
  greet: (name) => `Namaste ${name} ji. I am Saathi. What should we do today?`,
  unknown: "This number is not registered. Save your mobile number and a 4 digit PIN once, add money to the wallet, then call this number.",
  whatNow: "What should we do today?",
  again: "I did not hear you. Please say it again.",
  noise: "It is noisy around you. Come closer and speak softly. Or press 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.",
  later: "I will call you again in a little while.",
  which: "Which bill: electricity, gas, or water?",
  howMuch: "Recharge for how much?",
  who: (names) => `Who should I send it to? ${names}.`,
  pin: "Enter your 4 digit PIN on the keypad.",
  pinOnly: "Enter the PIN on the keypad. Do not say it.",
  pinWrong: (left) => `That PIN is wrong. Try the keypad again. ${left} tries left.`,
  pinBlocked: "Three wrong PINs. Payment is blocked on this call.",
  paid: (amount, what, balance, txn) => `Payment done. ${amount} rupees for the ${what}. Your balance is ${balance} rupees. Receipt ${txn}. Anything else?`,
  confirmBill: (what, amount, due, twice) => `Your ${what} is ${amount} rupees, due ${due}.${twice ? ` ${amount} rupees.` : ""} Pay now?`,
  confirmRecharge: (amount, twice) => `Recharge for ${amount} rupees.${twice ? ` ${amount} rupees.` : ""} Shall I do it?`,
  confirmSend: (name, amount, twice) => `Send ${amount} rupees to ${name}.${twice ? ` ${amount} rupees.` : ""} Is that right?`,
  usual: (what, amount, due, twice) => `Same as last time, the ${what} is ${amount} rupees, due ${due}.${twice ? ` ${amount} rupees.` : ""} Pay now?`,
  balance: (amount) => `Your balance is ${amount} rupees.`,
  upcoming: (text) => `Upcoming bills: ${text}.`,
  cannot: "I cannot do that yet.",
  canDo: "I can pay electricity, gas, water or DTH, recharge a mobile, send money to a saved person, or tell you the balance.",
  unrelated: "I help with bills and payments. Do you want to make a payment?",
  stopped: "Okay, I have stopped that. What should we do today?",
  short: (balance, need) => `Your balance is ${balance} rupees. You need ${need} rupees more. Add money to the wallet and call again.`,
  limitOnce: "The most in one payment is 2000 rupees. Say a smaller amount.",
  limitDay: "Today's limit is 5000 rupees. I cannot send more today.",
  noPayee: (names) => `That name is not on my list. I can send to ${names}.`,
  human: "I have noted your message. A person will call you back. What should we do today?",
  reminder: (name, amount) => `Namaste ${name} ji. Your gas bill of ${amount} rupees is due Friday. Shall I pay it?`,
  yesNo: "Yes or no?",
  goodbye: "Thank you. Namaste.",
};

const BOOKS: Record<Lang, Lines> = { hi, mr, ta, en };

export function lines(lang: Lang): Lines {
  return BOOKS[lang] ?? hi;
}
