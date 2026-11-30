// Usage: node scripts/seed-demo.mjs [canteen|restaurant|kirana]
// Writes two weeks of realistic canteen orders to demo-data/state.json (NOT the real data dir), so the Owner screens have
// something to show. Deterministic. Run: npm run demo   (seeds, then starts the server on that data)
import { mkdirSync, writeFileSync } from "node:fs";
import { sampleState } from "../src/demo.js";
const shop = process.argv[2] || "canteen", state = sampleState(shop);
const out = shop === "canteen" ? "demo-data" : "demo-" + shop; mkdirSync(new URL(`../${out}/`, import.meta.url), { recursive: true });
writeFileSync(new URL(`../${out}/state.json`, import.meta.url), JSON.stringify(state));
console.log(`${out}/state.json: ${state.orders.length} orders over 14 days`);
