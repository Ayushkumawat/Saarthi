# Saathi

A voice bill-payment prototype. One phone screen: hear the amount, enter a PIN on the keypad, pay from a mock wallet.

No API key is required. The page works as soon as it starts.

## Run it

```bash
docker compose up --build
```

Open http://localhost:3000.

Or, without Docker:

```bash
npm install
npm run dev
```

## Try the call

1. Leave **Call from** on Sunita (Hindi, PIN 1234) or switch to Ganesh (Marathi, PIN 5678).
2. Press **Call Saathi**.
3. Say or type `bijli ka bill bharna hai`, then `haan`.
4. Enter the PIN on the keypad. The balance drops and an SMS card appears.
5. **Unknown number** is told how to register, and cannot pay.
6. **Reminder call** starts from the gas bill and goes straight to the PIN.

Speech recognition uses the browser. If the mic is off, type in the box. The keypad also works: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.

## Vercel

Import this repo. No environment variables are required for the browser demo.

To answer a real Plivo number, set the voice application:

- Answer URL: `https://<your-app>.vercel.app/api/plivo/answer` method POST
- Hangup URL: `https://<your-app>.vercel.app/api/plivo/hangup` method POST

Optional env, only if the caller’s real handset should be recognised:

- `SUNITA_PHONE` last 10 digits
- `GANESH_PHONE` last 10 digits
- `NEXT_PUBLIC_SAATHI_NUMBER` the Plivo number shown on the page

The phone line uses Plivo speech and the keypad. It runs as normal serverless routes, so it deploys on Vercel. Bills and the wallet are mock. A wrong PIN three times blocks payment for that call. One payment cannot exceed ₹2,000, and a day cannot exceed ₹5,000.
