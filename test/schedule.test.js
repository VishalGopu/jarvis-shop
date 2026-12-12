// The smart kitchen: what is made first, batching, sharing work between chefs, pickup slots, delay causes, learning and the forecast.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-schedule-")); process.env.SHOP = "canteen"; process.env.PARSER = "rules";
const O = await import("../src/orders.js"); const K = await import("../src/kitchen.js"); const E = await import("../src/eta.js"); const P = await import("../src/plan.js");
const { menu, orders, createOrder, markPaid, setCatalog, setLimits, openSlots, startDue, priceCart } = O;
const { cur } = await import("../src/tenant.js");
const [a, b, c] = menu.items.map((i) => i.id);
const times = (t) => setCatalog(menu.items.map((i) => ({ ...i, ...(t[i.id] || {}) })));
const reset = () => { orders.splice(0, orders.length); K.kitchenView().chefs.forEach((x) => K.freeChef(x.id)); cur().learn = {}; cur().calib = { ratio: 1, n: 0 }; };
const order = (cart, agoMin = 0) => { const o = createOrder(cart, "en-IN"); markPaid(o); o.startedAt -= agoMin * 60e3; return o; };
const numbers = () => P.queue().map((o) => o.number);
times({ [a]: { prepMin: 12 }, [b]: { prepMin: 2 }, [c]: { prepMin: 6 } });

// 1. quick orders may pass a big one, but only if they came within its extra time; nothing waits past the cap
const big = order([{ id: a, qty: 1 }], 1), quick = order([{ id: b, qty: 1 }]);
assert.deepEqual(numbers(), [quick.number, big.number], "the 2-minute order goes ahead of the 12-minute one");
big.startedAt = Date.now() - 11 * 60e3; assert.deepEqual(numbers(), [big.number, quick.number], "past the 10-minute cap: oldest first");
big.startedAt = Date.now() - 4 * 60e3; assert.deepEqual(numbers(), [quick.number, big.number]);
assert.ok(!setLimits({ capMin: 3 }).error); assert.deepEqual(numbers(), [big.number, quick.number], "the owner can tighten the cap"); setLimits({ capMin: 0, queue: "fifo" });
assert.deepEqual(numbers(), [big.number, quick.number], "first come, first served when the owner chooses it"); setLimits({ queue: "smart" });
assert.ok(setLimits({ queue: "random" }).error && setLimits({ slotMin: 3 }).error && setLimits({ slotCap: 0 }).error);
assert.ok(E.etaAll()[quick.id].min < E.etaAll()[big.id].min, "the estimate follows the same order as the kitchen");

// 2. within one order the longest dish starts first
reset(); order([{ id: b, qty: 1 }, { id: a, qty: 1 }, { id: c, qty: 1 }]);
assert.deepEqual(P.units().map((u) => u.parts[0].l.id), [a, c, b]);

// 3. batching: the same dish across orders is made together, up to what the owner says fits
reset(); times({ [b]: { prepMin: 2, batch: 5 } });
K.setKitchen({ mode: "station", chefs: [{ name: "A" }, { name: "B" }] }); const [A, B] = K.kitchenView().chefs.map((x) => x.id);
const o1 = order([{ id: b, qty: 2 }], 3), o2 = order([{ id: b, qty: 2 }], 2), o3 = order([{ id: b, qty: 2 }, { id: c, qty: 1 }], 1);
assert.deepEqual(P.units().map((u) => [u.parts.map((p) => p.o.number), u.qty]).find(([n]) => n.length > 1)[1], 4, "4 of the 5 fit, the third order's 2 do not");
K.setOnline(A, true); let out = K.schedule(); assert.equal(out.length, 1); assert.deepEqual(out[0].numbers.length, 2, JSON.stringify(out[0]));
assert.equal(K.kitchenView().chefs[0].task.items.length, 2); assert.ok(K.kitchenView().chefs[0].task.items.every((i) => i.number), "each item says which order it is for");
const view = K.chefsView()[0].task.numbers; const r = K.completeTask(A); assert.equal(r.all.length, 2, "finishing the batch marks every order in it");
assert.deepEqual(r.all.map((x) => x.order.number).sort(), view.slice().sort()); assert.ok(o1.lines[0].done === 2 && o2.lines.find((l) => l.id === b).done === 2 && !o3.lines[0].done);
assert.ok(r.completed && o1.status === "ready" && o2.status === "ready" && o3.status === "cooking");
// part of a batch finished elsewhere (tapped on the board): the chef keeps the rest
reset(); const x = order([{ id: b, qty: 1 }], 2), y = order([{ id: b, qty: 1 }], 1); out = K.schedule(); assert.equal(out[0].numbers.length, 2);
O.markOrderReady(x.number); K.sync(); assert.deepEqual(K.chefsView()[0].task.numbers, [y.number]);
times({ [b]: { prepMin: 2, batch: null } }); reset(); order([{ id: b, qty: 1 }]); order([{ id: b, qty: 1 }]); assert.equal(P.units().length, 2, "no batching unless the owner asks for it");

