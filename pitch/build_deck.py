"""Saathi pitch deck. Text-first slides for the submission PDF.

Run from the project root:
    python pitch/build_deck.py
"""

from __future__ import annotations

from reportlab.lib.colors import Color, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

pdfmetrics.registerFont(TTFont("Body", r"C:\Windows\Fonts\segoeui.ttf"))
pdfmetrics.registerFont(TTFont("BodySemibold", r"C:\Windows\Fonts\seguisb.ttf"))
pdfmetrics.registerFont(TTFont("BodyBold", r"C:\Windows\Fonts\segoeuib.ttf"))

OUT = r"c:\Users\ayuku\Desktop\Saathi\Saathi-pitch-deck.pdf"

W, H = 960, 540
LEFT = 52
RIGHT = 908
CONTENT_W = RIGHT - LEFT
BOTTOM = 36

PAPER = Color(0.957, 0.937, 0.902)
INK = Color(0.102, 0.094, 0.078)
GREEN = Color(0.106, 0.369, 0.271)
GREEN_DEEP = Color(0.071, 0.141, 0.110)
CREAM = Color(0.965, 0.953, 0.925)
SAFFRON = Color(0.769, 0.384, 0.176)
MUTED = Color(0.365, 0.333, 0.286)
CARD = Color(0.988, 0.976, 0.953)
LINE = Color(0.855, 0.816, 0.753)
SOFT = Color(0.925, 0.898, 0.855)


def wrap(text: str, font: str, size: float, width: float) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = word if not current else f"{current} {word}"
        if pdfmetrics.stringWidth(trial, font, size) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


class Deck:
    def __init__(self) -> None:
        self.c = canvas.Canvas(OUT, pagesize=(W, H))
        self.c.setTitle("Saathi — call one number to pay a bill")
        self.c.setAuthor("Saathi")
        self.c.setSubject(
            "Pitch deck: problem, who it is for, the phone prototype, dependencies, and launch."
        )
        self.page = 0
        self.total = 14

    def finish(self) -> None:
        self.c.save()

    def _footer(self, dark: bool = False) -> None:
        color = Color(0.78, 0.74, 0.66) if dark else MUTED
        self.c.setFillColor(color)
        self.c.setFont("Body", 9)
        self.c.drawString(LEFT, 22, "Saathi  ·  voice bill payments")
        self.c.drawRightString(RIGHT, 22, f"{self.page}  /  {self.total}")

    def _new(self, dark: bool = False) -> None:
        self.page += 1
        if self.page > 1:
            self.c.showPage()
        self.c.setFillColor(GREEN_DEEP if dark else PAPER)
        self.c.rect(0, 0, W, H, fill=1, stroke=0)
        if not dark:
            self.c.setFillColor(GREEN)
            self.c.rect(0, 0, 8, H, fill=1, stroke=0)
        self._footer(dark)

    def label(self, text: str) -> None:
        self.c.setFillColor(SAFFRON)
        self.c.setFont("BodySemibold", 10)
        self.c.drawString(LEFT, 500, text.upper())

    def title(self, text: str, y: float = 458, size: float = 26, width: float | None = None) -> float:
        self.c.setFillColor(INK)
        return self._text(text, LEFT, y, "BodyBold", size, 32, INK, width or CONTENT_W)

    def body(self, text: str, y: float, size: float = 13.5, leading: float = 19, width: float | None = None, color: Color = INK) -> float:
        return self._text(text, LEFT, y, "Body", size, leading, color, width or CONTENT_W)

    def _text(self, text: str, x: float, y: float, font: str, size: float, leading: float, color: Color, width: float) -> float:
        self.c.setFillColor(color)
        self.c.setFont(font, size)
        for line in wrap(text, font, size, width):
            self.c.drawString(x, y, line)
            y -= leading
        return y

    def rule(self, y: float) -> None:
        self.c.setStrokeColor(LINE)
        self.c.setLineWidth(1)
        self.c.line(LEFT, y, RIGHT, y)

    def bullets(self, items: list[str], y: float, size: float = 13, leading: float = 17.5, gap: float = 8, width: float | None = None) -> float:
        width = width or CONTENT_W
        text_w = width - 18
        for item in items:
            lines = wrap(item, "Body", size, text_w)
            block_h = len(lines) * leading
            self.c.setFillColor(GREEN)
            self.c.circle(LEFT + 4, y + 4, 2.4, fill=1, stroke=0)
            self.c.setFillColor(INK)
            self.c.setFont("Body", size)
            yy = y
            for line in lines:
                self.c.drawString(LEFT + 18, yy, line)
                yy -= leading
            y -= block_h + gap
        return y

    def callout(self, text: str, y: float, height: float = 52) -> float:
        self.c.setFillColor(SOFT)
        self.c.roundRect(LEFT, y - height + 16, CONTENT_W, height, 6, fill=1, stroke=0)
        self.c.setFillColor(SAFFRON)
        self.c.rect(LEFT, y - height + 16, 4, height, fill=1, stroke=0)
        self._text(text, LEFT + 18, y - 2, "BodySemibold", 13, 18, INK, CONTENT_W - 36)
        return y - height - 8


