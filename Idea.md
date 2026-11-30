#The Idea
The problem
In many Indian households, bills (electricity, gas, water, DTH, mobile recharge) are a monthly source of stress. People forget due dates, can't read bill details in English, or find payment apps confusing. The result is late fees, disconnected connections, and bills paid by a neighbour, a grandchild or a stranger at a shop.

Who has it, where and how often
The people affected are elders, small shopkeepers, domestic workers, migrant workers, and low-literacy households. They face it at home or at their shop, in towns and villages, and in the cities where family members live far away. It happens every month, several times over: one household may handle an electricity bill, a gas cylinder, water, a recharge and a DTH payment. Missing any one of them means a penalty or a cut-off. Most of these people use a basic phone or a smartphone only for calls, so app-based solutions don't reach them.

The voice-first product
Saathi is a payment assistant reached by calling one phone number. There's nothing to install. Register once with a mobile number and a 4-digit PIN, then top up the Saathi wallet (provided through a licensed payments partner).

Call the number from the registered phone. Saathi recognises the caller and greets them in their language (Hindi, Marathi and others, including mixed speech). Say what you need: "Bijli ka bill bharna hai," "Recharge my phone for ₹299," or "Send ₹500 to 98xxxxxx10."
Saathi fetches the bill through Bharat Connect (BBPS) and reads it out: "Your electricity bill is ₹1,240, due on 5 December. Pay now?"

Confirm safely. The caller says "yes" and enters their PIN on the keypad, so it is never spoken aloud. For money transfers, Saathi reads back the recipient's name before sending.
Receive an SMS receipt for every payment. Reminders: Saathi remembers saved bills, frequent payees and usual payment dates. A few days before each due date, it calls or sends a WhatsApp message: "Your gas bill of ₹900 is due Friday. Should I pay it?" One word, "yes," is enough. Safeguards include caller recognition by registered number, a keypad PIN, spoken read-back of every amount and recipient, daily limits, and an SMS alert for each transaction.

Why voice comes first
Everyone can make a phone call. People who are uncomfortable with payment apps still speak on the phone every day. The number works on any phone, including a basic one with no data. Language and literacy - Speaking "bijli ka bill" in your own words is easier than finding the right option in a menu in a second language. Saathi also reads out the amounts, so no one has to read a bill.

#The prompt
Build a working web prototype of "Saathi", a voice-first bill-payment assistant that users reach by phone call. A real phone line isn't possible in a prototype, so simulate the call in the browser: a phone-style screen with a "Call Saathi" button, live captions, a large mic indicator, and an on-screen numeric keypad for PIN entry. Everything Saathi says is spoken aloud (text-to-speech) and shown as captions. Use mock data and a mock wallet. No real payments.

This will be used by Elders, shopkeepers, domestic and migrant workers, and low-literacy households in India. They speak Hindi, Marathi, Tamil and mixed Hindi-English, with strong regional accents and short informal sentences, e.g. "bijli ka bill bharna hai", "mera recharge kar do 299 ka".

Two pre-registered users: Sunita (Hindi) and Ganesh (Marathi). Each has a registered number, a 4-digit PIN, a ₹2,000 wallet balance, saved billers (electricity with consumer number, LPG, water, DTH, mobile), saved payees (name and number), and a preferred language. A "Call from: [number]" dropdown simulates caller recognition. An "unknown number" option makes Saathi say the number isn't registered and explain how to register.

The voice Flow:
Saathi recognises the number and greets in the saved language: "Namaste Sunita ji, main Saathi hoon. Aaj kya karna hai?"
The user states an intent. Supported intents: pay a bill (electricity, gas, water, DTH), mobile recharge, send money, check balance, list upcoming bills, repeat, and talk to a human.
If a detail is missing, ask one question at a time: "Kaunsa bill, bijli, gas ya paani?" or "Kitne ka recharge?"
Fetch the bill from a mock BBPS JSON file (amount, due date, consumer name) and read it back: "Aapka bijli bill ₹1,240 hai, 5 December tak. Abhi bharein?"
Accept yes/no in all languages (haan, ho, ho jaye, hoy / nahi, nako, illai). On yes: "Apna 4-digit PIN keypad par dabaiye." The PIN is entered only on the keypad, shown as dots, never spoken or captioned. Three wrong attempts block payment for that call.
Deduct from the wallet and say: "Bhugtan ho gaya. ₹1,240 bijli bill ke liye. Aapka balance ₹760 hai." Show an SMS-style receipt card with a transaction ID.
For money transfers, read back the recipient's name from a mock list before the PIN: "Ramesh Kumar ko ₹500 bhejne hain, sahi hai?"
End with "Kuch aur kaam hai?" and then "Dhanyavaad. Namaste."
A "Trigger reminder call" button makes Saathi call the user: "Namaste, aapka gas bill ₹900 Friday ko due hai. Bharun?" A "haan" leads straight to the PIN step.

