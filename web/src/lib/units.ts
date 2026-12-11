// One implementation, shared with the server: src/units.js
import * as u from "../../../src/units.js";
export const fmtQty: (q: number, unit?: string, speak?: boolean) => string = u.fmtQty;
export const lineText: (l: Record<string, any>, speak?: boolean) => string = u.lineText;
export const unitPrice: (i: Record<string, any>) => string = u.unitPrice;