def build() -> None:
    d = Deck()
    cover(d)
    problem(d)
    who(d)
    why_voice(d)
    product(d)
    the_call(d)
    safeguards(d)
    wallet(d)
    prototype(d)
    reach(d)
    depends(d)
    launch(d)
    risks(d)
    close(d)
    d.finish()
    print(f"wrote {OUT} ({d.page} pages)")


def cover(d: Deck) -> None:
    d._new(dark=True)
    c = d.c
    c.setFillColor(SAFFRON)
    c.rect(52, 430, 56, 3, fill=1, stroke=0)
    c.setFillColor(SAFFRON)
    c.setFont("BodySemibold", 11)
    c.drawString(52, 400, "A VOICE-FIRST BILL PAYMENT ASSISTANT")
    c.setFillColor(CREAM)
    c.setFont("BodyBold", 64)
    c.drawString(52, 328, "Saathi")
    y = d._text(
        "Call one phone number. Say the bill in your own words. Hear the amount. Enter a PIN on the keypad. Get a receipt.",
        52, 286, "Body", 16, 22, CREAM, 620,
    )
    c.setFillColor(Color(0.78, 0.86, 0.80))
    c.setFont("Body", 12)
    c.drawString(52, y - 18, "For elders, shopkeepers, domestic and migrant workers, and low-literacy households in India.")

    facts = [
        ("Nothing to install", "Any phone that can dial, including a basic phone with no data."),
        ("PIN stays on the keypad", "The caller never speaks the PIN. Three wrong tries block the payment."),
        ("A small wallet is the cap", "One call can spend only what the family loaded, for example ₹2,000."),
    ]
    x = 52
    for title, detail in facts:
        c.setFillColor(Color(1, 1, 1, alpha=0.06))
        c.roundRect(x, 48, 286, 92, 8, fill=1, stroke=0)
        c.setFillColor(CREAM)
        c.setFont("BodySemibold", 12)
        c.drawString(x + 14, 112, title)
        d._text(detail, x + 14, 92, "Body", 10.5, 14, Color(0.82, 0.86, 0.80), 256)
        x += 300


def problem(d: Deck) -> None:
    d._new()
    d.label("01   ·   Problem and solution")
    y = d.title("A bill is a monthly worry, and it comes more than once.")
    d.rule(y - 6)
    y = d.body(
        "Electricity, cooking gas, water, a DTH connection, and a mobile recharge. In many homes these are not a tidy list in an app. The due date is easy to miss. The bill is often in English. The payment screen asks for steps that are hard to find, hard to read, and easy to fear.",
        y - 28,
    )
    y = d.body(
        "What follows is a late fee, a disconnected connection, or the money handed to someone else: a neighbour, a grandchild, or a stranger at a shop.",
        y - 14,
    )
    y = d.body(
        "One missed bill is enough for a penalty. A household that handles four or five of them in a month has four or five chances to miss.",
        y - 14,
    )
    y -= 18
    points = [
        ("The date", "People forget which bill is due this week, and which one was already paid by a relative."),
        ("The language", "The amount, the consumer number, and the due date are printed in a language they do not read easily."),
        ("The app", "UPI and biller apps assume comfort with screens. A phone used only for calls never gets there."),
    ]
    card_h = 118
    card_bottom = max(52, y - card_h)
    x = LEFT
    for head, text in points:
        d.c.setFillColor(CARD)
        d.c.setStrokeColor(LINE)
        d.c.setLineWidth(1)
        d.c.roundRect(x, card_bottom, 276, card_h, 8, fill=1, stroke=1)
        d.c.setFillColor(GREEN)
        d.c.setFont("BodySemibold", 13)
        d.c.drawString(x + 16, card_bottom + 90, head)
        d._text(text, x + 16, card_bottom + 68, "Body", 11.5, 15.5, INK, 244)
        x += 292


