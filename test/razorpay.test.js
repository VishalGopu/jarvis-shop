// PAYMENT_MODE=razorpay against a stand-in Razorpay API: the QR opens the pay page, and only a captured payment for the exact amount pays the order.
import assert from "node:assert/strict";
import http from "node:http"; import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";

const rz = { orders: new Map(), payments: [], seen: [] };
const api = http.createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
    rz.seen.push(`${req.method} ${req.url}`); const send = (code, o) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.headers.authorization !== "Basic " + Buffer.from("rzp_test_abc:sekret").toString("base64")) return send(401, { error: { description: "Authentication failed" } });
    if (req.method === "POST" && req.url === "/orders") { const o = JSON.parse(b), id = "order_" + (rz.orders.size + 1); rz.orders.set(id, o); return send(200, { id, ...o }); }
    const m = req.url.match(/^\/orders\/(\w+)\/payments$/); if (m) return send(200, { items: rz.payments.filter((p) => p.order_id === m[1]) });
    send(404, { error: { description: "not found" } });
  });
});
await new Promise((r) => api.listen(0, "127.0.0.1", r));
const PORT = 3400 + Math.floor(Math.random() * 400), data = mkdtempSync(join(tmpdir(), "chitragupta-rzp-"));
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT), DATA_DIR: data, SHOP: "canteen", PARSER: "rules", PAYMENT_MODE: "razorpay", RAZORPAY_KEY_ID: "rzp_test_abc", RAZORPAY_KEY_SECRET: "sekret", RAZORPAY_API_URL: `http://127.0.0.1:${api.address().port}`, PUBLIC_URL: `http://127.0.0.1:${PORT}`, TENANCY: "single" }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`;
const post = (p, o) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o || {}) });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const cfg = await (await fetch(base + "/api/config")).json();
  assert.equal(cfg.payMode, "razorpay"); assert.equal(cfg.mock, false, "no simulate button when Razorpay is the payment");
  const item = cfg.menu.items.find((i) => i.price) || cfg.menu.items[0];
  const co = await (await post("/api/checkout", { cart: [{ id: item.id, qty: 1 }], lang: "en-IN" })).json();
  assert.ok(co.order && co.qr && co.payUrl, JSON.stringify(co).slice(0, 200));
  assert.match(co.payUrl, /\/pay\/[^/]+$/);
  const rzOrder = [...rz.orders.values()][0]; assert.equal(rzOrder.amount, Math.round(co.order.total * 100)); assert.equal(rzOrder.currency, "INR");

  const page = await fetch(co.payUrl); const html = await page.text();
  assert.equal(page.status, 200); assert.match(html, /checkout\.razorpay\.com/); assert.match(html, /rzp_test_abc/); assert.match(html, /Test mode/);
  assert.doesNotMatch(html, /sekret/, "the secret never reaches the browser");
  assert.equal(rz.orders.size, 1, "opening the page reuses the same Razorpay order");

  const confirm = () => fetch(co.payUrl + "/confirm", { method: "POST" });
  assert.equal((await confirm()).status, 402, "not paid yet");
  const orderId = "order_1";
  rz.payments.push({ id: "pay_1", order_id: orderId, status: "failed", amount: rzOrder.amount });
  assert.equal((await confirm()).status, 402, "a failed payment does not count");
  rz.payments.push({ id: "pay_2", order_id: orderId, status: "captured", amount: rzOrder.amount - 100 });
  assert.equal((await confirm()).status, 402, "the wrong amount does not count");
  rz.payments.push({ id: "pay_3", order_id: orderId, status: "captured", amount: rzOrder.amount });
  const ok = await confirm(); assert.equal(ok.status, 200); assert.equal((await ok.json()).ok, true);
  const again = await (await confirm()).json(); assert.equal(again.ok, true, "confirming twice is harmless");
  assert.match(await (await fetch(co.payUrl)).text(), /Payment received/);
  console.log("razorpay ok");
} finally { server.kill(); api.close(); }