Memory: Per user, remember billers, payees, usual payment dates and language in local storage. Offer saved options first: "Pichli baar jaise, bijli bill bharun?"
Safeguards: Per-transfer limit ₹2,000 and daily limit ₹5,000. No payment without the PIN. Amounts above ₹1,000 are read back twice. Every payment produces an SMS-style alert card.

Use browser speech recognition with hi-IN, mr-IN, ta-IN and en-IN. Try the user's saved language first, and retry the others when confidence is low. Treat mixed-language speech as normal, and match intents by meaning across languages (bijli, vij, light bill and electricity all mean electricity; "paise bhejo" and "pathva" mean send money). Reply in the user's most recent language and switch if they switch. Convert spoken numbers in any of these languages into digits ("do sau ninyanve" becomes 299).

things to remember - Silence for 5 seconds or if misheard (probably unrelated to the talk or payments) "Mujhe awaaz nahi aayi, kripya phir boliye." After three tries: "Main thodi der baad call karungi," then end the call.
Low confidence or unclear speech: never guess on money. Repeat what it understood and ask for confirmation: "Aapne ₹299 kaha, sahi hai?"
Noise: after repeated low confidence, say "Aas-paas shor hai, phone ke paas aur dheere boliye." Then offer keypad fallback: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.
Wrong or misheard input: at any time the user can say "nahi", "ruko" or "cancel" to stop and return to the main prompt.
Unsupported request: "Yeh main abhi nahi kar sakti," followed by a short list of what Saathi can do.
Insufficient balance: state the balance and the shortfall, then suggest adding money.
Accents: accept variant spellings and common mispronunciations, and log low-confidence transcripts to the debug panel.

If user asks something else unrealted to qurey politely ask them if they want to make a payment if they dont agree then hangup, 


#The Impact
Elders, shopkeepers and low-literacy households who pay 4 to 5 bills a month. In a pilot of 1 lakh users, that is about 48 lakh bill payments a year.

Today they ask a neighbour or visit a shop, forget due dates, or avoid UPI out of fear. With Saathi they call one number and say "bijli ka bill bharna hai," hear the amount, enter a keypad PIN, and get an SMS receipt. Saathi calls first before due dates.

A built-in safety cap: payments come out of a pre-loaded wallet, so one call can never spend more than the balance (for example ₹2,000 to ₹5,000). Digital-arrest victims lose lakhs or crores from bank accounts. Saathi caps the exposure at a small, chosen amount. A scammer who gets the elder on the line can't drain savings through Saathi.

Today's Problem -
Government messaging today (caller tunes, ads, awareness campaigns) tells elders to fear fraud but doesn't give them a safe way to pay. UPI fraud has gone from 4.07 lakh cases worth ₹242 crore in 2021-22 to 12.64 lakh cases worth ₹981 crore in 2024-25, with another 10.64 lakh cases (₹805 crore) reported by November 2025. One in five UPI users has faced fraud in three years, and 51% didn't file a complaint, so the real figure is higher. Recovery is weak: Mumbai recovered or froze only about ₹110 crore of ₹1,031 crore lost in 2025. The people hit hardest are seniors, 149 million Indians aged 60+ in 2022, a group projected to reach 230 million by 2036. 

Link to government awareness: awareness ads can end with "call this number to pay safely," turning a warning into an action. Saathi's own spoken warnings, such as reading back every new recipient's name, would work as a daily awareness message.

How we'd know it worked (pilot targets)
Money protected (estimate): average loss per UPI fraud case is about ₹7,800 (₹981 crore ÷ 12.64 lakh cases). If 1 in 5 users faces fraud over three years (about 6,700 of 1 lakh users per year) and Saathi halves that, about 3,300 fewer victims saves roughly ₹2.6 crore a year.
On-time bills: at least 85% paid before the due date.
Reminder conversion: at least 50% of reminder calls lead to a payment within 24 hours.
Unassisted completion: at least 70% of calls finish without a human.
Safety: disputed or wrong-recipient payments under 0.5%, and zero losses above the wallet cap.
Confidence: at least 80% of surveyed elders say they feel safe paying.

If we scaled even 1% of India's 149 million seniors is about 15 lakh users.

Main risk are - Misheard amount or one scam involving Saathi could end an elder's confidence. A scammer could also coach a victim to call Saathi and pay them. We reduce this with spoken recipient read-back, extra checks and a cooling-off for new payees, low limits, SMS alerts and human support.