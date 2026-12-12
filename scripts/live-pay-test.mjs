// Live payment test with the real code path:  node --env-file=.env scripts/live-pay-test.mjs [rupees]
// Shows a UPI QR for a small order in an image viewer, waits for the bank's credit mail, and closes the window the moment it arrives.
import { spawn } from "node:child_process"; import { writeFileSync, mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR ||= mkdtempSync(join(tmpdir(), "chitragupta-live-")); process.env.SHOP ||= "kirana"; process.env.PARSER ||= "rules";
if (process.env.PAYMENT_MODE !== "email") { console.error("Set PAYMENT_MODE=email in .env first."); process.exit(1); }
const { startMailWatcher, stopMailWatcher } = await import("../src/bankmail.js"), { createQr, verifyPaid } = await import("../src/pay.js"), O = await import("../src/orders.js");
const rupees = +process.argv[2] || 1, started = Date.now(), t = () => `[${((Date.now() - started) / 1000).toFixed(0).padStart(3)}s]`;
const log = (m) => console.log(`${t()} ${m}`);

startMailWatcher((m) => log(`mail: ${m}`));
const o = O.createOrder([{ id: O.menu.items[0].id, qty: 1 }]); o.total = rupees;           // a test order for exactly this amount
const svg = Buffer.from((await createQr(o)).split(",")[1], "base64"), file = join(process.env.DATA_DIR, "pay-qr.svg"); writeFileSync(file, svg);
o.qrAt -= (+process.env.LIVE_BACKDATE_MIN || 0) * 60e3;   // after a restart: still count a payment made in the last few minutes
log(`QR ready: pay Rs ${(o.payPaise / 100).toFixed(2)} to ${process.env.UPI_ID}  (order ${o.id})`);
const viewer = spawn(process.env.QR_VIEWER || "gwenview", [file], { stdio: "ignore" }); viewer.on("error", (e) => log(`could not open a viewer: ${e.message} (file: ${file})`));
const close = async (code) => { try { viewer.kill(); } catch {} await stopMailWatcher(); process.exit(code); };

const limit = (+process.env.LIVE_TEST_MIN || 10) * 60e3;
for (;;) {
  if (await verifyPaid(o)) { log(`PAYMENT CONFIRMED by the bank's mail: Rs ${(o.payPaise / 100).toFixed(2)}. Closing the window.`); await close(0); }
  if (Date.now() - started > limit) { log("no payment seen, giving up. Closing the window."); await close(1); }
  await new Promise((r) => setTimeout(r, 1000));
}
