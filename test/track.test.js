// Customer-facing side of the estimates: ready-by range before paying, busy level, pause when too busy, and the live tracker.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const PORT = 4300 + Math.floor(Math.random() * 100), data = mkdtempSync(join(tmpdir(), "chitragupta-track-"));
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT), DATA_DIR: data, SHOP: "canteen", PARSER: "rules", PAYMENT_MODE: "mock", TENANCY: "single" }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`, J = { "Content-Type": "application/json" };
const post = (p, o) => fetch(base + p, { method: "POST", headers: J, body: JSON.stringify(o || {}) });
const get = (p) => fetch(base + p).then((r) => r.json());
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const page = await get("/api/self/-"), item = page.items.find((i) => i.price && !i.soldOut);
  assert.equal(page.queue.level, "quiet"); assert.equal(page.queue.paused, false);
  const sess = async () => (await get("/api/self/-")).session, order = (n = 1) => post("/api/self/-/checkout", { cart: [{ id: item.id, qty: n }], session: sess.cache }).then((r) => r.json());

  // before ordering: the estimate for THIS cart
  const e1 = await (await post("/api/self/-/estimate", { cart: [{ id: item.id, qty: 1 }] })).json(); assert.ok(e1.estimate.lo >= 1 && e1.estimate.hi > e1.estimate.lo, JSON.stringify(e1));
  const e3 = await (await post("/api/self/-/estimate", { cart: [{ id: item.id, qty: 3 }] })).json(); assert.ok(e3.estimate.hi > e1.estimate.hi, "a bigger order is estimated longer");

  // place and track: waiting for payment, then being prepared with a range and the pickup code
  sess.cache = await sess(); const co = await order(); assert.ok(co.estimate.hi > 0 && co.payUrl);
  const tok = co.payUrl.split("/").pop(); let t = await get(`/api/track/${tok}`);
  assert.equal(t.status, "awaiting_payment"); assert.equal(t.pin, null, "no pickup code before it is paid"); assert.ok(t.eta.hi > 0);
  await post(co.payUrl + "/confirm"); t = await get(`/api/track/${tok}`);
  assert.equal(t.status, "cooking"); assert.equal(t.paid, true); assert.equal(t.pin, co.pin, "the code is on the customer's own tracker"); assert.ok(t.eta.hi > 0 && t.late === false && t.ahead === 0);
  assert.equal((await fetch(base + "/api/track/not.valid")).status, 404);

  // the kitchen sees the same order with its remaining time and a busy level
  const k = await get("/api/kitchen"); const mine = k.orders.find((o) => o.number === co.number); assert.ok(mine.eta.hi > 0 && mine.late === false); assert.ok(k.queue.ahead >= 1);

  // too busy: the owner's limit pauses new self-orders with a clear message
  assert.equal((await post("/api/shop/limits", { orderMin: 5, payMin: 10, maxWaitMin: 1 })).status, 200);
  for (let i = 0; i < 3; i++) { sess.cache = await sess(); const c = await order(2); if (c.payUrl) await post(c.payUrl + "/confirm"); }
  const q = (await get("/api/self/-")).queue; assert.equal(q.paused, true, JSON.stringify(q)); assert.ok(["busy", "very busy"].includes(q.level));
  sess.cache = await sess(); const busy = await post("/api/self/-/checkout", { cart: [{ id: item.id, qty: 1 }], session: sess.cache }); assert.equal(busy.status, 503); assert.match((await busy.json()).error, /very busy/);
  assert.equal((await post("/api/shop/limits", { orderMin: 5, payMin: 10, maxWaitMin: 0 })).status, 200); assert.equal((await get("/api/self/-")).queue.paused, false, "0 turns the pause off");
  assert.equal((await post("/api/shop/limits", { orderMin: 5, payMin: 10, maxWaitMin: 999 })).status, 409);
  // the page for the tracker opens
  const pageHtml = await fetch(base + "/track/" + tok); assert.equal(pageHtml.status, 200); assert.match(await pageHtml.text(), /<div id="root">/);
  console.log("track ok");
} finally { server.kill(); }
