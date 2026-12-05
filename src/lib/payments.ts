import "server-only";
import { db } from "./db";

// How long a customer has to pay after placing an order
export const PAY_WINDOW_MIN = 30;
// How many times a customer may enter a payment reference for one order
export const MAX_UTR_TRIES = 3;

export const payDeadline = () => new Date(Date.now() + PAY_WINDOW_MIN * 60_000);

// The shop's UPI details come from .env. Without them the shop cannot take orders.
export function upiConfig() {
  const vpa = process.env.SHOP_UPI_ID?.trim();
  if (!vpa) return null;
  return { vpa, name: process.env.SHOP_UPI_NAME?.trim() || "Kudla Santhe" };
}

// The link behind the QR code. UPI apps open it with the amount and note already filled in.
export function upiLink(orderNumber: number, amountPaise: number) {
  const c = upiConfig();
  if (!c) return null;
  const enc = (v: string) => encodeURIComponent(v).replace(/%40/g, "@");
  return (
    `upi://pay?pa=${enc(c.vpa)}&pn=${encodeURIComponent(c.name)}` +
    `&am=${(amountPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${orderNumber}`)}`
  );
}

// Cancels orders whose payment deadline passed without any payment reference. It runs
// whenever an order page is opened, so no timer or background job is needed.
export async function expireUnpaidOrders() {
  const now = new Date();
  // Lock the unpaid rows first. A UTR saved in the same moment waits, then this query
  // no longer sees that payment, so a paid order is not cancelled.
  return db.$transaction(async (tx) => {
    const stale = await tx.$queryRaw<{ id: string; orderId: string }[]>`
      SELECT p.id, p."orderId" AS "orderId"
      FROM "Payment" p
      INNER JOIN "Order" o ON o.id = p."orderId"
      WHERE p.status = 'PENDING'::"PaymentStatus"
        AND p.utr IS NULL
        AND p."payBy" < ${now}
        AND o.status = 'PLACED'::"OrderStatus"
        AND o."paymentMethod" = 'ONLINE'::"PaymentMethod"
      FOR UPDATE OF p
    `;
    if (stale.length === 0) return 0;
    const ids = stale.map((p) => p.id);
    const orderIds = stale.map((p) => p.orderId);
    await tx.payment.updateMany({
      where: { id: { in: ids }, status: "PENDING", utr: null },
      data: { status: "FAILED" },
    });
    await tx.order.updateMany({
      where: {
        id: { in: orderIds },
        status: "PLACED",
        payment: { is: { status: "FAILED", utr: null } },
      },
      data: { status: "CANCELLED" },
    });
    return stale.length;
  });
}
