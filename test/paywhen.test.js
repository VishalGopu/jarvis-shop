// The owner can switch a shop between "pay first" and "pay after"; the choice survives a reload and a shop-type switch resets it.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-paywhen-")); process.env.SHOP = "canteen"; process.env.PARSER = "rules";
const O = await import("../src/orders.js"); const { menu, createOrder, markPaid, setPayWhen, setShop, flushTenant } = O;
const { cur } = await import("../src/tenant.js");
const item = menu.items.find((i) => i.price);

assert.equal(menu.payWhen, "before", "a canteen starts pay-first");
assert.ok(setPayWhen("later").error, "only before or after");
let o = createOrder([{ id: item.id, qty: 1 }], "en-IN");
assert.equal(o.status, "awaiting_payment", "pay first: nothing is cooked until the payment is confirmed");
assert.ok(setPayWhen("after").error, "cannot switch with an open order");
markPaid(o); assert.equal(o.status, "cooking", "payment confirmed: the order is placed and the kitchen starts");
o.status = "delivered";

assert.ok(!setPayWhen("after").error); assert.equal(menu.payWhen, "after");
o = createOrder([{ id: item.id, qty: 1 }], "en-IN"); assert.equal(o.status, "cooking", "pay after: the kitchen starts at once");
o.status = "delivered";
assert.equal(setPayWhen("after").ok, true, "choosing the current setting is harmless");

// remembered across a reload
flushTenant(cur()); O.tenants.clear();
const t = O.loadTenant("default"); assert.equal(t.menu.payWhen, "after", "the choice is saved");
// a new shop type starts from its own default
assert.ok(!setShop("tiffin").error); assert.equal(menu.payWhen, "before");
console.log("paywhen ok");
