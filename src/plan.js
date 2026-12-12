// What to make next, and how long each piece takes. One plan, used twice: the kitchen hands out work from it (kitchen.js)
// and the ready-time estimates play it forward (eta.js), so what we promise matches what the chefs are told to do.
//
// The rules, all shaped by the shop and the owner's settings:
//   "smart" order   quicker orders may go ahead, but only of bigger orders placed within their extra work time; anything that has
//                   waited past the cap goes first, oldest first, so nothing is starved. "fifo" is plain first come, first served.
//   within an order the longest dish starts first, so the dishes finish closer together.
//   batching        a dish the owner marked "can be made together" (dosas on one griddle) picks up the same dish from later orders.
//   whole order     (kirana, or a kitchen set to "order") only the ordering of slips applies; nothing is split or batched.
import { orders, menu, kitchenState as K, itemById, getLimits } from "./orders.js";
import { cur } from "./tenant.js";

/** Minutes for one dish line (and set-up per whole order) when the owner has not set a time, and how long an order may be overtaken. */
export const DEFAULTS = { canteen: { itemMin: 4, setupMin: 0, capMin: 10 }, tiffin: { itemMin: 5, setupMin: 0, capMin: 10 }, restaurant: { itemMin: 10, setupMin: 0, capMin: 20 }, kirana: { itemMin: 0.7, setupMin: 1.5, capMin: 10 } };
export const dflt = () => DEFAULTS[menu.id] || (menu.fulfil === "pack" ? DEFAULTS.kirana : DEFAULTS.canteen);
export const wholeOrder = () => menu.fulfil === "pack" || K.mode === "order";
export const need = (l) => Math.round(Math.max(0, l.qty - (l.done || 0)) * 100) / 100;
export const live = (l) => !l.unavailable && need(l) > 0;
export const capMin = () => getLimits().capMin || dflt().capMin;

/** Minutes for one unit-of-work of this dish: the owner's number (or the shop default), blended with what the kitchen has really taken. */
export function prepOf(item) {
  const owner = Number(item?.prepMin) > 0 ? Number(item.prepMin) : dflt().itemMin, L = cur().learn?.[item?.id];
  if (!L || !L.n) return owner;
  const w = L.n / (L.n + 4);                                   // trust the measurements more as they pile up
  return owner * (1 - w) + L.min * w;
}
// two plates of dosa take less than twice as long as one; weighed goods (kg, litre) are the same effort whatever the amount
export const qtyFactor = (item, qty) => (item?.step && item.step < 1 ? 1 : 1 + 0.35 * (Math.max(1, qty) - 1));
export const lineMin = (l, fraction = 1) => { const it = itemById(l.id); return prepOf(it) * qtyFactor(it, l.qty) * fraction; };
export const restMin = (l) => lineMin(l, l.qty ? need(l) / l.qty : 1);
export const orderMin = (lines) => dflt().setupMin + lines.reduce((s, l) => s + restMin(l), 0);

const began = (o) => o.startedAt || o.paidAt || o.createdAt || 0;
const work = (o) => (wholeOrder() ? orderMin(o.lines.filter(live)) : o.lines.filter(live).reduce((s, l) => s + restMin(l), 0));
/** Cooking orders, the one to serve first at the front. */
export function queue(now = Date.now()) {
  const fifo = getLimits().queue === "fifo", cap = capMin() * 60e3;
  const key = (o) => (fifo ? [1, began(o)] : now - began(o) >= cap ? [0, began(o)] : [1, began(o) + work(o) * 60e3]);
  return orders.filter((o) => o.status === "cooking").map((o) => [o, key(o)]).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1]).map(([o]) => o);
}

const batchOf = (item) => (item && !(item.step && item.step < 1) && item.batch > 1 ? item.batch : 0);
const pinned = (l) => !!l.pinTo || !!l.avoid?.length;           // passed between chefs: leave it on its own

/** The waiting work (not yet with anyone), in the order it should be started: [{ parts: [{ o, l }], qty, min }]. */
export function units(now = Date.now()) {
  const waiting = queue(now).map((o) => ({ o, ls: o.lines.filter((l) => live(l) && !l.chefId) })).filter((x) => x.ls.length);
  if (wholeOrder()) return waiting.filter(({ o }) => !o.lines.some((l) => l.chefId)).map(({ o, ls }) => ({ parts: ls.map((l) => ({ o, l })), qty: 0, min: orderMin(ls) }));
  const flat = waiting.flatMap(({ o, ls }) => ls.map((l) => ({ o, l })).sort((a, b) => restMin(b.l) - restMin(a.l)));
  const out = [], taken = new Set();
  flat.forEach((p, i) => {
    if (taken.has(p)) return;
    const it = itemById(p.l.id), max = batchOf(it), parts = [p]; let qty = need(p.l);
    if (max && !pinned(p.l)) for (const q of flat.slice(i + 1)) if (!taken.has(q) && q.l.id === p.l.id && !pinned(q.l) && qty + need(q.l) <= max) { parts.push(q); taken.add(q); qty += need(q.l); }
    out.push({ parts, qty, min: parts.length > 1 ? prepOf(it) * qtyFactor(it, qty) : restMin(p.l) });
  });
  return out;
}
