export type Dict = Record<string, any>;
export type Role = "counter" | "kitchen" | "owner";
export interface MenuItem { id: string; name: string; price: number; unit: string; step?: number; stock?: number | null; soldOut?: boolean; aliases?: string[]; [k: string]: any }
export interface Line { id: string; name: string; qty: number; price: number; unit: string; note?: string; done?: number; chefId?: string; unavailable?: boolean; amount?: number }
export interface Order { id: string; number: number; status: string; total: number; lines: Line[]; table?: string; paidAt?: number; startedAt?: number; pickupAt?: number; source?: string; payLater?: boolean; [k: string]: any }
export interface CartItem { id: string; qty: number; note?: string }
export interface Config { menu: { shop: string; items: MenuItem[] }; mock: boolean; payMode?: string; profile: Dict }
export interface Chef { id: string; name: string; lang: string; online: boolean; skills: string[]; also?: string[]; helpAny?: boolean; task?: Dict | null; queued?: Dict[]; [k: string]: any }

declare const __APP_VERSION__: string;
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";
