// Bank credit alerts by e-mail: the shop's bank mails "credited Rs 80.00 ... Ref 1234" for every UPI payment received.
// This module reads that mailbox (IMAP), turns each mail into a payment event, and lets the payment adapter claim it for an order.
// It never trusts a mail that is not from the bank's domain and (by default) does not pass DKIM/SPF as reported by the mail provider.
const env = (k, d = "") => process.env[k] ?? d;
const domain = () => env("BANK_ALERT_DOMAIN", "sbi.co.in").toLowerCase().replace(/^@/, "");
const AMOUNT = "(?:rs\\.?|inr|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)";

export const toPaise = (s) => Math.round(parseFloat(String(s).replace(/,/g, "")) * 100);

// Money-received mails only. Returns { paise, utr } or null. Understands "credited by Rs X" wording and the table layout
// Union Bank uses ("... TRANSACTION ALERT ... 2. Amount : Rs. 50.00 ... 4. Transaction ID/RRN : 100000000001 ... Credit Account Number").
export function parseAlert(text) {
  const t = String(text || "").replace(/\s+/g, " ");
  const debit = /debit transaction alert|debit account number|debited (?:by|with|for|from)/i.test(t), credit = /credit transaction alert|credit account number|credited|received/i.test(t);
  if (debit && !credit) return null;                                  // money going out is never a payment received
  const m = t.match(new RegExp(`credit(?:ed)?\\s*(?:by|with|for|of|:)?\\s*${AMOUNT}`, "i")) || t.match(new RegExp(`${AMOUNT}\\s*(?:has been |is |was )?(?:credited|received)`, "i")) || t.match(new RegExp(`(?:received|deposited)\\s*(?:a payment of |payment of )?${AMOUNT}`, "i"))
    || (credit && t.match(new RegExp(`amount\\s*(?:\\(inr\\))?\\s*[:\\-]\\s*${AMOUNT}`, "i")));
  if (!m) return null;
  const utr = (t.match(/(?:ref(?:erence)?\.?\s*(?:no\.?|number|id)?|utr|rrn|txn\s*id)\s*[:.\-#]?\s*(\d{9,18})/i) || t.match(/\b(\d{12})\b/) || [])[1] || null;
  const paise = toPaise(m[1]);
  return paise > 0 ? { paise, utr } : null;
}

// Is this mail really from the bank? sender domain must match, and the provider's Authentication-Results must show dkim/spf pass for that domain.
export function trusted({ from, authResults }, d = domain(), requireAuth = env("EMAIL_REQUIRE_AUTH", "1") !== "0") {
  const addr = String(from || "").toLowerCase().match(/[\w.+-]+@([\w.-]+)/); const fromDom = addr && addr[1];
  const ends = (h) => !!h && (h === d || h.endsWith("." + d));
  if (!ends(fromDom)) return { ok: false, why: `sender ${fromDom || from} is not @${d}` };
  if (!requireAuth) return { ok: true };
  const a = String(authResults || "").toLowerCase();
  const dkim = [...a.matchAll(/dkim=pass[^;]*?header\.(?:d|i)=@?([\w.-]+)/g)].some((x) => ends(x[1]));
  const spf = [...a.matchAll(/spf=pass[^;]*?smtp\.mailfrom=(?:[\w.+-]*@)?([\w.-]+)/g)].some((x) => ends(x[1]));
  return dkim || spf ? { ok: true } : { ok: false, why: "no DKIM/SPF pass for the bank's domain (set EMAIL_REQUIRE_AUTH=0 only for testing)" };
}

// ---- payment events and the amounts waiting for them ----
const events = [];                       // { paise, utr, at, used }
const pending = new Map();               // paise -> { key, at }   (an amount is held by one open order at a time, across shops)
const HOLD_MS = 30 * 60e3, KEEP_MS = 24 * 3600e3;
const prune = (now = Date.now()) => { for (let i = events.length - 1; i >= 0; i--) if (now - events[i].at > KEEP_MS) events.splice(i, 1); for (const [p, h] of pending) if (now - h.at > HOLD_MS) pending.delete(p); };

export function addEvent({ paise, utr = null, at = Date.now() }) {
  if (utr && events.some((e) => e.utr === utr)) return false;          // the same alert read twice
  events.push({ paise, utr, at, used: false }); prune(); return true;
}

// The amount the customer must pay for this order. Normally the exact total; if another open order holds it, a few paise more so the two stay apart.
export function reserve(key, totalRupees, now = Date.now()) {
  prune(now); const base = toPaise(totalRupees);
  for (const [p, h] of pending) if (h.key === key) { h.at = now; return p; }
  for (let k = 0; k < 100; k++) if (!pending.has(base + k)) { pending.set(base + k, { key, at: now }); return base + k; }
  throw new Error("too many open orders with the same amount");
}

// Claims a matching, unused credit that arrived after the QR was shown (2 minutes of clock slack). True once per payment.
export function claim(key, paise, since) {
  const e = events.find((x) => !x.used && x.paise === paise && x.at >= since - 120e3);
  if (!e) return false;
  e.used = true; if (pending.get(paise)?.key === key) pending.delete(paise); return true;
}
export const resetForTests = () => { events.length = 0; pending.clear(); };

// ---- the mailbox watcher ----
let timer = null, client = null, seen = new Set(), status = { on: false, last: null, error: null };
export const watcherStatus = () => ({ ...status });

export function mailConfig() {
  const c = { host: env("EMAIL_IMAP_HOST", "imap.gmail.com"), port: +env("EMAIL_IMAP_PORT", "993"), user: env("EMAIL_IMAP_USER"), pass: env("EMAIL_IMAP_PASS") };
  return c.user && c.pass ? c : null;
}

async function poll(log) {
  const { ImapFlow } = await import("imapflow"), { simpleParser } = await import("mailparser"), cfg = mailConfig();
  if (!client || !client.usable) {
    client = new ImapFlow({ host: cfg.host, port: cfg.port, secure: true, auth: { user: cfg.user, pass: cfg.pass }, logger: false });
    client.on("error", () => {}); await client.connect(); seen = new Set();
  }
  const lock = await client.getMailboxLock(env("EMAIL_FOLDER", "INBOX"));
  try {
    const since = new Date(Date.now() - 24 * 3600e3), uids = await client.search({ since, from: domain() }, { uid: true });
    for (const uid of uids || []) {
      if (seen.has(uid)) continue; seen.add(uid);
      const msg = await client.fetchOne(uid, { source: true, internalDate: true }, { uid: true }), mail = await simpleParser(msg.source);
      const auth = [].concat(mail.headers.get("authentication-results") || []).map((h) => (typeof h === "string" ? h : h.text || "")).join("; ");
      const from = mail.from?.value?.[0]?.address || "", tr = trusted({ from, authResults: auth });
      if (!tr.ok) { log(`bank mail ignored: ${tr.why}`); continue; }
      const p = parseAlert(`${mail.subject || ""} ${mail.text || (mail.html || "").replace(/<[^>]+>/g, " ")}`);
      if (!p) continue;                                                    // a statement, OTP or debit alert: not a payment received
      const at = (mail.date || msg.internalDate || new Date()).getTime();
      if (addEvent({ paise: p.paise, utr: p.utr, at })) log(`credit seen: Rs ${(p.paise / 100).toFixed(2)}${p.utr ? ` ref ${p.utr}` : ""}`);
    }
    status = { on: true, last: Date.now(), error: null };
  } finally { lock.release(); }
}

export function startMailWatcher(log = console.log) {
  const cfg = mailConfig();
  if (!cfg) { log("payment mode 'email' needs EMAIL_IMAP_USER and EMAIL_IMAP_PASS in .env"); return false; }
  if (timer) return true;
  const every = Math.max(2, +env("EMAIL_POLL_SEC", "5")) * 1000;
  const tick = async () => { try { await poll(log); } catch (e) { status = { on: false, last: status.last, error: e.message }; log(`mailbox check failed: ${e.message}`); try { await client?.logout(); } catch {} client = null; } timer = setTimeout(tick, every); timer.unref?.(); };
  tick(); return true;
}
export const stopMailWatcher = async () => { clearTimeout(timer); timer = null; try { await client?.logout(); } catch {} client = null; };
