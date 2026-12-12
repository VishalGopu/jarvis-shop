# Chitragupta for Shops: codebase context

Voice-first ordering for small Indian shops (canteen, tiffin, restaurant, kirana), in Telugu, Hindi and English.
Built for the Scaler x Wispr hackathon. Repo folder is `jarvis-shop`; package name `chitragupta-for-shops`.

- Live: https://shop.golla.in (runs on the "Arena 21" server from git `main`)
- Remotes: `origin` = DeadIndian/jarvis-shop (push here). `upstream` = VishalGopu/jarvis-shop (do not push).
- Work on `main` only. Node 24, ES modules, no framework on the server.

## Pieces

| Piece | Where | Notes |
|---|---|---|
| Server | `server.js` (about 360 lines) + `src/*.js` | Plain Node `http`, one process serves many shops. File-based storage, no database. |
| Web app | `web/` | React + TypeScript + Vite. Built into `web/dist`, served by the server. Pages: Onboarding, Counter, Kitchen, Owner, Admin. |
| Android app | `android/` | Kotlin + Compose, separate from the server. Same API. `docs/ANDROID_*` hold the design spec and rewrite plan. |
| Phone agent | `src/voice.js`, `src/telephony.js` | Exotel Voicebot streams 8 kHz audio over a WebSocket; the agent answers and takes orders. |
| WhatsApp | `src/whatsapp.js` | Twilio webhook `/wa/webhook`; text, buttons and voice notes (ffmpeg converts audio). |
| Deploy | `Dockerfile`, `docker-compose.yml`, `deploy/` | `deploy/laptop.sh` runs or cuts over shop.golla.in from the laptop. |
| Tests | `test/*.test.js` | Plain `node:assert` scripts. `npm test` runs them all after `node --check server.js`. |

## How a request flows

1. A device joins with a **shop code** (counter, kitchen) or code + **owner PIN** (owner) and gets an HMAC-signed stateless token (`src/tenants.js`). It sends `Authorization: Bearer <token>`.
2. `gateway()` in `server.js` resolves the shop and runs the handler inside `runIn(tenant, ...)` (`src/tenant.js`, `AsyncLocalStorage`).
3. State modules (`orders`, `kitchen`, `insights`, `parser`, `pay`) read `menu`, `orders`, `soldOut` and `kitchenState` through proxies that resolve to the current shop. This is why one process can hold many shops without mixing data.
4. Voice turn: browser records 16 kHz mono WAV, `POST /api/turn`, Sarvam STT (translate mode, so text comes back in English), `parser.js` turns it into `{items, remove, checkout, clear}`, replies come from fixed templates in `phrases.js` and Sarvam TTS (cached).
5. Order lifecycle (`src/orders.js`): `awaiting_payment` then `cooking` then `ready` then `delivered` (or `cancelled`). Shops pick payment timing: `before` (pay first, kitchen starts after payment) or `after` (kirana: slip goes to the team immediately, billed when packed). Pickup is by a 4-digit code.
6. Live updates to the web apps go over SSE (`/api/events`).

Prices always come from the shop's menu (`profiles/*.json`), never from a model. Model failures fall back to the rules parser and rules answerer, so the counter keeps working.

## Server modules (`src/`)

| File | Role |
|---|---|
| `orders.js` | Order state machine, FIFO pickup matching, shop profiles, the `tenants` map, persistence calls |
| `kitchen.js` | Chef scheduler: station mode (task = one dish line) or order mode; transfer and help-with-anything rules |
| `parser.js` | Text to order. Providers via `PARSER`: groq, llama, ollama, sarvam, rules. Always falls back to rules |
| `llm.js`, `limiter.js` | Owner copilot call; concurrency gate with a bounded queue (fail fast, fall back) |
| `sarvam.js` | Sarvam STT and TTS, TTS cache |
| `insights.js` | Owner facts, suggestions, spoken briefing, rules-based answerer. All numbers computed here |
| `pay.js` | Payment adapter, modes below |
| `bankmail.js` | IMAP watcher for bank "credited Rs X" mails (email mode); matches exact paise, once only, DKIM/SPF checked |
| `tenants.js`, `tenant.js` | Shop registry, scrypt-hashed owner PINs, signed tokens, shop codes, pay-link tokens, request-scoped context |
| `store.js` | Atomic per-shop JSON persistence (tmp file + rename). Swappable for SQLite/Postgres |
| `usage.js` | Per-shop metering and daily quotas (STT, TTS, LLM) |
| `voice.js`, `telephony.js` | Phone agent, PCM/WAV helpers, pickup-time parsing |
| `whatsapp.js`, `sms.js` | WhatsApp via Twilio; SMS (mock by default, Exotel optional) |
| `demo.js` | Deterministic two weeks of sample orders for the test shop |
| `phrases.js`, `units.js`, `audio.js` | Reply templates per language, quantity formatting, WAV validation |

