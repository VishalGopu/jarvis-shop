// Demo shops for the public page (only with DEMO_SHOP on). Each has a simulated kitchen: real orders are placed and finished, so the
// waiting time, the delay and the pickup slots come from the same code a real shop uses. They are pay-on-collection, so a visitor is
// never asked for money, and nobody can sign in to them (random PIN, no staff, no joining by code).
import { randomInt } from "node:crypto";
import { exec } from "./db.js";
import { createShop, listShops } from "./tenants.js";
import { runIn } from "./tenant.js";
import { orders, menu, isOut, createOrder, markOrderReady, settle, setPayWhen, setLimits, persist } from "./orders.js";

// load = [fewest, most] orders in the kitchen. pace = how long cooking really takes against the estimate (above 1.3 the shop runs late).
const DEMOS = [
  { name: "Sri Balaji Tiffins", profile: "tiffin", area: "Indira Nagar", city: "Chennai", load: [1, 2], pace: 0.9, slotMin: 15 },
  { name: "Marina Meals", profile: "restaurant", area: "Adyar", city: "Chennai", load: [5, 8], pace: 1.8, slotMin: 30 },
  { name: "Campus Canteen", profile: "canteen", area: "Adyar", city: "Chennai", load: [2, 4], pace: 1, slotMin: 15 },
  { name: "Green Leaf Restaurant", profile: "restaurant", area: "T Nagar", city: "Chennai", load: [3, 5], pace: 1.1, slotMin: 0 },
  { name: "Charminar Snacks", profile: "canteen", area: "Madhapur", city: "Hyderabad", load: [6, 9], pace: 1.6, slotMin: 0 },
  { name: "Godavari Tiffin Point", profile: "tiffin", area: "Gachibowli", city: "Hyderabad", load: [0, 1], pace: 0.9, slotMin: 15 },
];
const between = (lo, hi) => lo + Math.random() * (hi - lo);

/** Creates the demo shops that do not exist yet. */
export async function ensureDemoListings(shopTenant) {
  for (const d of DEMOS) {
    if (listShops().some((s) => s.plan?.demo === d.name)) continue;
    const shop = await createShop({ name: d.name, profile: d.profile, pin: String(randomInt(100000, 1000000)) }, undefined, { quickJoin: false });
    // set up before it gets an area: a listed shop starts receiving orders at once
    runIn(shopTenant(shop.code), () => { setPayWhen("after"); setLimits({ slotMin: d.slotMin, workers: 4 }); });
    Object.assign(shop, { plan: { demo: d.name }, area: d.area, city: d.city });
    await exec("UPDATE shops SET plan = $1, area = $2, city = $3 WHERE id = $4", [JSON.stringify(shop.plan), d.area, d.city, shop.id]);
  }
}

// One order of one or two dishes, started some way back so that the kitchen does not look as if everyone has just walked in.
function place(d, first) {
  const dishes = menu.items.filter((i) => i.stock == null && !isOut(i.id)); if (!dishes.length) return;
  const cart = Array.from({ length: Math.random() < 0.6 ? 1 : 2 }, () => ({ id: dishes[randomInt(dishes.length)].id, qty: 1 }));
  const o = createOrder(cart, "en-IN", "", { sim: true });
  const cook = (o.predMin || 5) * d.pace * between(0.85, 1.15) * 60e3;
  const age = first ? cook * between(0.2, 0.95) : 0;
  o.startedAt = Date.now() - age; o.createdAt = o.startedAt; o.simDoneAt = o.startedAt + cook;
}

/** Moves every demo kitchen on: finishes what is due (a visitor's order too) and brings in new orders. */
export function tickDemoShops(shopTenant, now = Date.now()) {
  for (const s of listShops()) {
    const d = DEMOS.find((x) => x.name === s.plan?.demo); if (!d) continue;
    runIn(shopTenant(s.code), () => {
      for (const o of orders.filter((x) => x.status === "cooking")) {
        o.simDoneAt ||= o.startedAt + (o.predMin || 5) * d.pace * 60e3;
        if (now < o.simDoneAt) continue;
        markOrderReady(o.number); settle(o, "cash");
      }
      const cooking = orders.filter((o) => o.status === "cooking").length;
      if (cooking <= d.load[0]) { const target = Math.round(between(...d.load)); for (let i = cooking; i < target; i++) place(d, !cooking); }
      else if (cooking < d.load[1] && Math.random() < 0.2) place(d, false);
      for (let i = orders.length - 1; i >= 0; i--) if (orders[i].sim && orders[i].deliveredAt && orders[i].deliveredAt < now - 36e5) orders.splice(i, 1);   // keep memory small
      persist();
    });
  }
}
