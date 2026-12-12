// Owner menu edits: add, change price/stock/name, remove. Orders already taken keep working after their dish is removed or repriced.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-menu-")); process.env.SHOP = "canteen"; process.env.PARSER = "rules";
const O = await import("../src/orders.js"); const K = await import("../src/kitchen.js"); const { parseOrder } = await import("../src/parser.js").catch(() => ({}));
const { menu, createOrder, markPaid, setCatalog, setPayWhen, cancelOrder, orders, soldOut, itemById, markOrderReady, markLine } = O;
const copy = () => menu.items.map((i) => ({ ...i }));
const [dosa, burger] = [menu.items.find((i) => i.id === "masala_dosa"), menu.items.find((i) => i.id === "veg_burger")]; assert.ok(dosa && burger);

// 1. change a price: new orders use it, an order already taken keeps the old price and total
const before = createOrder([{ id: "masala_dosa", qty: 2 }], "en-IN"); const oldTotal = before.total;
let list = copy(); list.find((i) => i.id === "masala_dosa").price = dosa.price + 10; assert.ok(setCatalog(list).ok);
assert.equal(before.total, oldTotal, "an order already taken keeps its price");
assert.equal(createOrder([{ id: "masala_dosa", qty: 1 }], "en-IN").total, 70, "new orders use the new price");

// 2. add a new item (it can be ordered at once), and rename keeps the same id
list = [...copy(), { name: "Mango Lassi Special", price: 40, unit: "glass", step: 1, stock: 5, aliases: "mango lassi special" }]; assert.ok(setCatalog(list).ok);
const added = menu.items.find((i) => i.name === "Mango Lassi Special"); assert.ok(added && added.id === "mango_lassi_special");
assert.equal(createOrder([{ id: added.id, qty: 2 }], "en-IN").total, 80); assert.equal(itemById(added.id).stock, 3, "stock is reserved");
list = copy(); list.find((i) => i.id === added.id).name = "Iced Mango Lassi"; setCatalog(list); assert.equal(itemById(added.id).name, "Iced Mango Lassi"); assert.equal(menu.items.filter((i) => i.id === added.id).length, 1, "a rename is not a new item");

// 3. remove an item while orders with it are in the kitchen: nothing throws, the orders can still be finished, cancelled and read
markPaid(before); assert.equal(before.status, "cooking");
soldOut.add("veg_burger");
list = copy().filter((i) => i.id !== "masala_dosa" && i.id !== "veg_burger"); assert.ok(setCatalog(list).ok);
assert.ok(!itemById("masala_dosa"), "removed from the menu"); assert.ok(!soldOut.has("veg_burger"), "a removed item is no longer marked sold out");
assert.throws(() => createOrder([{ id: "masala_dosa", qty: 1 }], "en-IN"), /empty cart/, "a removed dish cannot be ordered");
assert.doesNotThrow(() => K.schedule()); assert.doesNotThrow(() => K.kitchenView());
assert.doesNotThrow(() => markLine(before.number, "masala_dosa")); assert.doesNotThrow(() => markOrderReady(before.number));
assert.equal(before.status, "ready", "the order with the removed dish can still be finished");
const open = createOrder([{ id: added.id, qty: 1 }], "en-IN"); assert.doesNotThrow(() => cancelOrder(open.id)); assert.equal(open.status, "cancelled");

// 4. the last item cannot be removed, and bad input is refused without changing the menu
const n = menu.items.length; assert.ok(setCatalog([]).error); assert.ok(setCatalog([{ name: "  ", price: 5 }]).error); assert.equal(menu.items.length, n);
// 5. chefs lose skills for removed dishes
K.setKitchen({ chefs: [{ name: "A", skills: [added.id], also: [] }] }); setCatalog(copy().filter((i) => i.id !== added.id));
assert.deepEqual(K.chefsView()[0].skills, [], "a chef no longer owns a removed dish");
console.log("menu edit ok");
