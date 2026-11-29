# Smart Khata AI

AI-powered multilingual receivables recovery for small merchants, built at a Paytm hackathon (AI for small businesses track).

Small shops in India often give customers credit ("udhaar") and record it in a paper khata. Collecting it later means remembering who owes what, calling each customer, and keeping track of their promises. Smart Khata digitises the khata and uses a voice assistant to follow up with customers in their own language.

## What the prototype does

1. **Checkout with credit**: a customer scans the shop's QR code and can request to pay later. The merchant can turn credit on or off, and the amount is added to the khata with a due date and the customer's preferred language.
2. **Khata dashboard**: shows each customer's amount and status (due today, due tomorrow, overdue, promise to pay) and the total overdue amount. A customer is marked overdue automatically when a promised date passes.
3. **Voice follow-up agent**: the agent speaks an opening message to the customer using text-to-speech.
4. **Speech-to-text**: the customer's reply is transcribed with the browser's Web Speech API, falling back to recording the audio and sending it to Sarvam speech-to-text, which handles Indian languages. Supported languages: English (`en-IN`) and Telugu (`te-IN`).
5. **Understanding the reply**: English and Telugu keyword rules classify the reply into one of seven intents (promise to pay, unable to pay, needs more time, dispute, callback requested, payment details requested, unclear), with a confidence score, and extract any payment date or amount mentioned.
6. **Reply and update**: the agent answers in the customer's language and updates the khata: it records a promised date, schedules a callback, shares payment details, or, for a dispute, escalates to the merchant and stops payment requests until the merchant verifies.
7. **Tracking**: a follow-up history and a running recovered amount. Demo state is saved in the browser's localStorage.

## Tech stack

- React 19, Vite, Tailwind CSS, lucide-react icons
- Web Speech API in the browser, with Sarvam speech-to-text as a fallback
- Text-to-speech and the Sarvam fallback are called through a backend at `/api/tts` and `/api/stt`

## Running locally

```bash
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to `http://localhost:3001`. The backend that serves `/api/stt` and `/api/tts` is not included in this repository, so voice playback and the Sarvam fallback need that service running. The rest of the demo works in the browser on its own.

## Next steps

- A backend database instead of browser storage
- More Indian languages
- A language model for replies the keyword rules mark as unclear
- Real UPI payment links
- Customer consent and a choice between voice calls and messages for reminders