def who(d: Deck) -> None:
    d._new()
    d.label("02   ·   Who it is for")
    y = d.title("People who can already make a phone call.")
    d.rule(y - 6)
    y = d.body(
        "Elders. Small shopkeepers. Domestic workers. Migrant workers. Households where reading a second language, or finishing a payment screen, is the hard part.",
        y - 26,
    )
    rows = [
        ("Where", "At home and at the shop. In towns and villages. In cities, the relative who usually pays may live far away, so the bill stays with the person who cannot use the app."),
        ("How often", "Every month, and several times in that month. Electricity, a gas cylinder, water, a recharge, and DTH can all fall due before the next visit from family."),
        ("What they use today", "A basic phone, or a smartphone kept for calls. App-based payments do not meet them at the moment the bill is due. Someone else pays, or the bill waits."),
    ]
    y -= 16
    for head, text in rows:
        d.c.setFillColor(GREEN)
        d.c.setFont("BodySemibold", 13)
        d.c.drawString(LEFT, y, head)
        y = d._text(text, LEFT + 150, y, "Body", 13, 18, INK, CONTENT_W - 150)
        y -= 16
    d.callout(
        "The number of people is large, and the first group is specific: households who already pay four or five bills a month and already ask someone else to do it. A pilot of 1 lakh such users is about 48 lakh bill payments a year, counting four bills a month. One percent of India's 149 million seniors is about 15 lakh users.",
        y - 4,
        height=78,
    )


def why_voice(d: Deck) -> None:
    d._new()
    d.label("03   ·   Problem and solution")
    y = d.title('Saying "bijli ka bill" is easier than finding it in an app.')
    d.rule(y - 6)
    y = d.body(
        "Everyone in these households can already dial a number. The call works on a basic phone with no data plan. Saathi reads the amount aloud, so nobody has to read the bill to know what they are about to pay.",
        y - 26,
    )
    y = d.body(
        "People speak in short, informal sentences, in Hindi, Marathi, Tamil, and mixed Hindi-English, often with a strong regional accent. The product treats that as normal speech, not as an error.",
        y - 12,
    )
    examples = [
        ("bijli ka bill bharna hai", "Pay the electricity bill"),
        ("mera recharge kar do 299 ka", "Recharge this phone for ₹299"),
        ("paise bhejo", "Send money to a saved person"),
    ]
    y -= 8
    x = LEFT
    for said, means in examples:
        d.c.setFillColor(CARD)
        d.c.setStrokeColor(LINE)
        d.c.roundRect(x, y - 78, 276, 86, 8, fill=1, stroke=1)
        d.c.setFillColor(MUTED)
        d.c.setFont("Body", 10)
        d.c.drawString(x + 16, y - 14, "THEY SAY")
        d.c.setFillColor(INK)
        d.c.setFont("BodySemibold", 12)
        d._text(said, x + 16, y - 36, "BodySemibold", 12.5, 16, INK, 244)
        d.c.setFillColor(GREEN)
        d.c.setFont("Body", 11)
        d.c.drawString(x + 16, y - 62, means)
        x += 292
    y -= 108
    d.body(
        "Government awareness ads already tell elders to fear fraud. Saathi gives the ad a last line: call this number to pay safely. The warning becomes a payment they can finish.",
        y,
        color=INK,
    )


