// Checks the bank-mail setup without starting the app:  node --env-file=.env scripts/check-mail.mjs
// Logs in to the mailbox, lists the latest mails from the bank's domain and shows how each one is read (payment, ignored, or not a credit).
import { ImapFlow } from "imapflow"; import { simpleParser } from "mailparser";
import { mailConfig, parseAlert, trusted } from "../src/bankmail.js";
const cfg = mailConfig(); if (!cfg) { console.error("Set EMAIL_IMAP_USER and EMAIL_IMAP_PASS in .env"); process.exit(1); }
const d = (process.env.BANK_ALERT_DOMAIN || "sbi.co.in").replace(/^@/, "");
const c = new ImapFlow({ host: cfg.host, port: cfg.port, secure: true, auth: { user: cfg.user, pass: cfg.pass }, logger: false }); c.on("error", () => {});
try { await c.connect(); } catch (e) { console.error(`Could not log in: ${e.message}\nGmail needs an app password (Google Account > Security > 2-Step Verification > App passwords) and IMAP enabled.`); process.exit(1); }
const lock = await c.getMailboxLock(process.env.EMAIL_FOLDER || "INBOX");
try {
  const uids = ((await c.search({ from: d }, { uid: true })) || []).slice(-10);
  console.log(`Logged in as ${cfg.user}. ${uids.length ? `Last ${uids.length} mails from @${d}:` : `No mails from @${d} found. Check BANK_ALERT_DOMAIN and that the bank sends e-mail alerts.`}\n`);
  for (const uid of uids) {
    const mail = await simpleParser((await c.fetchOne(uid, { source: true }, { uid: true })).source);
    const auth = [].concat(mail.headers.get("authentication-results") || []).map((h) => (typeof h === "string" ? h : h.text || "")).join("; ");
    const from = mail.from?.value?.[0]?.address || "", tr = trusted({ from, authResults: auth }), p = parseAlert(`${mail.subject || ""} ${mail.text || (mail.html || "").replace(/<[^>]+>/g, " ")}`);
    console.log(`${mail.date?.toISOString().slice(0, 16)}  ${from}\n  subject: ${mail.subject}\n  trusted: ${tr.ok ? "yes" : "NO - " + tr.why}\n  reads as: ${p ? `payment received Rs ${(p.paise / 100).toFixed(2)}${p.utr ? ` ref ${p.utr}` : ""}` : "not a credit alert"}\n`);
  }
} finally { lock.release(); await c.logout(); }