## Payments (`PAYMENT_MODE`)

- `mock` (default): simulated checkout, "Simulate payment" button, no money. Keep this the default for hackathon judges.
- `razorpay`: needs `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `PUBLIC_URL`. `rzp_test_` keys are Test Mode (no money moves). Each shop order gets a Razorpay order. The counter QR opens `/pay/<token>`, which opens Razorpay Checkout. An order is paid only when Razorpay's API lists a `captured` payment for the exact amount. Never trust the browser. Test: `test/razorpay.test.js` against a stand-in API (`RAZORPAY_API_URL`).
- `email`: real UPI to `UPI_ID`, confirmed by the bank's credit e-mail. Built and unit-tested, never verified live (Union Bank sends no credit mail).

Pay page and confirm endpoint: `payRoute()` in `server.js`; `/pay/<token>` and `/pay/<token>/confirm`.

## Web app (`web/src`)

- `theme.css`: the whole design system as CSS tokens. Brand colours are only **sky `#00baf2`** and **navy `#012b72`** (tints allowed; near-black blue is rejected). Light = white page, blue as accent. Dark = navy page with white cards. `lib/theme.ts` and an inline script in `index.html` set `data-theme` on `<html>`. Mirrors `android/.../ui/theme/Theme.kt`.
- `components/Shell.tsx`: top bar, role gate (calls `/api/mode`, asks for PIN or shop code if there is no token), Theme menu item.
- `pages/Onboarding.tsx`: welcome, setup, join, shop type, details. `pages/Counter.tsx` has the cart, send sheet and `PaymentSheet`.
- `lib/api.ts` (fetch + bearer token), `session.tsx`, `tour.ts`/`useTour.ts` (guided tour), `audio.ts` (recording), `types.ts`.
- Font: Figtree variable. Touch targets at least 44px.

## Run it

```bash
docker compose up --build          # http://localhost:3000, many shops, test shop ZQ8N3B / owner PIN 123456
npm start                          # one shop (SHOP=canteen|tiffin|restaurant|kirana), reads .env
npm run start:multi                # many shops
npm run build:web                  # build web/dist (needed for npm start)
npm run dev:web                    # Vite dev server
npm test                           # all server tests
npm run demo | demo:kirana         # seeded sample data
```

Everything is optional in `.env` (see `.env.example` and the README tables). Key variables: `SARVAM_API_KEY` (speech), `GROQ_API_KEY` (parsing), `TENANCY`, `DEMO_SHOP`, `SIGNUP_KEY` (invite key to create a shop), `ADMIN_KEY`, `PAYMENT_MODE`, `PUBLIC_URL`, `TWILIO_*`, `VOICE_KEY`.

## Profiles and data

- `profiles/{canteen,tiffin,restaurant,kirana}.json`: menu, units, fulfilment mode, payment timing, words.
- `data/` (gitignored): `tenants.json` (registry), per-shop state, `secret.key`. Not in git; preserve it when deploying.

## Deployment (shop.golla.in)

- Runs on **Arena 21** (`ssh dead@arena21`), folder `/home/dead/chitragupta`, a git checkout of `origin/main`. Unit `chitragupta.service` runs `node --env-file=.env server.js` on port 3100, `Restart=always`.
- Update recipe: `git pull --ff-only`, `npm ci --omit=dev`, `cd web && npm ci && npm run build`, then restart. No sudo: restart with `kill -TERM $(systemctl show chitragupta -p MainPID --value)` (SIGTERM flushes state).
- shop.golla.in is a Cloudflare CNAME to the `arena21` tunnel. The laptop alternative is `deploy/laptop.sh` (pull, up, down, backup, cutover, rollback). Never serve from laptop and Arena 21 at once: data would split.
- Arena 21's `.env` is not in git. Current state: Razorpay Test Mode (`PAYMENT_MODE=razorpay` with `rzp_test_` keys), Sarvam and Groq on, WhatsApp on.
- Full notes: `deploy/README.md`, `docs/TEST_GUIDE.md`.

## Docs (`docs/`)

`PITCH.md`, `SCALING.md`, `SARVAM_PHONE_AGENT.md`, `WHATSAPP.md`, `TEST_GUIDE.md`, `ANDROID_DESIGN_SPEC.md`, `ANDROID_REWRITE_PLAN.md`.

## Gotchas

- Brand colours are fixed (sky and navy only). Do not introduce other blues.
- Tests use shop type `canteen` when they need a pay-first shop; `kirana` bills after packing, so no payment QR at checkout.
- Duplicate imports after a merge crash the server on start; `npm test` now begins with `node --check server.js`.
- `.claude/` is intentional in the repo. `.mcp.json`, `scripts/razorpay-mcp.sh`, the two design skills under `.claude/skills/` and the stray `undefined/` folder are untracked on purpose.
- Never commit `.env`, keys or tokens. Do not push to `upstream`.
