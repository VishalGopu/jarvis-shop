/** Theme choice: follow the system (default), or force light or dark. Saved on this device. */
const ORDER = ["auto", "light", "dark"] as const;
type Mode = (typeof ORDER)[number];
const META = { light: "#ffffff", dark: "#012b72" };

export function themeMode(): Mode {
  try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark" ? t : "auto"; } catch { return "auto"; }
}
export const nextTheme = (): Mode => ORDER[(ORDER.indexOf(themeMode()) + 1) % ORDER.length];
export function setTheme(m: Mode) {
  const root = document.documentElement;
  try { if (m === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", m); } catch { /* private mode */ }
  const dark = m === "dark" || (m === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "dark" : "light";
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((el) => { el.content = dark ? META.dark : META.light; el.removeAttribute("media"); });
}
