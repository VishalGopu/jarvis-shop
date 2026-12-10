// Payment adapter.
//  mock  (default): works offline; the "Simulate payment" button marks an order paid.
//  email          : real UPI to the shop's own UPI ID. The QR is a plain upi:// link for the exact amount, and the order is marked
//                   paid when the bank's "credited Rs X" e-mail for that amount arrives (see bankmail.js). Never trust the client.
import QRCode from "qrcode";
// SVG, not PNG: ~50x cheaper to produce, so QR generation never dominates the server CPU when many shops check out at once
const qrImage = async (text) => "data:image/svg+xml;base64," + Buffer.from(await QRCode.toString(text, { type: "svg", margin: 2, errorCorrectionLevel: "M" })).toString("base64");
import { menu } from "./orders.js";
import { reserve, claim } from "./bankmail.js";
const mode = () => (process.env.PAYMENT_MODE || "mock");
const keyOf = (order) => `${order.shop}:${order.id}`;
const upiLink = (vpa, rupees, order) => `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(menu.shop)}&am=${rupees}&cu=INR&tn=${encodeURIComponent(order.id)}`;

export async function createQr(order) {
  if (mode() === "email") {
    const vpa = process.env.UPI_ID; if (!vpa) throw new Error("UPI_ID is not set");
    const paise = reserve(keyOf(order), order.total);
    order.payPaise = paise; order.qrAt = Date.now();                    // the amount to match and when to start listening for it
    return qrImage(upiLink(vpa, (paise / 100).toFixed(2), order));
  }
  return qrImage(upiLink("demo@upi", order.total.toFixed(2), order));
}

// Returns true only when the money has really arrived. Never trust the client.
export async function verifyPaid(order) {
  if (mode() === "email") return !!order.payPaise && claim(keyOf(order), order.payPaise, order.qrAt || order.createdAt);
  return order.mockPaid === true;
}
export const isMock = () => mode() !== "email";
export const isEmail = () => mode() === "email";
