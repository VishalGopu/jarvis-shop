import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Art, Empty, Skeleton } from "../components/ui";
import { Icon } from "../components/Icon";
import { fmtQty, unitPrice } from "../lib/units";
import type { CartItem, Dict, MenuItem } from "../lib/types";

// Customer self-order page, opened from the shop's QR or link: pick, pay, done. No login. The clock is the owner's "time to order" limit.
type Cfg = { shop: string; items: MenuItem[]; payOnline: boolean; orderMin: number; payMin: number; extMin: number; session: string; now: number };
const LANGS: [string, string][] = [["en-IN", "English"], ["hi-IN", "हिन्दी"], ["te-IN", "తెలుగు"]];
const YES = /\b(yes|yeah|yep|yup|ok|okay|sure)\b|हाँ|हां|जी|ठीक|అవును|సరే|ఔను/i, NO = /\b(no|nope|nah)\b|नहीं|नही|कैंसल|కాదు|వద్దు|లేదు/i;
const pickLang = () => { try { const v = localStorage.getItem("selflang"); if (v) return v; } catch { /* ignore */ } const n = (navigator.language || "en").slice(0, 2); return n === "hi" ? "hi-IN" : n === "te" ? "te-IN" : "en-IN"; };
type Done = { number: number; pin: string; total: number; payLater?: boolean; reviewUrl?: string };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function SelfOrder() {
  const code = (useParams().code || "").toUpperCase();
  const [cfg, setCfg] = useState<Cfg | null>(null), [err, setErr] = useState(""), [cart, setCart] = useState<CartItem[]>([]);
  const [left, setLeft] = useState(0), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [done, setDone] = useState<Done | null>(null);
  const [lang, setLang] = useState(pickLang), [ext, setExt] = useState(false), [prompt, setPrompt] = useState<string>(""), [stopped, setStopped] = useState(false), [asked, setAsked] = useState(false);

  const start = useCallback(async () => {
    setErr(""); setMsg(""); setCart([]); setCfg(null); setExt(false); setPrompt(""); setStopped(false); setAsked(false);
    try { const r = await fetch(`/api/self/${encodeURIComponent(code)}`); const j = await r.json(); if (!r.ok) throw new Error(j.error || "This shop is not available."); setCfg(j); setLeft(j.orderMin * 60); }
    catch (e) { setErr((e as Error).message); }
  }, [code]);
  useEffect(() => { start(); }, [start]);
  const [endAt, setEndAt] = useState(0);
  useEffect(() => { if (cfg) setEndAt(Date.now() + cfg.orderMin * 60e3); }, [cfg]);
  useEffect(() => { if (!cfg || done || !endAt) return; const tick = () => setLeft(Math.max(0, Math.round((endAt - Date.now()) / 1000))); tick(); const id = setInterval(tick, 500); return () => clearInterval(id); }, [cfg, done, endAt]);

  // Say a fixed phrase in the customer's language (the server's cached speech, or the phone's own voice as a fallback). Resolves with its text.
  const speak = useCallback(async (key: "timeup" | "final") => {
    let text = "", audio: string | null = null;
    try { const r = await fetch(`/api/self/${encodeURIComponent(code)}/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, lang }) }); const j = await r.json(); text = j.text || ""; audio = j.audio; } catch { /* offline: just show nothing spoken */ }
    if (audio) new Audio("data:audio/wav;base64," + audio).play().catch(() => {});
    else if (text && "speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u); }
    return text;
  }, [code, lang]);

  const finish = useCallback(async () => { setStopped(true); setPrompt(await speak("final") || "Time is over. Please contact the staff and step aside so the next person can order."); }, [speak]);
  const extend = useCallback(async () => {
    if (!cfg) return; speechSynthesis?.cancel?.();
    try { const r = await fetch(`/api/self/${encodeURIComponent(code)}/extend`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: cfg.session }) }); const j = await r.json();
      if (!r.ok) return finish();
      setCfg({ ...cfg, session: j.session }); setExt(true); setAsked(false); setPrompt(""); setEndAt(Date.now() + j.extMin * 60e3); setMsg(`${j.extMin} more minutes. Please finish your order.`);
    } catch { setMsg("Network problem. Try again."); }
  }, [cfg, code, finish]);

  // time is up: first time, ask once (spoken) whether they will finish in the extra minutes; the second time, say goodbye and stop
  useEffect(() => {
    if (!cfg || done || left > 0 || stopped || asked) return;
    if (ext) { finish(); return; }
    setAsked(true); speak("timeup").then((t) => setPrompt(t || `Your ordering time is over. Can you finish within ${cfg.extMin} minutes?`));
  }, [cfg, done, left, stopped, asked, ext, speak, finish]);

  // listen for a spoken "yes" or "no" while the question is open (the phone's own speech recognition; the buttons always work)
  useEffect(() => {
    if (!prompt || stopped || ext) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return;
    const rec = new SR(); rec.lang = lang; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (e: any) => { const said = Array.from(e.results).map((r: any) => r[0].transcript).join(" "); if (YES.test(said)) { rec.stop(); extend(); } else if (NO.test(said)) { rec.stop(); finish(); } };
    rec.onerror = () => {}; try { setTimeout(() => { try { rec.start(); } catch { /* already started */ } }, 4000); } catch { /* ignore */ }
    return () => { try { rec.abort(); } catch { /* ignore */ } };
  }, [prompt, stopped, ext, lang, extend, finish]);

  const qtyOf = (id: string) => cart.find((c) => c.id === id)?.qty || 0;
  const change = (i: MenuItem, d: number) => setCart((c) => { const step = i.step && i.step < 1 ? i.step : 1, q = Math.max(0, Math.round((qtyOf(i.id) + d * step) * 100) / 100); return q ? [...c.filter((x) => x.id !== i.id), { id: i.id, qty: q }] : c.filter((x) => x.id !== i.id); });
  const total = useMemo(() => cart.reduce((s, c) => s + Math.round(c.qty * (cfg?.items.find((i) => i.id === c.id)?.price || 0)), 0), [cart, cfg]);
  const count = cart.length, up = !!cfg && left === 0 && (!!prompt || stopped);

  async function order() {
    if (!cfg || !count || busy) return; setBusy(true); setMsg("");
    try {
      const r = await fetch(`/api/self/${encodeURIComponent(code)}/checkout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cart, session: cfg.session, lang: "en-IN" }) });
      const j: Dict = await r.json();
      if (!r.ok) { setMsg(j.error || "Could not place the order."); if (j.restart) { setStopped(true); setPrompt(j.error); } return; }
      if (j.payUrl) { location.href = j.payUrl; return; }                     // pay page: Razorpay, then "Payment received" with the pickup code
      setDone(j as Done);
    } catch { setMsg("Network problem. Try again."); } finally { setBusy(false); }
  }

  if (err) return <div className="app"><Empty icon="error" title="Can't open this shop" body={err} /></div>;
  if (done) return <div className="app"><main className="page"><div className="scroll center-col" style={{ paddingTop: 56 }}>
    <div className="ok" style={{ fontSize: 48 }}>✔</div><h1 className="title">Order #{done.number} placed</h1>
    <p className="muted">Pickup code</p><div className="display" style={{ letterSpacing: 6 }}>{done.pin}</div>
    <p className="muted">Pay ₹{done.total} when it's ready. Show this code at the counter.</p>
    {done.reviewUrl && <a className="btn secondary" href={done.reviewUrl}>Rate your order later (optional)</a>}</div></main></div>;
  if (!cfg) return <div className="app"><main className="page"><div className="scroll" style={{ paddingTop: 24 }}><Skeleton /></div></main></div>;

  return (
    <div className="app">
      <main className="page">
        <header><h1 className="grow title" style={{ paddingLeft: 16 }}>{cfg.shop}</h1>
          <select className="compact" aria-label="Language" value={lang} onChange={(e) => { setLang(e.target.value); try { localStorage.setItem("selflang", e.target.value); } catch { /* ignore */ } }} style={{ marginRight: 8 }}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
          <span className={`chip ${left <= 30 ? "on" : ""}`} role="timer" aria-label="Time left to order" style={{ marginRight: 16 }}>{mmss(left)}</span></header>
        <div className="scroll" style={{ flex: 1, overflowY: "auto" }}>
          <div className="dishes">{cfg.items.map((i) => { const q = qtyOf(i.id); return (
            <div key={i.id} className={`dish ${q ? "picked" : ""}`} style={{ cursor: "default" }}>
              <Art item={i} />{i.soldOut && <span className="tag">Sold out</span>}<span className="name">{i.name}</span>
              <span className="price"><span>{unitPrice(i)}</span>
                {q ? <span className="stepper"><button className="iconbtn" aria-label={`Less ${i.name}`} onClick={() => change(i, -1)}>−</button><b>{fmtQty(q, i.unit)}</b><button className="iconbtn" aria-label={`More ${i.name}`} onClick={() => change(i, 1)}><Icon name="plus" /></button></span>
                  : <button className="add" aria-label={`Add ${i.name}`} disabled={i.soldOut} onClick={() => change(i, 1)} style={{ border: 0 }}><Icon name="plus" /></button>}</span>
            </div>); })}</div>
        </div>
        <footer>
          {up ? <><p className="muted" role="alert" style={{ textAlign: "center" }}>{prompt}</p>
              {stopped ? <button className="btn block" onClick={start}>Start again</button>
                : <div className="row"><button className="btn grow" onClick={extend}>Yes, {cfg.extMin} more min</button><button className="btn secondary grow" onClick={finish}>No, step aside</button></div>}</>
            : <>{msg && <p role="alert" className="muted" style={{ textAlign: "center" }}>{msg}</p>}
              <button className="btn block" disabled={!count || busy} onClick={order}>{busy ? "Placing…" : count ? `${cfg.payOnline ? "Pay" : "Order"} ₹${total}` : "Pick something"}</button></>}
        </footer>
      </main>
    </div>
  );
}
