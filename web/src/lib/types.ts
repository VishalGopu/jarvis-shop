export type Dict = Record<string, any>;
export type Role = "counter" | "kitchen" | "owner";
export interface MenuItem { id: string; name: string; price: number; unit: string; step?: number; stock?: number | null; prepMin?: number | null; batch?: number | null; soldOut?: boolean; aliases?: string[]; [k: string]: any }
export interface Line { id: string; name: string; qty: number; price: number; unit: string; note?: string; done?: number; chefId?: string; unavailable?: boolean; amount?: number }
export interface Eta { lo: number; hi: number; min?: number }
export interface Queue { level: "quiet" | "busy" | "very busy"; lo: number; hi: number; ahead: number; paused: boolean }
export interface Order { eta?: Eta | null; late?: boolean; id: string; number: number; status: string; total: number; lines: Line[]; table?: string; paidAt?: number; startedAt?: number; pickupAt?: number; slot?: number; source?: string; payLater?: boolean; [k: string]: any }
export interface Slot { at: number; until: number; left: number }
export interface CartItem { id: string; qty: number; note?: string }
export interface Config { menu: { shop: string; items: MenuItem[] }; mock: boolean; payMode?: string; profile: Dict }
export interface Chef { id: string; name: string; lang: string; online: boolean; skills: string[]; also?: string[]; helpAny?: boolean; task?: Dict | null; queued?: Dict[]; [k: string]: any }

declare const __APP_VERSION__: string;
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";
