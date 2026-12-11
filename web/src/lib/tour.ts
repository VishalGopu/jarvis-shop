// Guided tour: a short spotlight walk-through. Skippable at any step (button, Esc, or tapping outside), shown once per
// device per tour, and replayable from the "Take the tour" menu item. Steps whose target isn't on screen are dropped.
import { ls } from "./api";
const seenKey = (k: string) => "tour_" + k;
let current: { finish: (done: boolean) => void } | null = null, registered: { key: string; steps: Step[] } | null = null;
export interface Step { sel?: string | string[]; title: string; body: string }
// Visiting any page with ?tour in the address (e.g. shop.golla.in/?tour) makes every tour show again.
try { if (new URLSearchParams(location.search).has("tour")) Object.keys(localStorage).filter((k) => k.startsWith("tour_")).forEach((k) => localStorage.removeItem(k)); } catch {}

const visible = (el: Element | null | undefined) => !!el && el.getClientRects().length > 0 && !el.closest(".hide");
const el = (tag: string, cls?: string, html?: string | null) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/** steps: [{ sel?: "#id" | ["#a","#b"], title, body }]. A step with no (visible) target is shown centred. */
export function startTour(key: string, steps: Step[], { force = false } = {}) {
  if (current || (!force && ls.get(seenKey(key)))) return;
  const list = steps.map((s) => ({ ...s, node: ([] as string[]).concat(s.sel || []).map((q) => document.querySelector(q)).find(visible) || null }))
    .filter((s) => !s.sel || s.node);
  if (!list.length) return;
  const prevFocus = document.activeElement;
  const root = el("div", "tour"), ring = el("div", "tour-ring"), card = el("div", "tour-card");
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-live", "polite");
  root.append(ring, card); document.body.append(root);
  let i = 0;
  const finish = (done: boolean) => { ls.set(seenKey(key), done ? "done" : "skipped"); removeEventListener("keydown", onKey); removeEventListener("resize", place); root.remove(); current = null; (prevFocus as HTMLElement | null)?.focus?.(); };
  const place = () => {
    const s = list[i], r = s.node?.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, pad = 8;
    if (r) {
      Object.assign(ring.style, { display: "block", left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      const ch = card.offsetHeight, below = r.bottom + pad + 12 + ch <= vh - 8;
      card.style.top = Math.max(8, below ? r.bottom + pad + 12 : r.top - pad - 12 - ch) + "px";
    } else { ring.style.display = "none"; card.style.top = Math.max(8, (vh - card.offsetHeight) / 2) + "px"; root.classList.add("dim"); }
    root.classList.toggle("dim", !r);
    card.style.left = Math.max(12, (vw - Math.min(card.offsetWidth, vw - 24)) / 2) + "px";
  };
  const show = () => {
    const s = list[i], last = i === list.length - 1;
    card.innerHTML = `<div class="tour-top"><span class="small muted">${i + 1} of ${list.length}</span><button class="tour-skip" type="button">Skip tour</button></div>
      <h3 class="tour-title">${s.title}</h3><p class="tour-body">${s.body}</p>
      <div class="tour-nav"><div class="tour-dots" aria-hidden="true">${list.map((_, n) => `<i class="${n === i ? "on" : ""}"></i>`).join("")}</div>
      ${i ? '<button class="btn tertiary sm" data-act="back" type="button">Back</button>' : ""}<button class="btn sm" data-act="next" type="button">${last ? "Got it" : "Next"}</button></div>`;
    s.node?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    place(); setTimeout(place, 320);                                   // again after the smooth scroll settles
    (card.querySelector('[data-act="next"]') as HTMLElement).focus({ preventScroll: true });
  };
  const go = (d: number) => { if (d > 0 && i === list.length - 1) return finish(true); i = Math.max(0, i + d); show(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finish(false); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
  card.onclick = (e) => { const t = e.target as HTMLElement; if (t.closest(".tour-skip")) finish(false); const a = (t.closest("[data-act]") as HTMLElement | null)?.dataset.act; if (a) go(a === "next" ? 1 : -1); };
  root.onclick = (e) => { if (e.target === root) finish(false); };
  addEventListener("keydown", onKey); addEventListener("resize", place);
  current = { finish };
  show();
}

/** A page registers its tour once; it starts by itself the first time, and "Take the tour" replays it. */
export function registerTour(key: string, steps: Step[], { delay = 700 } = {}) {
  registered = { key, steps };
  if (!ls.get(seenKey(key))) setTimeout(() => startTour(key, steps), delay);
}
export const replayTour = () => registered && (current?.finish(false), startTour(registered.key, registered.steps, { force: true }));
export const hasTour = () => !!registered;
