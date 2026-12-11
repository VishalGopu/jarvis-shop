import { useEffect, useState, type FormEvent } from "react";
import { base } from "../lib/api";

interface ShopRow { name: string; code: string; profile: string; ordersToday: number; revenueToday: number; ordersTotal: number; usage?: { today?: { stt?: number } } }

export function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem("ak") || ""), [msg, setMsg] = useState(""), [rows, setRows] = useState<ShopRow[]>([]);
  async function load() {
    sessionStorage.setItem("ak", key);
    const r = await fetch(base() + "/api/admin/shops", { headers: { "x-admin-key": key } }), d = await r.json();
    if (d.error) { setMsg(d.error); setRows([]); return; }
    setMsg(`${d.shops.length} shops · ${d.loaded} loaded in memory`); setRows([...d.shops].sort((a: ShopRow, b: ShopRow) => b.ordersToday - a.ordersToday));
  }
  useEffect(() => { if (key) load().catch(() => setMsg("Can't reach the server.")); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const submit = (e: FormEvent) => { e.preventDefault(); load().catch(() => setMsg("Can't reach the server.")); };
  return (
    <div className="app wide"><main className="scroll stack">
      <h1 className="title">All shops</h1>
      <form className="inputbar" style={{ maxWidth: 480 }} onSubmit={submit}><input type="password" placeholder="Admin key" aria-label="Admin key" value={key} onChange={(e) => setKey(e.target.value)} /><button className="btn">Load</button></form>
      <p className="muted">{msg}</p>
      <div className="card" style={{ flex: "none", overflowX: "auto" }}><table><thead><tr><th>Shop</th><th>Type</th><th>Orders today</th><th>Sales today</th><th>Voice calls today</th><th>Total orders</th></tr></thead>
        <tbody>{rows.map((s) => <tr key={s.code}><td>{s.name}<br /><span className="small muted">{s.code}</span></td><td>{s.profile}</td><td>{s.ordersToday}</td><td>₹{s.revenueToday}</td><td>{s.usage?.today?.stt || 0}</td><td>{s.ordersTotal}</td></tr>)}</tbody></table></div>
    </main></div>
  );
}
