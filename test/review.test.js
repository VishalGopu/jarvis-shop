// Customer review: spoken fixed questions, one review per order, only after the order is paid or ready, and the owner's summary.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const data = mkdtempSync(join(tmpdir(), "chitragupta-review-")); const PORT = 3950 + Math.floor(Math.random() * 40);
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(PORT), DATA_DIR: data, SHOP: "canteen", PARSER: "rules", PAYMENT_MODE: "mock", TENANCY: "single" }, stdio: ["ignore", "ignore", "inherit"] });
const base = `http://127.0.0.1:${PORT}`, J = { "Content-Type": "application/json" };
const post = (p, o) => fetch(base + p, { method: "POST", headers: J, body: JSON.stringify(o || {}) });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/api/health")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  const page = await (await fetch(base + "/api/self/-")).json(), item = page.items.find((i) => i.price && !i.soldOut);
  const co = await (await post("/api/self/-/checkout", { cart: [{ id: item.id, qty: 1 }], session: page.session })).json();
  const tok = co.payUrl.split("/").pop(), api = `/api/review/${tok}`;

  assert.equal((await fetch("/api/review/bad.token".replace("/api", base + "/api"))).status, 404, "a made-up link is refused");
  let info = await (await fetch(base + api)).json(); assert.equal(info.canReview, false, "not before it is paid");
  assert.equal((await post(api, { quantity: "ok", quality: 5 })).status, 400);
  await post(co.payUrl + "/confirm");                                                    // mock payment
  info = await (await fetch(base + api)).json(); assert.equal(info.canReview, false, "paid is not enough: the review is for after the order is collected");
  assert.equal((await post(api, { quantity: "ok", quality: 5 })).status, 400);
  const num = co.number;
  await post("/api/ready", { number: num }); await post("/api/deliver", { number: num, pin: co.pin });
  info = await (await fetch(base + api)).json(); assert.equal(info.canReview, true, "after it is delivered"); assert.equal(info.reviewed, false);
  assert.equal((await post(api, {})).status, 400, "an empty review is not saved");

  // the agent's questions are fixed phrases in the customer's language
  const ask = await (await post(api + "/speak", { key: "ask", lang: "te-IN" })).json(); assert.match(ask.text, /నాణ్యత/);
  assert.match((await (await post(api + "/speak", { key: "sorry", lang: "en-IN" })).json()).text, /went wrong/);
  assert.equal((await post(api + "/speak", { key: "free text", lang: "en-IN" })).status, 400);

  assert.equal((await post(api, { quantity: "lots", quality: 4 })).status, 400, "quantity must be one of the three");
  assert.equal((await post(api, { quantity: "ok", quality: 9 })).status, 400, "quality is 1 to 5");
  const ok = await post(api, { quantity: "less", quality: 2, comment: "  Portion was small  " }); assert.equal(ok.status, 200);
  assert.equal((await post(api, { quantity: "ok", quality: 5 })).status, 409, "one review per order");
  assert.equal((await (await fetch(base + api)).json()).reviewed, true);

  const f = (await (await fetch(base + "/api/insights")).json()).facts.feedback;
  assert.equal(f.n, 1); assert.equal(f.avgQuality, 2); assert.equal(f.qty.less, 1); assert.equal(f.recent[0].comment, "Portion was small");
  // all three parts are optional on their own
  const co2 = await (await post("/api/self/-/checkout", { cart: [{ id: item.id, qty: 1 }], session: (await (await fetch(base + "/api/self/-")).json()).session })).json(); const t2 = co2.payUrl.split("/").pop();
  await post(co2.payUrl + "/confirm"); await post("/api/ready", { number: co2.number }); await post("/api/deliver", { number: co2.number, pin: co2.pin });
  assert.equal((await post(`/api/review/${t2}`, { comment: "Tasty" })).status, 200, "a comment alone is a review");
  const g = (await (await fetch(base + "/api/insights")).json()).facts.feedback; assert.equal(g.n, 2); assert.equal(g.avgQuality, 2, "average counts only the stars that were given");
  const pageHtml = await fetch(base + "/review/" + tok); assert.equal(pageHtml.status, 200, "the review page itself opens (the link has a dot in it)"); assert.match(await pageHtml.text(), /<div id="root">/);
  console.log("review ok");
} finally { server.kill(); }
