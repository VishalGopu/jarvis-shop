// Ready-time estimates: one model that adapts to how the shop works (dish by dish, whole order, instant), learns, flags delays and pauses when busy.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-eta-")); process.env.SHOP = "canteen"; process.env.PARSER = "rules";
const O = await import("../src/orders.js"); const K = await import("../src/kitchen.js"); const E = await import("../src/eta.js");
const { menu, orders, createOrder, markPaid, setCatalog, setLimits, setShop, markOrderReady, cancelOrder, priceCart, itemById } = O;
const { cur } = await import("../src/tenant.js");
const est = (cart) => E.estimateCart(priceCart(cart).lines);
const clear = () => orders.filter((o) => ["awaiting_payment", "cooking", "ready"].includes(o.status)).forEach((o) => { o.status = "delivered"; });
const lines = menu.items.slice(0, 4).map((i) => i.id);   // a few dishes of the canteen
const [a, b, c] = lines;

// 1. dish by dish: empty kitchen, one worker. Default time for the shop type, quantity helps less than linearly, a range not a point
let e1 = est([{ id: a, qty: 1 }]); assert.equal(e1.min, 4); assert.ok(e1.lo <= 4 && e1.hi > 4 && e1.hi <= 8, JSON.stringify(e1));
assert.ok(est([{ id: a, qty: 3 }]).min < 3 * 4, "three plates take less than three times as long"); assert.ok(est([{ id: a, qty: 3 }]).min > 4);

// 2. parallel workers: an order with two dishes is as slow as its slowest dish with two cooks, the sum with one
assert.equal(est([{ id: a, qty: 1 }, { id: b, qty: 1 }]).min, 8, "one worker: dishes one after another");
setLimits({ orderMin: 5, payMin: 10, workers: 2 }); assert.equal(est([{ id: a, qty: 1 }, { id: b, qty: 1 }]).min, 4, "two workers: side by side"); setLimits({ orderMin: 5, payMin: 10, workers: 1 });

// 3. the owner's own time wins; the queue ahead adds to the wait
const items = menu.items.map((i) => ({ ...i })); items.find((i) => i.id === a).prepMin = 10; setCatalog(items); assert.equal(est([{ id: a, qty: 1 }]).min, 10);
const first = createOrder([{ id: a, qty: 1 }], "en-IN"); markPaid(first);
assert.equal(first.predRaw, 10, "the prediction is stamped when work starts"); assert.equal(first.predMin, 10);
assert.equal(est([{ id: b, qty: 1 }]).min, 14, "10 min of work already waiting, then 4 for the new dish");
const map = E.etaAll(); assert.equal(map[first.id].min, 10); assert.equal(E.etaView(first, map).late, false);

// 4. delay: a good deal past the prediction
first.startedAt = Date.now() - 20 * 60e3; assert.equal(E.isLate(first), true, "20 minutes into a 10-minute estimate");
first.startedAt = Date.now() - 12 * 60e3; assert.equal(E.isLate(first), false, "a little over is not late yet");

// 5. learning: a slow finish raises later estimates; per-dish times blend toward what chefs really take
first.startedAt = Date.now() - 20 * 60e3; markOrderReady(first.number);
assert.ok(first.actualMin >= 19 && cur().calib.n === 1 && cur().calib.ratio > 1.5, "the kitchen was slower than predicted: " + JSON.stringify(cur().calib));
assert.ok(est([{ id: b, qty: 1 }]).min > 4, "estimates now lean on that");
cur().calib = { ratio: 1, n: 0 };
const L = { id: b, qty: 1, startAt: Date.now() - 12 * 60e3, doneAt: Date.now() }; E.etaStats([]); O.etaHooks.line({}, L);
assert.ok(cur().learn[b].n === 1 && Math.abs(E.prepOf(itemById(b)) - (4 * 0.8 + 12 * 0.2)) < 0.3, "one measurement nudges the dish toward what it really takes");

// 6. busy level and pausing: the owner's limit
clear(); assert.equal(E.queueSummary().level, "quiet"); assert.equal(E.queueSummary().paused, false);
setLimits({ orderMin: 5, payMin: 10, maxWaitMin: 5 });
for (let i = 0; i < 4; i++) markPaid(createOrder([{ id: c, qty: 1 }], "en-IN"));
const q = E.queueSummary(); assert.ok(q.ahead === 4 && q.hi > 5 && q.paused === true, "too long a wait pauses new self-orders: " + JSON.stringify(q));
setLimits({ orderMin: 5, payMin: 10, maxWaitMin: 0 }); assert.equal(E.queueSummary().paused, false, "0 means never pause");
assert.ok(E.etaStats(orders.filter((o) => o.actualMin)).n >= 1);

// 7. whole-order shops (the kitchen set to "order"): one slip, a set-up time plus a little per line, never "side by side"
clear(); orders.forEach((o) => { if (o.status === "cooking") o.status = "delivered"; });
K.setKitchen({ mode: "order" }); setLimits({ orderMin: 5, payMin: 10, workers: 3 });
const slip = est([{ id: a, qty: 1 }, { id: b, qty: 1 }, { id: c, qty: 1 }]); assert.ok(slip.min > est([{ id: a, qty: 1 }]).min, "a longer slip takes longer even with spare workers");
K.setKitchen({ mode: "station" });

// 8. kirana: a picker walks the whole list. Defaults are in minutes per line, not per dish
clear(); orders.splice(0, orders.length); assert.ok(!setShop("kirana").error);
const k = menu.items.map((i) => i.id); const k1 = est([{ id: k[0], qty: 1 }]).min, k3 = est(k.slice(0, 3).map((id) => ({ id, qty: 1 }))).min;
assert.equal(k1, 2.2, "set-up 1.5 + 0.7 for the line"); assert.equal(k3, 3.6, "set-up once, then each line"); assert.ok(E.queueSummary().level === "quiet");
const slipOrder = createOrder([{ id: k[0], qty: 1 }, { id: k[1], qty: 1 }], "en-IN"); assert.equal(slipOrder.status, "cooking", "pay-after: the slip starts at once"); assert.ok(slipOrder.predRaw > 0, "and is stamped too");

// 9. instant shops have no queue at all
menu.fulfil = "instant"; assert.equal(est([{ id: k[0], qty: 1 }]).min, 0); assert.equal(E.queueSummary().hi, 0); menu.fulfil = "pack";
console.log("eta ok");
