# Chitragupta for Shops

**Speak the order. The shop does the rest.**

A voice-first ordering assistant for India's small food stalls, restaurants and kirana stores, in Telugu, Hindi and English.

**Theme:** Livelihoods and small business

**[Live app](https://shop.golla.in/)** &nbsp;·&nbsp; **[Android APK](../../releases/latest)** &nbsp;·&nbsp; **[Run it with one command](#run-it)**

---

## The problem

A small shop is often run by one busy owner with paper slips and memory. In the rush, orders are shouted or scribbled,
so items get missed. Payments are not linked to orders. Calls go unanswered while hands are full. At night, nobody can say
what sold or what to prepare tomorrow. Billing apps ask for typing and tapping through menus, often in English.

## What you do by speaking

| Task | Today | With Chitragupta |
|---|---|---|
| **Take an order** | write it down, or tap through a menu | Say *"two dosa and one tea"*. The cart and total appear. Say *"remove one tea"* to correct it and *"that's all"* to get the payment QR. |
| **Tell the kitchen** | shout, or pass a slip | The order reaches the cook's phone and is read aloud in their language. The cook says *"done"* and gets the next task. |
| **Mark an order ready** | call it out | Say *"order 104 ready"* or *"2 dosa ready"*. The counter announces it. |
| **Check the business** | count slips | Ask *"How much did I sell today?"* or *"What should I prepare tomorrow?"* and hear the answer. |
| **Take a phone order** | stop work to answer | A voice agent answers forwarded calls, reads the menu, books a pickup time and reads out a pickup code. |

Tapping and typing work everywhere as a backup, for noisy moments or when no voice key is set.

### Also built in
- **Prices come from the shop's menu**, never from an AI model.
- **Payment before cooking** where the shop wants it: the server confirms payment, not the customer's word. Payments are simulated in this prototype.
- **Pickup codes**, so the right person collects the right order.
- **Many shops on one server:** each has its own menu, stock and orders, joined with a shop code.

## Run it

You need Docker. No keys and no `.env` file are needed.

```bash
git clone https://github.com/VishalGopu/jarvis-shop.git
cd jarvis-shop
docker compose up --build
```

Open **http://localhost:3000**.

### Two-minute tour without keys
Without a key, **spoken input is off** (the app says "Voice key not set"), so type the same words instead.

1. Press **Get started** and choose **Counter**.
2. Tap the keyboard icon and send `two dosa and one tea`, then `that's all`.
3. On the payment QR, press **Simulate payment (demo)**. Note the pickup code.
4. Use the swap icon (top right) to open **Kitchen**, choose **Just show all orders** and press **Ready**.
5. Switch back to **Counter**, tap the ready order, enter the pickup code and hand it over.
6. Switch to **Owner** and tap **How much did I sell today?**

### Turn on voice
```bash
cp .env.example .env     # set SARVAM_API_KEY
docker compose up --build
```
Then tap the microphone, speak, and tap again. Browsers allow the microphone only on `localhost` or over HTTPS.

## API keys and environment variables

**All are optional.** The app starts with none of them. To set them, copy [`.env.example`](.env.example) to `.env`.
That file has the common ones; add any other from the tables below.

### API keys
| Variable | Service | Turns on |
|---|---|---|
| `SARVAM_API_KEY` | [Sarvam AI](https://dashboard.sarvam.ai) | spoken input and Sarvam voices |
| `GROQ_API_KEY` | Groq | hosted model for orders and owner questions; used first when set |
| `LLAMA_KEY` | your own model server | needed only if that server asks for a key |
| `PAYTM_MID`, `PAYTM_MERCHANT_KEY` | Paytm | real payments, with `PAYMENT_MODE=paytm` |
| `EXOTEL_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN` | Exotel | text messages, with `SMS_PROVIDER=exotel` |

### Secrets you choose
| Variable | Purpose |
|---|---|
| `VOICE_KEY` | protects the phone order endpoints; calls are refused without it |
| `SIGNUP_KEY` | invite key needed to create a shop |
| `ADMIN_KEY` | turns on the admin API |
| `TOKEN_SECRET` | signs login tokens (generated into the data folder if unset) |

### Settings
| Variable | Purpose (default) |
|---|---|
| `PORT` | web port (`3000`; fixed in Docker) |
| `TZ` | time zone for pickup times (`Asia/Kolkata`) |
| `DATA_DIR` | where data is saved (`./data`; set by Docker) |
| `TENANCY` | `multi` for many shops (one shop) |
| `SHOP` | shop type in one-shop mode: `canteen`, `tiffin`, `restaurant` or `kirana` |
| `PARSER` | order parser: `groq`, `llama`, `ollama`, `sarvam` or `rules` (chosen from the keys and addresses set) |
| `COPILOT_LLM` | model for owner questions (chosen the same way) |
| `GROQ_MODEL`, `GROQ_URL` | Groq model (`openai/gpt-oss-20b`) and API address |
| `LLAMA_URL` | address of a llama.cpp model server |
| `OLLAMA_URL`, `OLLAMA_MODEL` | address and model for Ollama |
| `LLM_CONCURRENCY`, `LLM_QUEUE`, `LLM_TIMEOUT_MS` | model requests at once, queue size and timeout |
| `LIMIT_STT_DAY`, `LIMIT_TTS_CHARS_DAY`, `LIMIT_LLM_DAY` | daily limits per shop |
| `KITCHEN_LANG` | default kitchen language (`en-IN`) |
| `TTS_SPEAKER` | Sarvam voice for replies |
| `PAYMENT_MODE` | `mock` (default) or `paytm` |
| `PAYTM_HOST`, `PAYTM_POS_ID` | Paytm server and counter ID |
| `PAY_TTL_MIN` | minutes before an unpaid phone order is cancelled (`15`) |
| `VOICE_PORT`, `VOICE_SHOPS` | separate port for phone endpoints; shop codes allowed to take calls |
| `PHONE_AGENT_NUMBER`, `PUBLIC_URL` | number owners forward calls to; public app address |
| `PHONE_LEAD_MIN` | minutes before pickup that cooking starts (`30`) |
| `PHONE_PAY` | `link` to text callers a payment link |
| `SMS_PROVIDER` | `mock` (default, only logs) or `exotel` |
| `EXOTEL_SENDER`, `EXOTEL_HOST`, `EXOTEL_DLT_ENTITY_ID`, `EXOTEL_DLT_TEMPLATE_ID`, `SMS_PAY_TEMPLATE` | Exotel sender and Indian SMS registration details |
| `SIGNUPS_PER_HOUR` | new shops allowed per address (`10`) |
| `TENANT_IDLE_MS` | unload an unused shop from memory after this long (`900000`) |
| `TRUST_PROXY` | set to `1` behind a reverse proxy |

## Live app

**https://shop.golla.in/** runs in multi-shop mode. You need a shop code to join, and creating a new shop needs an invite key.
To try everything without either, [run it with Docker](#run-it).

The [Android APK](../../releases/latest) connects to the same server. Install it (allow "install unknown apps"), then join
with a shop code. Counter and Kitchen need only the code; Owner also needs the PIN.

## How it works

```
 Counter phone      Kitchen phone      Owner phone            Caller (any phone)
  speak, QR, code    spoken tasks       ask and listen          calls the shop
        \                 |                 /                        |
         \                |                /                 Sarvam voice agent
          ────── Node.js server (live updates, JSON files) ──────  menu · check · book
                 |                  |                  |
          Sarvam speech        Order parser       Payment adapter
        speech ↔ text       model, or rules      demo mode / Paytm
```

1. The microphone audio goes to the server, which turns it into English text and detects the language.
2. The parser maps the text to items on **this shop's menu** with quantities and notes.
3. The server prices the cart, takes payment and sends tasks to the kitchen.
4. The reply is spoken back in the speaker's language.

## Services it depends on

| Service | Used for | If it is missing or fails |
|---|---|---|
| **Sarvam AI** speech-to-text (Saaras) | understanding speech | type or tap the order |
| **Sarvam AI** text-to-speech (Bulbul) | spoken replies | the browser's own voice is used |
| **Groq** or a self-hosted **Sarvam 30B** model | understanding free-form orders and open questions | built-in rules handle common orders and questions |
| **Sarvam voice agent** | phone calls | the counter, kitchen and owner screens keep working |
| **Paytm** UPI | payment QR and status | demo mode simulates payment; the Paytm adapter is untested without merchant credentials |

## Shop types

| Type | Who prepares | When the customer pays | Flow |
|---|---|---|---|
| `canteen` | cooks | when ordering | speak → pay → cook → announce |
| `tiffin` | cooks | when ordering; phone orders at pickup | counter: speak → pay → cook · phone: book → cook → pay |
| `restaurant` | cooks, with table numbers | after the meal | speak → cook → serve → bill |
| `kirana` | picker | after packing | speak → pick and pack → UPI or cash |

Each type is a file in `profiles/` with its items, units, spoken names and payment rules.

## Develop

### Without Docker
```bash
npm install
cp .env.example .env          # optional
npm start                     # one shop, http://localhost:3000
TENANCY=multi npm start       # many shops
```
In multi-shop mode, create a shop from the app. If you set `SIGNUP_KEY`, create shops with
`POST /api/shops` and `{"name","profile","pin","key"}`.

### Demo data
```bash
npm run demo          # canteen with two weeks of sample orders
npm run demo:kirana   # the same for a kirana store
```
Each run writes fresh orders, dated up to today, into `demo-data/` or `demo-kirana/`, then starts the server. Your real
`data/` folder is not touched.

### Data storage
There is no database. Orders and shops are saved as JSON files in `data/` (in Docker, the `shopdata` volume), written
through `src/store.js` so a database can replace it later. See [docs/SCALING.md](docs/SCALING.md).

### Phone orders
The owner forwards missed calls to the voice agent's number. The agent uses three tools on this server (`get_menu`,
`check_order`, `book_order`). Setup, prompt, forwarding codes and costs are in
**[docs/SARVAM_PHONE_AGENT.md](docs/SARVAM_PHONE_AGENT.md)**.

### Self-hosted model (optional)
```bash
huggingface-cli download sarvamai/sarvam-30b-gguf --local-dir sarvam-30b-gguf     # Q4_K_M, ~19.6 GB
llama-server -m sarvam-30b-gguf/sarvam-30b-Q4_K_M.gguf-00001-of-00006.gguf --alias sarvam-30b -ngl 99 -c 8192 --jinja --host <ip> --port 18080 --api-key <secret>
```
Set `LLAMA_URL` and `LLAMA_KEY`. If that machine is unreachable, set `PARSER=rules` to skip the wait.

### Android app
Kotlin and Jetpack Compose. Needs JDK 21 and the Android SDK (platform 37).
```bash
cd android
echo "sdk.dir=$HOME/Android/Sdk" > local.properties
./gradlew assembleDebug -PserverUrl=https://your.host    # app/build/outputs/apk/debug/app-debug.apk
```

### Tests
```bash
npm test      # 10 offline test files: order flow, kitchen, many shops, phone orders, payment and pickup codes
```

### Project layout
| Path | Contents |
|---|---|
| `server.js`, `src/` | server: orders, kitchen scheduling, parser, speech, payment and SMS adapters, phone tools |
| `public/` | web app: Counter, Kitchen and Owner |
| `android/` | native Android app |
| `profiles/` | shop types |
| `docs/` | phone agent setup, scaling notes, pitch |
| `test/`, `scripts/`, `voice-lab/` | tests, demo data and load test, speech accuracy script |

## Prototype status
**Working:** voice ordering with a speech key, kitchen scheduling, pickup codes, many shops, phone orders, owner briefing, Android app.

**Simulated:** payments.

**Not yet:** real SMS, WhatsApp ordering, spoken reviews, the same dish batched across orders.