def product(d: Deck) -> None:
    d._new()
    d.label("04   ·   Problem and solution")
    y = d.title("One number. A greeting in your language. Then the bill, read out.")
    d.rule(y - 6)
    steps = [
        ("1", "Register once", "A mobile number and a 4-digit PIN. The family tops up a Saathi wallet through a licensed payments partner. After that, there is nothing to install."),
        ("2", "Call from that phone", "Saathi recognises the number and greets them in the saved language. Hindi and Marathi are the two languages in the prototype. Mixed speech is expected."),
        ("3", "Hear it, then confirm", "Saathi fetches the bill through Bharat Connect (BBPS) and reads the amount and the date. Yes is haan, ho, ho jaye, or hoy. The PIN is typed, never spoken."),
    ]
    y -= 18
    x = LEFT
    for num, head, text in steps:
        d.c.setFillColor(CARD)
        d.c.setStrokeColor(LINE)
        d.c.roundRect(x, 168, 276, 196, 8, fill=1, stroke=1)
        d.c.setFillColor(GREEN)
        d.c.circle(x + 26, 332, 12, fill=1, stroke=0)
        d.c.setFillColor(CREAM)
        d.c.setFont("BodyBold", 11)
        d.c.drawCentredString(x + 26, 328, num)
        d.c.setFillColor(INK)
        d.c.setFont("BodySemibold", 14)
        d.c.drawString(x + 48, 324, head)
        d._text(text, x + 16, 296, "Body", 12, 16.5, INK, 244)
        x += 292
    d.callout(
        "Aapka bijli bill ₹1,240 hai, 5 December tak. Abhi bharein?     ·     Ramesh Kumar ko ₹500 bhejne hain, sahi hai?     ·     Aapka gas bill ₹900 Friday ko due hai. Bharun?",
        136,
        height=58,
    )
    d.body(
        "Every payment gets an SMS receipt. A few days before a saved due date, Saathi calls first. One word, yes, goes straight to the PIN.",
        64,
        size=13,
        leading=18,
    )


def the_call(d: Deck) -> None:
    d._new()
    d.label("05   ·   The call")
    y = d.title("One question at a time. The wallet moves only after the PIN.")
    d.rule(y - 6)
    items = [
        "Known caller: “Namaste Sunita ji, main Saathi hoon. Aaj kya karna hai?” An unknown number is told it is not registered, and how to register. That call cannot pay.",
        "They can pay electricity, gas, water, or DTH; recharge a mobile; send money to a saved payee; check the balance; hear upcoming bills; ask for a repeat; or ask for a human.",
        "A missing detail gets one question. “Kaunsa bill, bijli, gas ya paani?” or “Kitne ka recharge?” If they have paid electricity before, Saathi offers that first: “Pichli baar jaise, bijli bill bharun?”",
        "The amount, the due date, and the name come from the bill record. Above ₹1,000, Saathi reads the amount twice. A transfer reads the saved recipient’s name before any PIN.",
        "Yes goes to the keypad: “Apna 4-digit PIN keypad par dabaiye.” The digits are dots. They are never spoken and never written on screen. Three wrong tries block payment for that call.",
        "After a match: “Bhugtan ho gaya. ₹1,240 bijli bill ke liye. Aapka balance ₹760 hai.” Then “Kuch aur kaam hai?” If not: “Dhanyavaad. Namaste.”",
    ]
    d.bullets(items, y - 24, size=12, leading=16, gap=7)


def safeguards(d: Deck) -> None:
    d._new()
    d.label("06   ·   Safeguards")
    y = d.title("Unclear speech never becomes a payment.")
    d.rule(y - 6)
    left = [
        "The caller must be the registered number.",
        "No payment without the keypad PIN.",
        "Every amount is read back. Amounts above ₹1,000 are read twice.",
        "A transfer reads the recipient’s name from the saved list.",
        "Per-transfer limit ₹2,000. Daily limit ₹5,000.",
        "Every payment produces an SMS-style receipt with a transaction id.",
        "A short balance is spoken as a balance and a shortfall. Saathi does not pay it.",
    ]
    right = [
        "Low confidence: “Aapne ₹299 kaha, sahi hai?” Saathi repeats what it heard and waits.",
        "“Nahi”, “ruko”, or “cancel” stops the step and returns to the main question.",
        "Silence for about five seconds: “Mujhe awaaz nahi aayi, kripya phir boliye.” After three tries: “Main thodi der baad call karungi,” and the call ends.",
        "Noise: “Aas-paas shor hai, phone ke paas aur dheere boliye.” Then the keypad: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.",
        "Something outside these jobs: “Yeh main abhi nahi kar sakti,” plus the short list of what Saathi can do.",
        "Talk that is not about a payment: Saathi asks once if they want to pay. If they say no, the call ends.",
    ]
    col_w = 420
    d.c.setFillColor(GREEN)
    d.c.setFont("BodySemibold", 12)
    d.c.drawString(LEFT, y - 24, "Before any money moves")
    d.c.drawString(LEFT + 450, y - 24, "When the call is unclear")
    d.bullets(left, y - 48, size=11, leading=14.5, gap=6, width=col_w)
    # bullets() uses LEFT. Draw the right column by hand.
    text_w = col_w - 18
    yy = y - 48
    x = LEFT + 450
    for item in right:
        lines = wrap(item, "Body", 11, text_w)
        d.c.setFillColor(GREEN)
        d.c.circle(x + 4, yy + 4, 2.4, fill=1, stroke=0)
        d.c.setFillColor(INK)
        d.c.setFont("Body", 11)
        for line in lines:
            d.c.drawString(x + 18, yy, line)
            yy -= 14.5
        yy -= 6


