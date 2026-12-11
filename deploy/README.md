# Running shop.golla.in from the laptop

Arena 21 stays exactly as it is. This folder runs the **same app** on the laptop, with a copy of Arena 21's data and
settings, and can point `shop.golla.in` at the laptop or back at Arena 21 with one command each way.

```
./deploy/laptop.sh pull            # copy Arena 21's data/ and .env here (read-only on Arena 21)
./deploy/laptop.sh up              # build and start the app on http://localhost:3100
./deploy/laptop.sh status | logs | down | backup

./deploy/laptop.sh tunnel-create   # once: a new Cloudflare tunnel "shop-laptop" (touches no DNS, no existing tunnel)
./deploy/laptop.sh cutover         # pull fresh data, start the app and tunnel, point shop.golla.in at the laptop
./deploy/laptop.sh rollback        # point shop.golla.in back at Arena 21 (laptop data is saved to deploy/backups/ first)
```

## What Arena 21 runs (read on 2026-12-11)

| | |
|---|---|
| App | `/home/dead/chitragupta`, `chitragupta.service`: `node --env-file=.env server.js`, port **3100**, `Restart=always`, user `dead` |
| Mode | `TENANCY=multi`, `PAYMENT_MODE=mock`, Sarvam voice and Groq parsing on, WhatsApp (Twilio) on, phone orders on shop `ZQ8N3B` |
| Data | `data/` (4 shops, `secret.key`) next to the code; backups in `/home/dead/chitragupta-backups/` |
| Public address | Cloudflare tunnel **`arena21`** (`ecc91fc5-78f8-49d0-ad54-2b2e2226abc3`), run by `cloudflared.service` with a token. That tunnel also carries your other hostnames (photos, adb, api, thisqr), so its token is **never** copied here |
| Not in git (until now) | `src/whatsapp.js`, `docs/WHATSAPP.md`, `test/whatsapp.test.js` and the hooks in `server.js`, `orders.js`, `phrases.js`, plus ffmpeg in the Dockerfile. They are merged into this repo now |

## How the switch works

`shop.golla.in` is a DNS record pointing at a tunnel. `cutover` creates a record pointing at the laptop's own tunnel
(`shop-laptop`); `rollback` points it back at `arena21`. Arena 21's app and tunnel keep running the whole time, so nothing
there changes in either direction. DNS changes take effect within a minute or so.

- **Data:** `cutover` takes a fresh copy of Arena 21's data. Orders taken on the laptop afterwards do not exist on Arena 21,
  so `rollback` saves them to `deploy/backups/` first. Arena 21 does not get them back automatically.
- **Secrets:** `deploy/arena21/` holds Arena 21's `.env` and `secret.key`. It is git-ignored and in `.dockerignore`. Treat it like the server.
- **Laptop must stay on** while shop.golla.in points at it. Sleep or no network means the site is down; `rollback` fixes that.
- **Twilio and the voice agent** keep calling `shop.golla.in`, so they follow the switch with no changes.

## Moving back to Arena 21 for good

Deploy from git (not rsync): build with the Dockerfile (`docker compose up -d --build` in the repo root, port 3100) and mount the
same `data/`. Then `rollback`.
