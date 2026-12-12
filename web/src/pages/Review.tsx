import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Empty, Skeleton } from "../components/ui";
import { Icon } from "../components/Icon";

// Review page, opened from the "Rate your order" link. The agent asks (spoken, in the customer's language) how the quantity and quality were,
// follows up if something was wrong, and takes the answer by tap or voice. No login.
const LANGS: [string, string][] = [["en-IN", "English"], ["hi-IN", "हिन्दी"], ["te-IN", "తెలుగు"]];
const QTY: [string, string][] = [["less", "Too little"], ["ok", "Just right"], ["more", "Too much"]];
const pickLang = () => { try { const v = localStorage.getItem("selflang"); if (v) return v; } catch { /* ignore */ } const n = (navigator.language || "en").slice(0, 2); return n === "hi" ? "hi-IN" : n === "te" ? "te-IN" : "en-IN"; };

export function Review() {
  const token = useParams().token || "", api = `/api/review/${encodeURIComponent(token)}`;
  const [info, setInfo] = useState<{ shop: string; number: number; reviewed: boolean; canReview: boolean } | null>(null), [err, setErr] = useState("");
  const [lang, setLang] = useState(pickLang), [qty, setQty] = useState(""), [quality, setQuality] = useState(0), [comment, setComment] = useState(""), [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [skipped, setSkipped] = useState(false), [listening, setListening] = useState(false), asked = useRef(false), sorry = useRef(false), rec = useRef<any>(null);

  const speak = useCallback(async (key: "ask" | "sorry" | "thanks") => {
    let text = "", audio: string | null = null;
    try { const r = await fetch(api + "/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, lang }) }); const j = await r.json(); text = j.text || ""; audio = j.audio; } catch { /* offline */ }
    if (audio) new Audio("data:audio/wav;base64," + audio).play().catch(() => {});
    else if (text && "speechSynthesis" in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u); }
    return text;
  }, [api, lang]);

  useEffect(() => { (async () => { try { const r = await fetch(api); const j = await r.json(); if (!r.ok) throw new Error(j.error); setInfo(j); } catch (e) { setErr((e as Error).message || "This review link is not valid."); } })(); }, [api]);
  useEffect(() => { if (info && info.canReview && !info.reviewed && !asked.current) { asked.current = true; speak("ask").then(setSaid); } }, [info, speak]);
  // a poor answer: the agent says sorry and asks what went wrong
  useEffect(() => { if (!sorry.current && !done && ((quality > 0 && quality <= 2) || qty === "less")) { sorry.current = true; speak("sorry").then(setSaid); } }, [quality, qty, done, speak]);

  function dictate() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new SR(); r.lang = lang; r.interimResults = false; r.continuous = false; rec.current = r;
    r.onresult = (e: any) => setComment((c) => (c ? c + " " : "") + Array.from(e.results).map((x: any) => x[0].transcript).join(" ")); r.onend = () => setListening(false); r.onerror = () => setListening(false);
    setListening(true); try { r.start(); } catch { setListening(false); }
  }
  async function submit() {
    if ((!qty && !quality && !comment.trim()) || busy) return; setBusy(true);
    try { const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quantity: qty || undefined, quality: quality || undefined, comment }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setDone(true); speak("thanks").then(setSaid); }
    catch (e) { setSaid((e as Error).message || "Could not save. Try again."); } finally { setBusy(false); }
  }

  if (err) return <div className="app"><Empty icon="error" title="Can't open this review" body={err} /></div>;
  if (!info) return <div className="app"><main className="page"><div className="scroll" style={{ paddingTop: 24 }}><Skeleton /></div></main></div>;
  if (info.reviewed || done) return <div className="app"><main className="page"><div className="scroll center-col" style={{ paddingTop: 56 }}><div className="ok" style={{ fontSize: 48 }}>✔</div><h1 className="title">Thank you</h1><p className="muted">{done && said ? said : "Your feedback for order #" + info.number + " is saved."}</p></div></main></div>;
  if (skipped) return <div className="app"><main className="page"><div className="scroll center-col" style={{ paddingTop: 56 }}><h1 className="title">No problem</h1><p className="muted">Thanks for ordering from {info.shop}.</p></div></main></div>;
  if (!info.canReview) return <div className="app"><Empty icon="info" title="After you collect it" body={`You can rate order #${info.number} once you have collected it. It's optional, and this link will keep working.`} /></div>;

  return (
    <div className="app"><main className="page">
      <header><h1 className="grow title" style={{ paddingLeft: 16 }}>{info.shop}</h1>
        <select className="compact" aria-label="Language" value={lang} onChange={(e) => { setLang(e.target.value); try { localStorage.setItem("selflang", e.target.value); } catch { /* ignore */ } }} style={{ marginRight: 16 }}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></header>
      <div className="scroll stack loose" style={{ flex: 1, overflowY: "auto" }}>
        <div className="card"><div className="small muted">Order #{info.number}</div><p style={{ marginTop: 4 }}>{said || "How was your order?"}</p>
          <button className="btn secondary sm" onClick={() => speak(sorry.current && (quality <= 2 || qty === "less") ? "sorry" : "ask").then(setSaid)}><Icon name="speaker" />Listen</button></div>
        <div><h3 className="label">Quantity (optional)</h3><div className="row wrap">{QTY.map(([k, n]) => <button key={k} className={`chip ${qty === k ? "on" : ""}`} aria-pressed={qty === k} onClick={() => setQty(k)}>{qty === k && <Icon name="check" />}{n}</button>)}</div></div>
        <div><h3 className="label">Quality (optional)</h3><div className="row" role="group" aria-label="Quality, 1 to 5 stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={`chip ${quality >= n ? "on" : ""}`} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={quality === n} onClick={() => setQuality(n)} style={{ minWidth: 48, fontSize: 20 }}>★</button>)}</div></div>
        <div><h3 className="label">Anything else? (optional)</h3>
          <div className="inputbar"><input placeholder="Tell us in your own words" value={comment} maxLength={300} onChange={(e) => setComment(e.target.value)} />
            {((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && <button className={`iconbtn ${listening ? "on" : ""}`} aria-label={listening ? "Stop listening" : "Speak your feedback"} onClick={dictate}><Icon name="mic" /></button>}</div></div>
      </div>
      <footer><button className="btn block" disabled={(!qty && !quality && !comment.trim()) || busy} onClick={submit}>{busy ? "Sending…" : "Send feedback"}</button><button className="btn tertiary block" onClick={() => setSkipped(true)}>Skip, no thanks</button></footer>
    </main></div>
  );
}