// 4. the chef who has been free longest gets the next job
reset(); K.setOnline(A, true); K.setOnline(B, true);
order([{ id: a, qty: 1 }]); const first = K.schedule()[0].chefId; order([{ id: c, qty: 1 }]); const second = K.schedule()[0].chefId; assert.notEqual(first, second);
await new Promise((z) => setTimeout(z, 5)); K.completeTask(second); await new Promise((z) => setTimeout(z, 5)); K.completeTask(first);
order([{ id: c, qty: 1 }]); assert.equal(K.schedule()[0].chefId, second, "the one who has been waiting longer");

// 5. pickup slots: off by default, capped, and held until it is time to start
reset(); assert.deepEqual(openSlots(), []);
setLimits({ slotMin: 15, slotCap: 2 }); const slots = openSlots(10); assert.equal(slots.length, 8); assert.ok(slots[0].at >= Date.now() + 10 * 60e3 && slots[0].left === 2 && slots[0].until - slots[0].at === 15 * 60e3);
const at = slots[2].at, extra = { source: "self", slot: at, pickupAt: at, leadMs: 8 * 60e3 };
const s1 = createOrder([{ id: b, qty: 1 }], "en-IN", "", extra); markPaid(s1);
assert.equal(s1.status, "scheduled", "paid, waiting for its time"); assert.equal(s1.startAt, at - 8 * 60e3); assert.equal(P.queue().length, 0);
assert.equal(E.trackView(s1).status, "scheduled"); assert.equal(openSlots(10).find((z) => z.at === at).left, 1);
const s2 = createOrder([{ id: b, qty: 1 }], "en-IN", "", extra); assert.ok(!openSlots(10).some((z) => z.at === at), "a full slot is not offered");
s2.status = "cancelled"; assert.equal(openSlots(10).find((z) => z.at === at).left, 1, "a cancelled order gives its place back");
assert.equal(startDue(at - 9 * 60e3).length, 0); assert.equal(startDue(at - 7 * 60e3).length, 1); assert.equal(s1.status, "cooking");
setLimits({ slotMin: 0 });

// 6. late orders: the owner sees which dishes were behind them
reset(); const slow = order([{ id: a, qty: 1 }, { id: b, qty: 1 }]); slow.startedAt = Date.now() - 40 * 60e3; slow.lines.find((l) => l.id === b).done = 1;
let st = E.etaStats([]); assert.equal(st.lateNow, 1); assert.deepEqual(st.lateDishes, [{ name: menu.items.find((i) => i.id === a).name, n: 1 }], "the dish still missing is to blame");
O.markOrderReady(slow.number); st = E.etaStats(orders); assert.ok(st.late === 1 && st.lateNow === 0 && st.lateDishes.length >= 1, JSON.stringify(st));

// 7. poor accuracy widens the range; a slow hour of the day is learnt on its own
reset(); const cart = priceCart([{ id: a, qty: 1 }]).lines; const narrow = E.estimateCart(cart);
cur().calib = { ratio: 1, n: 30, err: 0.7 }; const wide = E.estimateCart(cart); assert.ok(wide.hi - wide.lo > narrow.hi - narrow.lo, JSON.stringify([narrow, wide])); assert.equal(E.etaStats([]).wide, true);
const hour = new Date().getHours(); cur().calib = { ratio: 1, n: 30, hours: { [hour]: { ratio: 2, n: 20 } } }; assert.ok(E.estimateCart(cart).min > narrow.min * 1.5, "this hour runs slow");
cur().calib = { ratio: 1, n: 30, hours: { [(hour + 5) % 24]: { ratio: 2, n: 20 } } }; assert.equal(E.estimateCart(cart).min, narrow.min, "other hours are not affected");

// 8. forecast: the same weekday's past orders say how busy the next hours will be and how many people that takes
reset(); assert.equal(E.forecast(), null, "nothing to go on yet");
const now = new Date(); now.setHours(11, 0, 0, 0);
for (const week of [1, 2]) for (let i = 0; i < 20; i++) orders.push({ id: `P${week}-${i}`, number: 500 + week * 100 + i, shop: "canteen", status: "delivered", createdAt: now.getTime() - week * 7 * 864e5 + 3600e3 + i * 60e3, lines: [{ id: a, name: "x", qty: 1 }] });
const f = E.forecast(now.getTime()); assert.equal(f.basis, "same weekday"); assert.equal(f.hours[0].hour, 12); assert.equal(f.hours[0].orders, 20);
assert.equal(f.hours[0].need, 5, "20 orders of 12 minutes are 4 hours of work: five people"); assert.equal(f.short.length, 1, "more than the two on shift");

// 9. a kirana: whole slips only, quicker slips first, nothing batched
reset(); assert.ok(!O.setShop("kirana").error); const k = menu.items.map((i) => i.id);
times({ [k[0]]: { batch: 5 } });
const long = order(k.slice(0, 6).map((id) => ({ id, qty: 1 })), 0.5), small = order([{ id: k[0], qty: 1 }]);
assert.deepEqual(numbers(), [small.number, long.number]); assert.deepEqual(P.units().map((u) => u.parts.length), [1, 6]);
console.log("schedule ok");
