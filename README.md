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

1. Choose Hindi, Marathi, Tamil, or English, then tap the lamp. No number is required. Sunita’s PIN is 1234. Ganesh’s is 5678.
2. Say `bijli ka bill bharna hai`, then `haan`.
3. Enter the PIN on the keypad. The balance drops and an SMS slip appears.
4. Add money with the wallet buttons. The amount stays in this browser.
5. Under **Call my phone**, add a registered mobile number and its 4-digit PIN. Saathi checks the PIN before ringing. With no Plivo keys, the page says `key not set`.

The keypad also works when the line is noisy: 1 electricity, 2 gas, 3 water, 4 recharge, 5 send money.

## Vercel

Import this repo. No environment variables are required for the browser demo.

To answer a real Plivo number, set the voice application:

- Answer URL: `https://<your-app>.vercel.app/api/plivo/answer` method POST
- Hangup URL: `https://<your-app>.vercel.app/api/plivo/hangup` method POST

Optional env, only if the caller’s real handset should be recognised:

- `SUNITA_PHONE` last 10 digits
- `GANESH_PHONE` last 10 digits
- `NEXT_PUBLIC_SAATHI_NUMBER` the Plivo number shown on the page

Optional, only for **Call me**:

- `PLIVO_AUTH_ID`
- `PLIVO_AUTH_TOKEN`
- `PLIVO_FROM_NUMBER`

If those are empty, Call me shows `key not set`. Talking on the page still works.

The phone line uses Plivo speech and the keypad. It runs as normal serverless routes, so it deploys on Vercel. Bills and the wallet are mock. A wrong PIN three times blocks payment for that call. One payment cannot exceed ₹2,000, and a day cannot exceed ₹5,000.
