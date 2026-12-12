import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { art } from "../lib/art";
import type { MenuItem } from "../lib/types";

export const Status = ({ children, tone = "", icon, since }: { children: ReactNode; tone?: string; icon?: IconName; since?: number }) => (
  <span className={`status ${tone ? tone + "-tone" : ""}`} data-since={since}>{icon && <Icon name={icon} />}{children}</span>
);

export const Empty = ({ title, body, icon, children }: { title: string; body: string; icon?: IconName; children?: ReactNode }) => (
  <div className="empty">{icon && <div className="badge"><Icon name={icon} /></div>}<h2 className="title">{title}</h2><p className="muted">{body}</p>{children}</div>
);

export const Skeleton = ({ n = 4 }: { n?: number }) => <div className="stack">{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" />)}</div>;

const BANNER_ICON = { success: "checkCircle", warning: "warning", error: "error", info: "info" } as const;
export type Tone = keyof typeof BANNER_ICON;
export const Banner = ({ text, tone = "info", action, onAction }: { text: string; tone?: Tone; action?: string; onAction?: () => void }) => (
  <div className={`banner ${tone}-tone`} role="status"><Icon name={BANNER_ICON[tone]} /><span>{text.charAt(0).toUpperCase() + text.slice(1)}</span>{action && <button onClick={onAction}>{action}</button>}</div>
);

export const Choice = ({ id, title, body, icon, selected, onClick }: { id: string; title: string; body: string; icon: IconName; selected?: boolean; onClick: () => void }) => (
  <button type="button" data-choice={id} className={`card choice ${selected ? "selected" : ""}`} onClick={onClick}>
    <span className="badge"><Icon name={icon} /></span>
    <span className="grow"><span className="label">{title}</span><br /><span className={selected ? "" : "muted"}>{body}</span></span>
    <Icon name={selected ? "check" : "chevron"} />
  </button>
);

/** The little SVG drawing for a menu item (original artwork, no image files). */
export const Art = ({ item }: { item: MenuItem }) => <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: art(item) }} />;

export const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const mins = (since: number) => Math.max(0, Math.floor((Date.now() - since) / 60000));
export const ROLES = {
  counter: { label: "Counter", icon: "counter", blurb: "Take orders by voice and collect payment" },
  kitchen: { label: "Kitchen", icon: "kitchen", blurb: "See tasks and mark them done" },
  owner: { label: "Owner", icon: "owner", blurb: "Sales, menu, team and shop settings" },
} as const;

export async function copyText(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
export async function shareCode(shop: string, code: string): Promise<string | null> {
  const text = `Join ${shop} on Chitragupta for Shops. Shop code: ${code}`;
  if (navigator.share) { try { await navigator.share({ text }); } catch { /* cancelled */ } return null; }
  return (await copyText(text)) ? "Invite copied." : "Sharing isn't available here. Shop code: " + code;
}

/** "about 8 to 12 min" for a ready-time range; "ready" at zero. */
export const etaText = (e?: { lo: number; hi: number } | null) => (!e ? "" : e.hi <= 0 ? "any moment" : e.lo === e.hi ? `about ${e.lo} min` : `about ${e.lo} to ${e.hi} min`);
export const QueueChip = ({ q }: { q?: { level: string; lo: number; hi: number; ahead: number } | null }) => !q ? null
  : <Status tone={q.level === "quiet" ? "success" : q.level === "busy" ? "warning" : "error"}>{q.level === "quiet" ? "Quiet" : q.level === "busy" ? "Busy" : "Very busy"}{q.hi > 0 ? `: new orders ${etaText(q)}` : ""}{q.ahead ? ` · ${q.ahead} in progress` : ""}</Status>;
