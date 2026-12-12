import type { Dict } from "./types";

export const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};

// Server base URL: "" when served by the backend itself; set when the app is opened against another server.
export const base = () => ls.get("api") || "";
export function setServer(force: boolean): boolean {
  const cur = base();
  if (force || (!cur && location.hostname === "localhost" && location.protocol === "https:")) {
    const v = prompt("Backend server URL (e.g. http://192.168.1.10:3000)", cur || "http://");
    if (v == null) return false;
    try {
      const u = new URL(/^https?:\/\//i.test(v.trim()) ? v.trim() : "http://" + v.trim());
      if (!u.hostname || !["http:", "https:"].includes(u.protocol) || u.username || u.password || u.pathname !== "/" || u.search || u.hash) throw new Error();
      ls.set("api", u.origin);
      return true;
    } catch { alert("Enter the server address only, for example http://192.168.0.33:3000"); return false; }
  }
  return false;
}

// Multi-shop mode: each role (counter / kitchen / owner) holds its own signed token from joining with the shop code.
// The role is per TAB (sessionStorage) so one browser can hold counter + kitchen + owner tabs of the same shop.
export const setRole = (role: string) => { ls.set("role", role); try { sessionStorage.setItem("role", role); } catch { /* ignore */ } };
const roleNow = () => { try { return sessionStorage.getItem("role") || ls.get("role") || ""; } catch { return ""; } };
export const token = () => ls.get("tok_" + roleNow()) || "";
const hdr = (extra: Dict = {}) => { const t = token(); return t ? { ...extra, Authorization: "Bearer " + t } : extra; };
async function done(r: Response) {
  if (r.status === 401) { ls.del("tok_" + roleNow()); if (location.pathname !== "/") location.href = "/?pick"; }
  return r.json();
}
export const get = <T = any>(u: string): Promise<T> => fetch(base() + u, { headers: hdr() }).then(done);
export const post = <T = any>(u: string, b?: unknown): Promise<T> => fetch(base() + u, { method: "POST", headers: hdr({ "Content-Type": "application/json" }), body: JSON.stringify(b ?? {}) }).then(done);

export function openEvents(on: (e: Dict) => void, online?: (ok: boolean) => void): EventSource {
  const t = token();
  const es = new EventSource(base() + "/api/events" + (t ? "?t=" + encodeURIComponent(t) : ""));
  es.onmessage = (m) => { try { on(JSON.parse(m.data)); } catch { /* ignore malformed event */ } };
  es.onopen = () => online?.(true);
  es.onerror = () => online?.(false);
  return es;
}

export function clearSession() {
  ["code", "role", "tok_counter", "tok_kitchen", "tok_owner", "kwho"].forEach(ls.del);
  try { sessionStorage.removeItem("role"); } catch { /* ignore */ }
}
