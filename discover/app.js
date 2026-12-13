// The public list of shops. Everything shown comes from the server; nothing about a shop is written here.
const BASE = (window.DISCOVER_API || location.origin).replace(/\/+$/, "");
const REFRESH_MS = 30000;
const FIELDS = ["q", "city", "area", "type", "wait", "sort"];
const $ = (id) => document.getElementById(id);

const chosen = Object.fromEntries(new URLSearchParams(location.search));   // filters are kept in the address, so a view can be shared
let shops = null, failed = false;

const same = (a, b) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

function options(id, all, pairs) {
  const select = $(id), list = [["", all], ...pairs];
  if (chosen[id] && !pairs.some(([v]) => same(v, chosen[id]))) list.push([chosen[id], chosen[id]]);   // keep a choice that has no shop just now
  select.replaceChildren(...list.map(([value, text]) => new Option(text, value)));
  select.value = list.find(([v]) => same(v, chosen[id] || ""))?.[0] ?? "";
}
const unique = (values) => [...new Map(values.filter(Boolean).map((v) => [v.toLowerCase(), v])).values()].sort((a, b) => a.localeCompare(b));

function fillFilters() {
  options("city", "All cities", unique(shops.map((s) => s.city)).map((v) => [v, v]));
  const inCity = shops.filter((s) => !chosen.city || same(s.city, chosen.city));
  options("area", "All areas", unique(inCity.map((s) => s.area)).map((v) => [v, v]));
  options("type", "All types", [...new Map(shops.map((s) => [s.type, s.typeLabel]))]);
}

function waitText({ lo, hi, paused }) {
  if (paused) return "Too busy right now";
  if (!hi) return "No wait";
  return lo === hi ? `${hi} min` : `${lo}–${hi} min`;
}
const tone = ({ level, paused }) => (paused ? "paused" : level === "quiet" ? "quiet" : level === "busy" ? "busy" : "full");

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;               // shop names are typed by owners: never put them in as HTML
  return node;
}

function card(s) {
  const link = el("a", "card");
  link.href = new URL(s.orderPath, BASE + "/").href;
  const about = el("div", "about");
  const title = el("h2", "", s.name);
  if (s.demo) title.append(el("small", "demo", "Demo"));
  about.append(
    title,
    el("p", "place", [s.area, s.city].filter(Boolean).join(", ")),
    el("p", "kind", s.typeLabel),
  );
  if (s.wait.delayMin) about.append(el("p", "late", `Running about ${s.wait.delayMin} min late`));
  if (s.wait.nextSlot) about.append(el("p", "slot", `Next pickup slot ${new Date(s.wait.nextSlot).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`));
  const wait = el("div", `wait ${tone(s.wait)}`);
  wait.append(el("strong", "", waitText(s.wait)), el("span", "", s.wait.ahead ? `${s.wait.ahead} ${s.wait.ahead === 1 ? "order" : "orders"} ahead` : "waiting time"));
  link.append(about, wait);
  const item = el("li");
  item.append(link);
  return item;
}

function render() {
  if (!shops) { $("status").textContent = failed ? "Can't load the shops just now. Trying again…" : "Loading shops…"; return; }
  const q = (chosen.q || "").trim().toLowerCase(), max = Number(chosen.wait) || 0;
  const shown = shops.filter((s) =>
    (!q || `${s.name} ${s.area} ${s.city}`.toLowerCase().includes(q)) &&
    (!chosen.city || same(s.city, chosen.city)) &&
    (!chosen.area || same(s.area, chosen.area)) &&
    (!chosen.type || s.type === chosen.type) &&
    (!max || (!s.wait.paused && s.wait.hi <= max)));
  const byName = (a, b) => a.name.localeCompare(b.name);
  shown.sort(chosen.sort === "name" ? byName : (a, b) => a.wait.paused - b.wait.paused || a.wait.hi - b.wait.hi || byName(a, b));
  $("shops").replaceChildren(...shown.map(card));
  const count = `${shown.length} ${shown.length === 1 ? "shop" : "shops"}`;
  $("status").textContent = !shops.length ? "No shops are listed yet." : !shown.length ? "No shop matches these filters." : failed ? `${count} · waiting times may be out of date` : count;
}

async function load() {
  try {
    const res = await fetch(BASE + "/api/public/shops", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    shops = (await res.json()).shops;
    failed = false;
    fillFilters();
  } catch { failed = true; }
  render();
}

function changed(event) {
  const { id, value } = event.target;
  if (!FIELDS.includes(id)) return;
  chosen[id] = value;
  if (id === "city") chosen.area = "";
  const query = new URLSearchParams(FIELDS.filter((f) => chosen[f]).map((f) => [f, chosen[f]])).toString();
  history.replaceState(null, "", query ? "?" + query : location.pathname);
  if (shops && id === "city") fillFilters();
  render();
}

for (const id of ["q", "wait", "sort"]) $(id).value = chosen[id] || "";
$("filters").addEventListener("input", changed);
$("filters").addEventListener("submit", (e) => e.preventDefault());
setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
load();
