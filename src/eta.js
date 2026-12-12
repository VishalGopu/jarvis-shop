// Ready-time estimates, delay detection and the "how busy are we" level.
//
// One model, shaped by the shop. What differs between shops is how WORK is cut up, and that already exists in the kitchen:
//   dish by dish  (canteen, tiffin, restaurant): every dish line is its own task and several cooks work in parallel; an order is ready when its slowest dish is.
//   whole order   (kirana, or any shop whose kitchen is set to "order"): one picker takes the whole slip; the time is a set-up time plus a little per line.
//   instant       (paid on the spot): nothing is queued, so the wait is zero.
// Time per dish comes from the owner (prepMin on the menu item), else a default for the shop type, and is nudged toward what this kitchen really takes
// (per-dish times learned from the chefs' own taps). A second, shop-wide correction learns how far the whole estimate was off.
// Estimates are ranges, and lean a little high: promising 10 and taking 14 is worse than saying "10 to 15" and taking 12.
import { orders, menu, kitchenState as K, itemById, getLimits, etaHooks } from "./orders.js";
import { cur } from "./tenant.js";
import { DEFAULTS, dflt, wholeOrder, live, prepOf, qtyFactor, lineMin, restMin, orderMin, units, queue } from "./plan.js";
import { parts } from "./kitchen.js";

const r1 = (x) => Math.round(x * 10) / 10, clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export { DEFAULTS, prepOf };

const workerCount = () => K.chefs.filter((c) => c.online).length || Math.max(1, getLimits().workers || 1);   // nobody signed in: the owner's "workers" setting
// the shop-wide correction, leaning on this hour of the day once it has been seen a few times
function ratio(at = Date.now()) {
  const c = cur().calib, all = c?.ratio ?? 1, h = c?.hours?.[new Date(at).getHours()], w = h ? h.n / (h.n + 5) : 0;
  return clamp(all * (1 - w) + (h?.ratio ?? all) * w, 0.6, 2.2);
}
// how far off finished estimates have usually been, beyond the quarter we allow for: the range grows by that much
const spread = () => clamp((cur().calib?.err ?? 0) - 0.25, 0, 0.75);
const range = (raw) => { const adj = raw * ratio(), s = spread(), lo = Math.max(1, Math.floor(adj * (0.85 - Math.min(0.3, s / 2)))); return { raw: r1(raw), min: r1(adj), lo, hi: Math.max(lo + 1, Math.ceil(adj * (1.25 + s) + 1)) }; };
const ZERO = { raw: 0, min: 0, lo: 0, hi: 0 };

/** Plays the queue forward: busy workers finish what they hold, then the waiting work is started in the planned order by whoever is free first.
 *  `extra` = work for an order that does not exist yet. Returns minutes-from-now at which each order's last piece is done. */
function simulate(extra = [], now = Date.now()) {
  const free = Array(workerCount()).fill(0), done = {};
  const mark = (id, at) => (done[id] = Math.max(done[id] || 0, at));
  const hold = [];
  for (const c of K.chefs) if (c.online && c.task) {
    const held = parts(c.task).flatMap((p) => { const o = orders.find((x) => x.number === p.number); return o ? o.lines.filter((l) => p.lineIds.includes(l.id) && live(l)).map((l) => ({ o, l })) : []; });
    if (!held.length) continue;
    const it = itemById(held[0].l.id), batch = held.length > 1 && held[0].l.batchQty;
    const min = wholeOrder() ? orderMin(held.map((h) => h.l)) : batch ? prepOf(it) * qtyFactor(it, batch) : held.reduce((s, h) => s + restMin(h.l), 0);
    const left = Math.max(0.3, min - (now - c.task.since) / 60e3); hold.push(left); held.forEach((h) => mark(h.o.id, left));
  }
  hold.sort((a, b) => a - b).slice(0, free.length).forEach((v, i) => (free[i] = v));
  for (const t of [...units(now).map((u) => ({ ids: u.parts.map((p) => p.o.id), min: u.min })), ...extra]) {
    let w = 0; for (let i = 1; i < free.length; i++) if (free[i] < free[w]) w = i;
    free[w] += t.min; t.ids.forEach((id) => mark(id, free[w]));
  }
  return done;
}

