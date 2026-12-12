// Handing an order over needs the customer's pickup code. Only the owner can skip it; the code is never spoken at the counter.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-hand-")); const { say } = await import("../src/phrases.js");
for (const l of ["en-IN", "hi-IN", "te-IN"]) assert.ok(!/\d/.test(say(l).paid(105, "screen")) || /105/.test(say(l).paid(105, "screen")), "only the order number is spoken");
assert.ok(!/1 2 3 4/.test(say("en-IN").paid(105, "screen")) && /screen/.test(say("en-IN").paid(105, "screen")), "the counter says the code is on the screen");

const PORT = 4100 + Math.floor(Math.random() * 100);
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT), PARSER: "rules", PAYMENT_MODE: "mock", TENANCY: "multi" }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`, J = { "Content-Type": "application/json" };
const call = (tok, p, o) => fetch(base + p, { method: "POST", headers: { ...J, Authorization: "Bearer " + tok }, body: JSON.stringify(o || {}) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const made = await (await fetch(base + "/api/shops", { method: "POST", headers: J, body: JSON.stringify({ name: "Test Canteen", profile: "canteen", pin: "246810" }) })).json(), code = made.shop.code;
  const join = async (role, pin) => (await (await fetch(base + "/api/join", { method: "POST", headers: J, body: JSON.stringify({ code, role, pin }) })).json()).token;
  const counter = await join("counter"), kitchen = await join("kitchen"), owner = await join("owner", "246810");
  const item = (await (await fetch(base + "/api/config", { headers: { Authorization: "Bearer " + counter } })).json()).menu.items.find((i) => i.price);
  // a paid, ready order and the code the customer was given (it is on the counter screen only, never in a view)
  const ready = async () => { const c = await call(counter, "/api/checkout", { cart: [{ id: item.id, qty: 1 }], lang: "en-IN" }); assert.ok(!("pin" in c.order), "the code is not in the order view");
    await call(counter, `/api/order/${c.order.id}/mock-pay`); const st = await fetch(base + `/api/order/${c.order.id}`, { headers: { Authorization: "Bearer " + counter } }).then((r) => r.json()); await call(kitchen, "/api/ready", { number: c.order.number }); return { num: c.order.number, pin: st.pin }; };
  const A = await ready(); assert.ok(A.pin, "the counter screen is given the pickup code once paid");

  assert.equal((await call(kitchen, "/api/deliver", { number: A.num })).status, 403, "no code: refused");
  assert.equal((await call(kitchen, "/api/deliver", { number: A.num, pin: "0000" })).error, "wrong pickup code");
  assert.equal((await call(kitchen, "/api/deliver", { number: A.num, override: true })).status, 403, "the kitchen cannot skip the code");
  assert.equal((await call(counter, "/api/deliver", { number: A.num, override: true })).status, 403, "nor can the counter");
  assert.equal((await call(kitchen, "/api/deliver", { number: A.num, override: true, ownerPin: "000000" })).error, "Wrong owner PIN.");
  const ok = await call(kitchen, "/api/deliver", { number: A.num, pin: A.pin }); assert.equal(ok.delivered, true, "the right code hands it over");

  // guessing is stopped: after 5 wrong codes the order is locked
  const B = await ready(); for (let i = 0; i < 5; i++) await call(kitchen, "/api/deliver", { number: B.num, pin: "1" + i });
  const locked = await call(kitchen, "/api/deliver", { number: B.num, pin: B.pin }); assert.equal(locked.status, 403); assert.match(locked.error, /Too many wrong codes/, "even the right code is refused once locked");
  // lost code: the owner's PIN on a kitchen device, or an owner device, can hand it over
  const viaPin = await call(kitchen, "/api/deliver", { number: B.num, override: true, ownerPin: "246810" }); assert.equal(viaPin.delivered, true);
  const C = await ready(); assert.equal((await call(owner, "/api/deliver", { number: C.num, override: true })).delivered, true, "the owner device can");
  console.log("handover ok");
} finally { server.kill(); }
