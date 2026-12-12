// Customer self-order page: time-to-order limit (signed session), pay timeout, owner-changeable limits, and the timing numbers.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const data = mkdtempSync(join(tmpdir(), "chitragupta-self-")); const PORT = 3800 + Math.floor(Math.random() * 150);
Object.assign(process.env, { DATA_DIR: data, SHOP: "canteen", PARSER: "rules", PAYMENT_MODE: "mock", TENANCY: "single" });
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`, J = { "Content-Type": "application/json" };
const post = (p, o) => fetch(base + p, { method: "POST", headers: J, body: JSON.stringify(o || {}) });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const page = await (await fetch(base + "/api/self/-")).json();
  assert.equal(page.orderMin, 5); assert.equal(page.payMin, 10); assert.ok(page.session && page.items.length); assert.equal(page.payOnline, true);
  assert.ok(!("aliases" in page.items[0]) && !("stock" in page.items[0]), "only public menu fields");
  const item = page.items.find((i) => i.price && !i.soldOut), cart = [{ id: item.id, qty: 2 }];

  // owner changes the two limits (single mode has no login); bad values are refused
  assert.equal((await post("/api/shop/limits", { orderMin: 0, payMin: 10 })).status, 409);
  assert.equal((await post("/api/shop/limits", { orderMin: 2, payMin: 61 })).status, 409);
  const set = await post("/api/shop/limits", { orderMin: 2, payMin: 3 }); assert.equal(set.status, 200);
  const page2 = await (await fetch(base + "/api/self/-")).json(); assert.equal(page2.orderMin, 2); assert.equal(page2.payMin, 3);

  // time to order: a session older than the limit is refused, a forged one too
  const T = await import("../src/tenants.js");
  const old = T.selfToken("default", Date.now() - 3 * 60e3);
  const late = await post("/api/self/-/checkout", { cart, session: old }); assert.equal(late.status, 410); assert.equal((await late.json()).restart, true);
  assert.equal((await post("/api/self/-/checkout", { cart, session: "x.y" })).status, 400);

  // time is up: the page asks once (spoken, in the customer's language); "yes" gives one short extension, then it stops
  const spoken = await (await post("/api/self/-/speak", { key: "timeup", lang: "hi-IN" })).json(); assert.match(spoken.text, /मिनट/); assert.ok(spoken.text.includes("Campus Bites"));
  assert.match((await (await post("/api/self/-/speak", { key: "final", lang: "en-IN" })).json()).text, /step aside/);
  assert.equal((await post("/api/self/-/speak", { key: "anything else", lang: "en-IN" })).status, 400, "only fixed phrases are spoken");
  assert.equal((await post("/api/self/-/extend", { session: page2.session })).status, 409, "no extra time while there is still time");
  const justUp = T.selfToken("default", Date.now() - 2 * 60e3 - 10000);
  const ext = await post("/api/self/-/extend", { session: justUp }); assert.equal(ext.status, 200); const extJ = await ext.json(); assert.equal(extJ.extMin, 2);
  assert.equal((await post("/api/self/-/extend", { session: extJ.session })).status, 409, "the extra time is given once");
  assert.equal((await post("/api/self/-/checkout", { cart, session: justUp })).status, 410, "without the extension the order is refused");
  const extOrder = await post("/api/self/-/checkout", { cart, session: extJ.session }); assert.equal(extOrder.status, 200, "inside the extra time it goes through");
  const tooLate = T.selfToken("default", Date.now() - 5 * 60e3, 1); assert.equal((await post("/api/self/-/checkout", { cart, session: tooLate })).status, 410, "after the extra time it stops");
  assert.equal((await post("/api/shop/limits", { orderMin: 2, payMin: 3, extMin: 9 })).status, 409, "extra time is 1 to 5 minutes");

  // a good order: stamped with how long the customer took, then paid on the pay page
  await new Promise((r) => setTimeout(r, 1200));
  const ok = await post("/api/self/-/checkout", { cart, session: page2.session }); assert.equal(ok.status, 200);
  const co = await ok.json(); assert.ok(co.payUrl.startsWith("/pay/") && co.number && co.pin && co.total === item.price * 2);
  const html = await (await fetch(base + co.payUrl)).text(); assert.match(html, /Pay within/);
  const paid = await post(co.payUrl + "/confirm"); assert.equal((await paid.json()).ok, true);

  const f = (await (await fetch(base + "/api/insights")).json()).facts.today.timing;
  assert.ok(f.orderN === 1 && f.orderSec >= 1 && f.orderSec < 60, "ordering time recorded: " + JSON.stringify(f));
  assert.ok(f.payN === 1 && f.paySec >= 0, "payment time recorded");
  console.log("self-order http ok");
} finally { server.kill(); }

// pay timeout (in process): an unpaid self-order is cancelled after the owner's limit and its stock comes back
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-self2-"));
const O = await import("../src/orders.js"); const { menu, createOrder, expireUnpaidPhone, setLimits, getLimits } = O;
const m = menu.items.find((i) => i.price && i.stock != null) || menu.items.find((i) => i.price); const before = m.stock;
O.setLimits({ orderMin: 5, payMin: 4 }); assert.deepEqual(getLimits(), { orderMin: 5, payMin: 4, extMin: 2, maxWaitMin: 0, workers: 1, queue: "smart", capMin: 0, slotMin: 0, slotCap: 5 });
const a = createOrder([{ id: m.id, qty: 1 }], "en-IN", "", { source: "self", orderMs: 20000 }), c = createOrder([{ id: m.id, qty: 1 }], "en-IN");
assert.equal(expireUnpaidPhone(a.createdAt + 3 * 60e3).length, 0, "still inside the pay limit");
const gone = expireUnpaidPhone(a.createdAt + 5 * 60e3); assert.equal(gone.length, 1); assert.equal(a.status, "cancelled"); assert.equal(a.expired, true);
assert.equal(c.status, "awaiting_payment", "counter orders are not auto-cancelled by this limit");
if (before != null) assert.equal(m.stock, before - 1, "the cancelled order's stock is back (only the counter order holds one)");
console.log("self-order limits ok");