def wallet(d: Deck) -> None:
    d._new()
    d.label("07   ·   Who it is for")
    y = d.title("One call can spend only what the family loaded.")
    d.rule(y - 6)
    y = d.body(
        "Payments come out of a wallet the household tops up on purpose. They can keep that balance small, for example ₹2,000 to ₹5,000. A person who is frightened or coached on the phone cannot empty a bank account through Saathi. The loss stops at the amount chosen in advance. Digital-arrest victims lose lakhs from savings. Saathi’s exposure is the wallet.",
        y - 24,
        size=13,
        leading=18,
    )
    y -= 8
    d.c.setFillColor(INK)
    d.c.setFont("BodySemibold", 13)
    d.c.drawString(LEFT, y, "Public UPI fraud figures this plan uses")
    y -= 22
    figures = [
        ("2021–22", "4.07 lakh cases", "₹242 crore"),
        ("2024–25", "12.64 lakh cases", "₹981 crore"),
        ("By Nov 2025", "10.64 lakh more", "₹805 crore"),
        ("Average case", "₹981 crore ÷ 12.64 lakh", "about ₹7,800"),
    ]
    x = LEFT
    for period, cases, value in figures:
        d.c.setFillColor(GREEN_DEEP)
        d.c.roundRect(x, y - 70, 206, 78, 8, fill=1, stroke=0)
        d.c.setFillColor(SAFFRON)
        d.c.setFont("BodySemibold", 10)
        d.c.drawString(x + 12, y - 8, period.upper())
        d.c.setFillColor(CREAM)
        d.c.setFont("BodySemibold", 13)
        d.c.drawString(x + 12, y - 30, cases)
        d.c.setFont("Body", 11)
        d.c.drawString(x + 12, y - 50, value)
        x += 218
    y -= 96
    d.body(
        "About one in five UPI users has faced fraud in three years, and 51% did not file a complaint, so the counted number is the lower one. In Mumbai in 2025, about ₹110 crore was recovered or frozen out of ₹1,031 crore lost. India had 149 million people aged 60 and over in 2022, projected to reach 230 million by 2036. They are who the warnings are for, and who an app still misses.",
        y,
        size=12.5,
        leading=17.5,
    )


def prototype(d: Deck) -> None:
    d._new()
    d.label("08   ·   What we will build now")
    y = d.title("A working phone line. Mock money. Two registered callers.")
    d.rule(y - 6)
    y = d.body(
        "This submission is the call, the safeguards, and the receipt. You dial one Plivo number. Gemini Live hears the caller and speaks back in one step. Ngrok is only the tunnel Plivo uses during the demo. The screen opens from Docker with one command, and it still opens when no API key is set: it says the key is not set, and the phone line stays off until the keys are there.",
        y - 22,
        size=12.5,
        leading=17,
    )
    cards = [
        ("Sunita  ·  Hindi", "Wallet ₹2,000. A 4-digit PIN. Saved billers for electricity (with a consumer number), LPG, water, DTH, and mobile. A saved payee. Usual bill offered first."),
        ("Ganesh  ·  Marathi", "The same wallet, PIN, billers, and a saved payee, in Marathi. His greeting, his amounts, and his usual date are his own."),
        ("Unknown number", "Saathi says this number is not registered, explains the one-time registration, and does not offer a payment."),
    ]
    x = LEFT
    card_y = 186
    for head, text in cards:
        d.c.setFillColor(CARD)
        d.c.setStrokeColor(LINE)
        d.c.roundRect(x, card_y, 276, 128, 8, fill=1, stroke=1)
        d.c.setFillColor(GREEN)
        d.c.setFont("BodySemibold", 12)
        d.c.drawString(x + 14, card_y + 100, head)
        d._text(text, x + 14, card_y + 78, "Body", 11, 14.5, INK, 248)
        x += 292
    d.body(
        "A reminder button places the outbound call: “Namaste, aapka gas bill ₹900 Friday ko due hai. Bharun?” Yes goes to the PIN. Bills come from a mock Bharat Connect file. The balance changes only after the keypad PIN matches. The licensed product, later, adds a live BBPS fetch, a real wallet top-up, a DLT SMS, and open registration.",
        158,
        size=12,
        leading=16.5,
    )