const cartTasks = (lines) => (wholeOrder() ? [{ ids: ["__new"], min: dflt().setupMin + lines.reduce((s, l) => s + lineMin(l), 0) }] : lines.map((l) => ({ ids: ["__new"], min: lineMin(l) })));
/** When would a new order with these lines (as priced by priceCart) be ready, if it joined the queue now? A range in minutes. */
export function estimateCart(lines) {
  if (menu.fulfil === "instant" || !lines?.length) return { ...ZERO, instant: menu.fulfil === "instant" };
  return range(simulate(cartTasks(lines))["__new"] || 0);
}
/** Remaining time for every order being worked on: { orderId: range }. One simulation for the whole list. */
export function etaAll() {
  if (menu.fulfil === "instant") return {};
  const done = simulate(), out = {};
  for (const o of orders) if (o.status === "cooking") out[o.id] = range(done[o.id] || 0);
  return out;
}
/** Running late: a good deal past what we predicted when the work started. (Needs the stamp that startWork leaves on the order.) */
export const isLate = (o, now = Date.now()) => o.status === "cooking" && o.predMin > 0 && !!o.startedAt && now > o.startedAt + (o.predMin * 1.3 + 1) * 60e3;
/** What a screen shows for one order: remaining range and whether it is late. */
export const etaView = (o, map = etaAll()) => ({ eta: o.status === "cooking" ? map[o.id] || null : null, late: isLate(o) });

/** How busy the kitchen is, as a customer would feel it: the wait for a typical one-dish order joining now. */
export function queueSummary() {
  if (menu.fulfil === "instant") return { level: "quiet", lo: 0, hi: 0, ahead: 0, paused: false };
  const it = menu.items.filter((i) => !i.soldOut).sort((a, b) => (b.pop || 0) - (a.pop || 0))[0], e = it ? estimateCart([{ id: it.id, qty: 1 }]) : ZERO;
  const cap = getLimits().maxWaitMin || 0, ahead = orders.filter((o) => o.status === "cooking").length;
  return { level: e.hi <= 6 ? "quiet" : e.hi <= 15 ? "busy" : "very busy", lo: e.lo, hi: e.hi, ahead, paused: cap > 0 && e.hi > cap };
}
/** The customer's own view of one order. */
export function trackView(o) {
  const base = { status: o.status, late: isLate(o), pickupAt: o.pickupAt || null, startAt: o.status === "scheduled" ? o.startAt : null };
  if (o.status === "cooking") { const e = etaAll()[o.id] || ZERO; return { ...base, eta: { lo: e.lo, hi: e.hi }, ahead: Math.max(0, queue().findIndex((x) => x.id === o.id)) }; }
  if (o.status === "awaiting_payment") { const e = estimateCart(o.lines); return { ...base, eta: { lo: e.lo, hi: e.hi }, ahead: orders.filter((x) => x.status === "cooking").length }; }
  return base;
}

// ---- learning --------------------------------------------------------------------------------------------------------------
etaHooks.start = (o) => {                                      // stamp the prediction made when the work started
  if (menu.fulfil === "instant") return;
  const raw = simulate()[o.id] || 0; o.predRaw = r1(raw); o.predMin = range(raw).min;
};
const ewma = (old, x, n, keep) => (n ? keep * old + (1 - keep) * x : x);
etaHooks.ready = (o) => {                                      // the order is done: how far off were we?
  if (!o.startedAt || !o.readyAt) return;
  const actual = (o.readyAt - o.startedAt) / 60e3; o.actualMin = r1(actual);
  if (o.predRaw >= 0.5 && actual > 0.2) {
    const c = (cur().calib ||= { ratio: 1, n: 0 }), sample = clamp(actual / o.predRaw, 0.4, 3);
    c.ratio = ewma(c.ratio, sample, c.n, 0.85); c.n++;
    const h = ((c.hours ||= {})[new Date(o.startedAt).getHours()] ||= { ratio: sample, n: 0 }); h.ratio = ewma(h.ratio, sample, h.n, 0.8); h.n++;
    if (o.predMin > 0) c.err = ewma(c.err, Math.min(2, Math.abs(actual - o.predMin) / Math.max(2, o.predMin)), c.err != null, 0.85);
  }
};
etaHooks.line = (o, l) => {                                    // one dish finished by a chef who started it: remember how long it really took
  if (!l.startAt || !l.doneAt || l.doneAt <= l.startAt || wholeOrder()) return;
  const it = itemById(l.id), norm = clamp((l.doneAt - l.startAt) / 60e3 / qtyFactor(it, l.batchQty || l.qty), 0.2, 120), t = cur();
  const L = ((t.learn ||= {})[l.id] ||= { min: norm, n: 0 }); L.min = L.n ? 0.8 * L.min + 0.2 * norm : norm; L.n++;
};

