# Receiptzy

A responsive, offline-capable Progressive Web App (PWA) for everyday people to capture **smart receipts & expenses** alongside their **daily income minimum** — saving what actually matters on every receipt and showing true net take-home across weekly and monthly reports.

## Key Features

- **Smart Adaptive Receipts**: Every receipt is different. Snap a photo, upload/paste a screenshot, or paste receipt text to capture totals plus receipt-specific details:
  - **Shipping & Postal** (USPS, UPS, FedEx, DHL): tracking numbers with 1-tap copy & live tracking links, expected delivery countdowns, destination, weight, insurance coverage & claim links, refund policy, and handwritten marks.
  - **Retail & Electronics**: return/exchange deadline countdowns, warranty coverage, serial/order numbers, and store contacts.
  - **Dining, Fuel & Auto, Medical/Pharmacy, Travel, Services & Bills**: tip & tax splits, gallons & price/gal, Rx & FSA/HSA flags, confirmation codes, and pickup/due dates.
- **Claude Vision AI + Offline Fallback**: Server-side `/api/receipts/scan` uses **Claude Vision** (`ANTHROPIC_API_KEY`, defaulting to `claude-sonnet-4-6`) with optional `GEMINI_API_KEY` fallback, plus a deterministic offline receipt text parser and quick manual templates.
- **Daily Minimum & Net Take-Home**: Keeps all daily income tracking intact — daily minimum across flexible workdays, unmade daily balance tracking, recovery pace, streaks, and Weekly/Monthly reports showing **Income − Expenses = Net Take-Home**.
- **Private & Sync-Ready**: Full receipt images stay locally in IndexedDB while structured receipt and income records sync cleanly via PostgreSQL + `/api/sync`.

## Local Development

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173/.

## Environment Variables (Optional)

- `ANTHROPIC_API_KEY` — Enables Claude Vision AI photo scanning on `/api/receipts/scan` (optional `ANTHROPIC_MODEL`, defaults to `claude-sonnet-4-6`)
- `GEMINI_API_KEY` — Optional fallback Vision provider (or set `RECEIPT_AI_PROVIDER=gemini`)
- `DATABASE_URL` & `AUTH_SECRET` — Enables optional user accounts and cloud sync

## Scripts

- `npm run dev` — Start local Vite development server
- `npm test` — Run Vitest unit & API tests
- `npm run build` — Type-check (`tsc -b`) and build production PWA bundle into `dist/`
- `npm run preview` — Preview production build locally
# receiptsandexpenses
# receiptsandexpenses
# receiptsandexpenses