def reach(d: Deck) -> None:
    d._new()
    d.label("09   ·   Who it is for")
    y = d.title("How we would know a pilot had worked.")
    d.rule(y - 6)
    y = d.body(
        "First users are households who already pay four or five bills a month and already ask someone else to pay them. The phone number is the whole product surface, so a basic phone is enough.",
        y - 24,
        size=13,
        leading=18,
    )
    targets = [
        ("85%", "of bills paid before the due date."),
        ("50%", "of reminder calls lead to a payment within 24 hours."),
        ("70%", "of calls finished with no human taking over."),
        ("0.5%", "or fewer payments disputed, or sent to the wrong person. Zero losses above the wallet cap."),
        ("80%", "of surveyed elders say they feel safe paying this way."),
    ]
    y -= 8
    for num, text in targets:
        d.c.setFillColor(GREEN)
        d.c.setFont("BodyBold", 16)
        d.c.drawString(LEFT, y - 2, num)
        y = d._text(text, LEFT + 88, y, "Body", 13.5, 18, INK, CONTENT_W - 88)
        y -= 10
    d.callout(
        "Protection estimate, for sizing the pilot, not as a result we claim in advance. If 1 in 5 of 1 lakh users faces fraud over three years, that is about 6,700 people a year. If the wallet cap halves that, about 3,300 fewer victims. At about ₹7,800 average loss, roughly ₹2.6 crore a year stays in those households.",
        y + 6,
        height=72,
    )


def depends(d: Deck) -> None:
    d._new()
    d.label("10   ·   What it depends on")
    y = d.title("If a provider gets costly or stops, the payment rules stay ours.")
    d.rule(y - 6)
    blocks = [
        ("Voice  ·  Gemini Live", "Speech in and speech out, on the prototype call. A call is one bill and a PIN, so the minute cost stays small. If the model becomes costly or is down, five jobs already have a keypad path: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money. The amount still comes from the bill record. Saathi asks the caller to confirm rather than invent a figure to keep the call moving."),
        ("Phone  ·  Plivo", "Plivo carries the call. Ngrok is the temporary public address for the demo. A live line uses a fixed hostname and an Indian voice number. If Plivo stopped, the same flow moves to another licensed telephony provider. The wallet and the bills do not sit inside the phone company."),
        ("Payments  ·  BBPS and a wallet partner", "This build uses a mock bill file and a mock wallet, so the demo moves no real money. The live product needs Bharat Connect for the fetch and a licensed partner for the wallet. If that partner stopped, new payments would stop with it. Money already loaded stays inside the cap. Saathi does not hold a bank login, so a partner outage cannot sweep a savings account."),
        ("SMS and language", "The caller hears the transaction id on the call, and the screen shows the receipt, with no telecom template. A real SMS in India needs a DLT header and a registered template. Hindi and Marathi are the saved languages. “Bijli”, “light bill”, and “electricity” are the same intent. A quiet or noisy line is asked to repeat, and then offered the keypad."),
    ]
    y -= 16
    for i, (head, text) in enumerate(blocks):
        col = i % 2
        row = i // 2
        x = LEFT + col * 438
        top = y - row * 168
        d.c.setFillColor(CARD)
        d.c.setStrokeColor(LINE)
        d.c.roundRect(x, top - 148, 422, 156, 8, fill=1, stroke=1)
        d.c.setFillColor(GREEN)
        d.c.setFont("BodySemibold", 12)
        d.c.drawString(x + 14, top - 18, head)
        d._text(text, x + 14, top - 40, "Body", 10.5, 14, INK, 394)