/** For the owner: how good were today's estimates, what ran late and which dishes were behind it (the dish that finished last on a late order). */
export function etaStats(list, now = Date.now()) {
  const rs = list.filter((o) => o.predMin > 0 && o.actualMin > 0), lateNow = orders.filter((o) => isLate(o, now));
  const lateDone = rs.filter((o) => o.actualMin > o.predMin * 1.3 + 1), by = {};
  for (const o of [...lateDone, ...lateNow]) {
    const ls = o.lines.filter((l) => !l.unavailable), open = ls.filter(live), timed = ls.filter((l) => l.doneAt).sort((a, b) => b.doneAt - a.doneAt);
    const blame = open.length ? open : timed.length ? [timed[0]] : ls;
    for (const name of new Set(blame.map((l) => l.name))) by[name] = (by[name] || 0) + 1;
  }
  const lateDishes = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, n]) => ({ name, n }));
  const out = { n: rs.length, late: lateDone.length, lateNow: lateNow.length, lateDishes, wide: spread() > 0.05 };
  if (!rs.length) return out;
  const ok = rs.filter((o) => Math.abs(o.actualMin - o.predMin) <= Math.max(2, 0.25 * o.predMin)).length;
  return { ...out, avgPred: r1(rs.reduce((s, o) => s + o.predMin, 0) / rs.length), avgActual: r1(rs.reduce((s, o) => s + o.actualMin, 0) / rs.length), within: Math.round((ok / rs.length) * 100) };
}

/** Expected orders for the next hours, from the same weekday in past weeks (or recent days), and how many people that needs. */
export function forecast(now = Date.now(), ahead = 4) {
  const DAY = 864e5, today = new Date(now).setHours(0, 0, 0, 0), dayOf = (t) => new Date(t).setHours(0, 0, 0, 0), when = (o) => o.createdAt || o.paidAt;
  const past = orders.filter((o) => o.status !== "cancelled" && when(o) < today && when(o) >= today - 28 * DAY && (o.shop || "canteen") === menu.id);
  if (!past.length) return null;
  const all = [...new Set(past.map((o) => dayOf(when(o))))], same = all.filter((d) => new Date(d).getDay() === new Date(now).getDay());
  const days = new Set(same.length ? same : all), used = past.filter((o) => days.has(dayOf(when(o))));
  const minutes = (o) => { const ls = o.lines.filter((l) => !l.unavailable); return wholeOrder() ? dflt().setupMin + ls.reduce((s, l) => s + lineMin(l), 0) : ls.reduce((s, l) => s + lineMin(l), 0); };
  const workers = workerCount(), hours = [];
  for (let h = new Date(now).getHours(); h < 24 && hours.length < ahead; h++) {
    const at = used.filter((o) => new Date(when(o)).getHours() === h), n = at.length / days.size;
    if (n < 0.5) continue;
    const workMin = (at.reduce((s, o) => s + minutes(o), 0) / days.size) * ratio(today + h * 36e5);
    hours.push({ hour: h, orders: Math.round(n) || 1, need: menu.fulfil === "instant" ? 0 : Math.max(1, Math.ceil(workMin / 48)) });   // a person has about 48 useful minutes in an hour
  }
  return { basis: same.length ? "same weekday" : "recent days", days: days.size, workers, hours, short: hours.filter((x) => x.need > workers) };
}
