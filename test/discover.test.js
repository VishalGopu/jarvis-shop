// The public page: only shops whose owner gave an area appear, never one that can be joined with just its code.
import assert from "node:assert";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "chitragupta-discover-")), port = 4500 + Math.floor(Math.random() * 100), base = `http://127.0.0.1:${port}`;
const srv = spawn(process.execPath, ["server.js"], { env: { PATH: process.env.PATH, DATA_DIR: dir, TENANCY: "multi", PORT: String(port), DIRECTORY_CACHE_MS: "1" }, stdio: ["ignore", "ignore", "inherit"] });
process.on("exit", () => { srv.kill(); rmSync(dir, { recursive: true, force: true }); });
for (let i = 0; ; i++) { try { await fetch(base + "/api/health"); break; } catch { if (i > 400) throw new Error("server did not start"); await new Promise((r) => setTimeout(r, 50)); } }

const call = async (method, path, token, body) => { const r = await fetch(base + path, { method, headers: token ? { Authorization: "Bearer " + token } : {}, body: body && JSON.stringify(body) }); return { status: r.status, data: await r.json() }; };
const listed = async () => (await call("GET", "/api/public/shops")).data.shops;

const made = (await call("POST", "/api/shops", null, { name: "Test Tiffins", profile: "tiffin", pin: "4321", username: "boss", ownerName: "Boss", password: "password-boss" })).data;
assert.deepEqual(await listed(), [], "not listed until the owner gives an area");
assert.equal((await call("POST", "/api/shop/listing", made.token, { area: "  Indira   Nagar ", city: "Chennai" })).status, 200);
const [shop] = await listed();
assert.equal(shop.area, "Indira Nagar");
assert.equal(shop.orderPath, `/order/${made.shop.code}`);
assert.ok(shop.wait.hi >= shop.wait.lo);
assert.deepEqual(Object.keys(shop).sort(), ["area", "city", "code", "demo", "name", "orderPath", "type", "typeLabel", "wait"], "nothing private is published");

await call("POST", "/api/security/quick-join", made.token, { on: true });
assert.deepEqual(await listed(), [], "hidden while anyone with the code can join");
assert.equal((await call("POST", "/api/shop/listing", made.token, { area: "Adyar" })).status, 400);
await call("POST", "/api/security/quick-join", made.token, { on: false });
await call("POST", "/api/shop/listing", made.token, { area: "" });
assert.deepEqual(await listed(), []);

const counter = (await call("POST", "/api/staff", made.token, { username: "till", name: "Till", password: "password-till", role: "counter" }), await call("POST", "/api/login", null, { code: made.shop.code, username: "till", password: "password-till" })).data.token;
assert.equal((await call("POST", "/api/shop/listing", counter, { area: "Adyar" })).status, 403, "only the owner lists the shop");

const page = await fetch(base + "/discover");
assert.equal(page.url, base + "/discover/");
assert.match(await page.text(), /app\.js/);
assert.equal((await fetch(base + "/discover/app.js")).status, 200);
assert.equal((await fetch(base + "/discover/..%2fserver.js")).status, 404);
srv.kill(); console.log("discover ok");
