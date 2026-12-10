import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "chitragupta-emailpay-")); process.env.SHOP = "kirana"; process.env.PARSER = "rules";
const B = await import("../src/bankmail.js");

// parsing: only money received counts, and the reference is picked up
assert.deepEqual(B.parseAlert("Dear Customer, your a/c X1234 is credited by Rs 80.00 on 10Dec26 transfer from RAVI Ref No 634512345678 -SBI"), { paise: 8000, utr: "634512345678" });
assert.deepEqual(B.parseAlert("Rs.1,250.50 credited to your account via UPI. UTR: 987654321012"), { paise: 125050, utr: "987654321012" });
assert.equal(B.parseAlert("Your a/c X1234 is debited by Rs 80.00 on 10Dec26 Ref No 634512345678"), null, "a debit is not a payment");
// Union Bank's table layout (credit version is the debit mail's format with the subject and account line turned around)
const union = (kind, dir) => `${kind} TRANSACTION ALERT Dear X , Greetings! Your fund transfer request through UPI has been processed successfully. Transaction Details 1. Payee Name : ASHA S 2. Amount : Rs. 50.00 3. Channel : UPI 4. Transaction ID/RRN : 100000000001 5. Transaction Status : Success 6. Transaction Date and Time : 09-12-2026 23:50:49 7. ${dir} Account Number : *0000 If you have not initiated this transaction, please report it`;
assert.deepEqual(B.parseAlert(union("CREDIT", "Credit")), { paise: 5000, utr: "100000000001" });
assert.equal(B.parseAlert(union("DEBIT", "Debit")), null, "the debit mail Union really sends is not a payment received");
assert.equal(B.parseAlert("Your OTP is 123456. Do not share."), null);
assert.equal(B.parseAlert("Statement for November attached."), null);

// trust: sender domain and DKIM/SPF
const good = "mx.google.com; dkim=pass header.i=@sbi.co.in header.s=s1; spf=pass smtp.mailfrom=alerts@sbi.co.in";
assert.equal(B.trusted({ from: "SBI Alerts <alerts@sbi.co.in>", authResults: good }).ok, true);
assert.equal(B.trusted({ from: "x@evil.com", authResults: good }).ok, false, "wrong sender");
assert.equal(B.trusted({ from: "alerts@sbi.co.in.evil.com", authResults: good }).ok, false, "lookalike domain");
assert.equal(B.trusted({ from: "alerts@sbi.co.in", authResults: "mx.google.com; dkim=fail header.i=@sbi.co.in; spf=fail smtp.mailfrom=sbi.co.in" }).ok, false, "forged mail");
assert.equal(B.trusted({ from: "alerts@sbi.co.in", authResults: "" }).ok, false, "no proof");
assert.equal(B.trusted({ from: "alerts@sbi.co.in", authResults: "" }, "sbi.co.in", false).ok, true, "auth check can be switched off for testing");

// matching: exact amount, after the QR was shown, once only
B.resetForTests(); const t0 = Date.now();
const a = B.reserve("S:ORD1", 80, t0); assert.equal(a, 8000);
assert.equal(B.claim("S:ORD1", a, t0), false, "nothing has arrived yet");
B.addEvent({ paise: 8000, utr: "111111111111", at: t0 + 5000 });
assert.equal(B.addEvent({ paise: 8000, utr: "111111111111", at: t0 + 5000 }), false, "the same alert twice is one payment");
assert.equal(B.claim("S:ORD1", a, t0), true); assert.equal(B.claim("S:ORD1", a, t0), false, "one payment pays one order");

// two open orders with the same total get different amounts, and each is paid only by its own credit
B.resetForTests();
const x = B.reserve("S:ORD2", 45, t0), y = B.reserve("S:ORD3", 45, t0); assert.equal(x, 4500); assert.equal(y, 4501);
assert.equal(B.reserve("S:ORD2", 45, t0), 4500, "asking again keeps the same amount");
B.addEvent({ paise: 4501, utr: "222222222222", at: t0 + 1000 });
assert.equal(B.claim("S:ORD2", x, t0), false); assert.equal(B.claim("S:ORD3", y, t0), true);

// an old credit does not pay a new order
B.resetForTests(); B.addEvent({ paise: 9900, utr: "333333333333", at: t0 - 60 * 60e3 });
assert.equal(B.claim("S:ORD4", B.reserve("S:ORD4", 99, t0), t0), false, "a payment from an hour earlier is not this order's");

// through the real adapter
process.env.PAYMENT_MODE = "email"; process.env.UPI_ID = "shop@sbi";
const P = await import("../src/pay.js"), O = await import("../src/orders.js"); B.resetForTests();
assert.equal(P.isMock(), false);
const o = O.createOrder([{ id: O.menu.items[0].id, qty: 1 }]);
assert.equal(await P.verifyPaid(o), false, "no QR yet, nothing to match");
const qr = await P.createQr(o); assert.match(qr, /^data:image\/svg\+xml;base64,/);
const link = Buffer.from(qr.split(",")[1], "base64").toString(); assert.ok(o.payPaise > 0 && o.qrAt);
assert.equal(await P.verifyPaid(o), false, "waiting for the bank's mail");
B.addEvent({ paise: o.payPaise, utr: "444444444444", at: Date.now() });
assert.equal(await P.verifyPaid(o), true); assert.equal(await P.verifyPaid(o), false, "already claimed");
delete process.env.UPI_ID; await assert.rejects(() => P.createQr(O.createOrder([{ id: O.menu.items[0].id, qty: 1 }])), /UPI_ID/);
process.env.PAYMENT_MODE = "mock"; const m = O.createOrder([{ id: O.menu.items[0].id, qty: 1 }]); assert.equal(await P.verifyPaid(m), false); m.mockPaid = true; assert.equal(await P.verifyPaid(m), true, "demo mode still works");
console.log("email pay ok");