def launch(d: Deck) -> None:
    d._new()
    d.label("11   ·   Launch plan")
    y = d.title("Register in person. Let the reminder call bring them back.")
    d.rule(y - 6)
    steps = [
        ("First 50 households", "They come through someone they already trust: a younger relative, the shop they use, or a self-help group. That person sits with them once, saves the mobile number, sets the PIN, and loads a small wallet. They leave with a card: the phone number, and the line “Saathi will never ask you to say your PIN.”"),
        ("The bill they already pay", "The first job is this month’s electricity bill. A few days before the date, Saathi calls. They do not have to remember an app, or remember us. One yes, then the keypad."),
        ("The ad that already exists", "Fraud-awareness messages already reach elders. The ad can end with “call this number to pay safely.” We are the action at the end of a warning the government is already running."),
        ("Then the next month", "One finished bill sets the next reminder. A neighbour hears the call. The number is easy to pass on, because there is nothing to install and nothing to update. The cap stays small while we count misheard amounts. It stays at the amount the family loaded."),
    ]
    y -= 16
    for head, text in steps:
        d.c.setFillColor(GREEN)
        d.c.circle(LEFT + 5, y + 4, 4, fill=1, stroke=0)
        d.c.setFillColor(INK)
        d.c.setFont("BodySemibold", 13)
        d.c.drawString(LEFT + 20, y, head)
        y = d._text(text, LEFT + 20, y - 18, "Body", 12, 15.5, INK, CONTENT_W - 20)
        y -= 9
    d._text(
        "Before any public money moves: a payments partner, BBPS coverage for electricity, LPG, water, DTH, and mobile, a DLT template for the SMS, and a person who can take the call when the caller asks for a human.",
        LEFT, y - 6, "Body", 11, 14.5, MUTED, CONTENT_W,
    )


def risks(d: Deck) -> None:
    d._new()
    d.label("12   ·   Launch plan")
    y = d.title("One wrong payment would cost more than the rupees.")
    d.rule(y - 6)
    y = d.body(
        "A misheard amount, or one scam that uses the Saathi number, would be enough for an elder to stop trusting the line. A scammer can also coach someone to call Saathi and pay the scammer. That is the risk we design the call around.",
        y - 24,
    )
    items = [
        ("Only saved payees", "The prototype pays billers and people who are already on the caller’s list. A brand-new payee, in the full product, waits through a cooling-off and an extra reading of the name."),
        ("Read it back", "Every amount is spoken. Above ₹1,000 it is spoken twice. Every transfer speaks the recipient’s name before the PIN."),
        ("Keep the cap low", "₹2,000 on one transfer. ₹5,000 in a day. The wallet itself is the hard stop, and an SMS follows every payment so a family member can see it."),
        ("Stop when unsure", "Unclear speech ends at “sahi hai?”, not at a debit. “Nahi” and “ruko” drop the step. A caller can ask for a human, and that call is marked for a person to return."),
        ("Say how recognition works", "On the demo line, Saathi trusts the number Plivo presents, and the PIN is the second lock. We will say that in the demo, in those words."),
    ]
    y -= 6
    for head, text in items:
        d.c.setFillColor(GREEN)
        d.c.setFont("BodySemibold", 12.5)
        d.c.drawString(LEFT, y, head)
        y = d._text(text, LEFT + 168, y, "Body", 12, 16, INK, CONTENT_W - 168)
        y -= 11


def close(d: Deck) -> None:
    d._new(dark=True)
    c = d.c
    c.setFillColor(SAFFRON)
    c.rect(52, 392, 56, 3, fill=1, stroke=0)
    c.setFillColor(CREAM)
    c.setFont("BodyBold", 52)
    c.drawString(52, 328, "Call one number.")
    lines = [
        "Say “bijli ka bill bharna hai.”",
        "Hear the amount. Press the PIN.",
        "The rest of the money stays where the family left it.",
    ]
    y = 270
    c.setFont("Body", 18)
    c.setFillColor(Color(0.86, 0.90, 0.86))
    for line in lines:
        c.drawString(52, y, line)
        y -= 30
    c.setFillColor(SAFFRON)
    c.setFont("BodySemibold", 14)
    c.drawString(52, 120, "Saathi")
    c.setFillColor(Color(0.78, 0.84, 0.78))
    c.setFont("Body", 12)
    c.drawString(52, 98, "A payment assistant you reach by phone, in the language you already speak.")


if __name__ == "__main__":
    build()
