import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Empty, Skeleton, Status, clockTime, etaText } from "../components/ui";
import { fmtQty } from "../lib/units";
import type { Dict } from "../lib/types";

// Live tracker for one order, from the link that paid it. No login. The pickup code is shown here, on the customer's own screen, and never spoken.
const STEPS: [string, string][] = [["awaiting_payment", "Payment"], ["cooking", "Being prepared"], ["ready", "Ready to collect"], ["delivered", "Collected"]];

export function Track() {
  const token = useParams().token || "", api = `/api/track/${encodeURIComponent(token)}`;
  const [d, setD] = useState<Dict | null>(null), [err, setErr] = useState("");
  const load = useCallback(async () => { try { const r = await fetch(api); const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); setErr(""); } catch (e) { setErr((e as Error).message || "Can't reach the shop."); } }, [api]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  if (err && !d) return <div className="app"><Empty icon="error" title="Can't open this order" body={err} /></div>;
  if (!d) return <div className="app"><main className="page"><div className="scroll" style={{ paddingTop: 24 }}><Skeleton /></div></main></div>;
  const step = Math.max(0, STEPS.findIndex(([k]) => k === (d.status === "scheduled" ? "awaiting_payment" : d.status))), cancelled = d.status === "cancelled", cooking = d.status === "cooking";
  return (
    <div className="app"><main className="page">
      <header><h1 className="grow title" style={{ paddingLeft: 16 }}>{d.shop}</h1></header>
      <div className="scroll stack loose" style={{ flex: 1, overflowY: "auto" }}>
        <div className="card center-col"><div className="small muted">Order</div><div className="display">#{d.number}</div>
          {cancelled ? <Status tone="error">Cancelled</Status>
            : d.status === "ready" ? <Status tone="success" icon="checkCircle">Ready. Please collect it.</Status>
            : d.status === "delivered" ? <Status tone="success" icon="checkCircle">Collected. Enjoy!</Status>
            : d.status === "scheduled" ? <><Status tone="info">Booked for {clockTime(d.pickupAt)}</Status><p className="small muted">We start preparing it at {clockTime(d.startAt)}.</p></>
            : cooking ? <>{d.late ? <Status tone="warning">A little delayed, sorry. About {Math.max(2, d.eta?.hi || 0)} more min</Status> : <Status tone="info">Ready {etaText(d.eta)}</Status>}{d.ahead > 0 && <p className="small muted">{d.ahead} {d.ahead === 1 ? "order" : "orders"} ahead of yours</p>}</>
            : <Status tone="warning">{d.paid ? "Waiting" : "Waiting for payment"}{d.eta?.hi ? ` · ready ${etaText(d.eta)} after you pay` : ""}</Status>}</div>
        {!cancelled && <ol className="stack tight" style={{ listStyle: "none", padding: 0, margin: 0 }} aria-label="Progress">{STEPS.filter(([k]) => d.payLater ? k !== "awaiting_payment" : true).map(([k, label]) => { const i = STEPS.findIndex(([x]) => x === k), on = i <= step; return <li key={k} className="row" style={{ opacity: on ? 1 : .45 }}><span className="chip on" aria-hidden="true" style={{ minWidth: 28, justifyContent: "center" }}>{on ? "✓" : ""}</span><span className={i === step ? "label" : "muted"}>{label}</span></li>; })}</ol>}
        {d.pin && d.status !== "delivered" && !cancelled && <div className="card center-col"><div className="small muted">Your pickup code. Show it when you collect.</div><div className="display" style={{ letterSpacing: 6 }}>{d.pin}</div></div>}
        <div className="card"><h3 className="label">Your order</h3>{(d.lines || []).map((l: Dict, i: number) => <div key={i} className="orderline"><span>{fmtQty(l.qty, l.unit)} {l.name}</span></div>)}<div className="orderline"><span className="label">Total</span><span className="label">₹{d.total}</span></div></div>
        {d.status === "delivered" && <a className="btn secondary" href={d.review}>Rate your order (optional)</a>}
      </div>
    </main></div>
  );
}
