"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { quoteCart } from "@/actions/orders";
import { useCart } from "@/components/cart";
import { productEmoji, rupees } from "@/lib/format";
import { productPhoto } from "@/lib/photos";

export default function CartPage() {
  const { lines, subtotalPaise, setQty, applyPrices, ready } = useCart();
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  const [soldOut, setSoldOut] = useState<string[]>([]);
  const [priceNote, setPriceNote] = useState("");

  const ids = lines.map((l) => l.variantId).join(",");
  useEffect(() => {
    if (!ready || !ids) return;
    let cancel = false;
    quoteCart(ids.split(",")).then((rows) => {
      if (cancel) return;
      const byId = new Map(rows.map((r) => [r.variantId, r]));
      const changed = lines.some((l) => {
        const row = byId.get(l.variantId);
        return row && row.pricePaise !== l.pricePaise;
      });
      applyPrices(rows.map((r) => ({ variantId: r.variantId, pricePaise: r.pricePaise })));
      setPriceNote(changed ? "A price changed. Your total is updated." : "");
      setSoldOut(lines.filter((l) => byId.get(l.variantId)?.inStock === false).map((l) => l.name));
      setPhotos(Object.fromEntries(rows.map((r) => [r.variantId, r.imageUrl])));
    }).catch(() => {});
    return () => {
      cancel = true;
    };
    // Re-check when the set of items changes, not on every price write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ids]);

  if (!ready) return <p className="text-stone-500">Loading cart…</p>;
  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-display text-3xl font-medium text-green-950">Your cart is empty</h1>
        <Link href="/shop" className="inline-block rounded-full bg-green-900 px-7 py-3 font-semibold text-white transition hover:bg-green-700">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="font-display text-3xl font-medium text-green-950">Your cart</h1>
      {priceNote && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          {priceNote}
        </p>
      )}
      {soldOut.length > 0 && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          Sold out today: {soldOut.join(", ")}. Remove {soldOut.length === 1 ? "it" : "them"} before checkout.
        </p>
      )}
      <ul className="divide-y divide-green-950/10 overflow-hidden rounded-2xl border border-green-950/10 bg-white">
        {lines.map((l) => {
          const photo = photos[l.variantId] || productPhoto(l.name);
          return (
          <li key={l.variantId} className="flex items-center gap-3 p-4">
            <Link href={`/product/${l.slug}`} className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f4f1ea]">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl">{productEmoji(l.name, "")}</span>
              )}
            </Link>
            <div className="flex-1">
              <Link href={`/product/${l.slug}`} className="font-medium hover:text-green-800">{l.name}</Link>
              <p className="text-sm text-stone-500">
                {l.label} · {rupees(l.pricePaise)}
              </p>
            </div>
            <div className="flex items-center rounded-full border border-green-950/15">
              <button
                onClick={() => setQty(l.variantId, l.qty - 1)}
                aria-label="Decrease quantity"
                className="px-3.5 py-1.5"
              >
                −
              </button>
              <span className="w-6 text-center">{l.qty}</span>
              <button
                onClick={() => setQty(l.variantId, l.qty + 1)}
                aria-label="Increase quantity"
                className="px-3.5 py-1.5"
              >
                +
              </button>
            </div>
            <p className="w-16 text-right font-semibold">{rupees(l.pricePaise * l.qty)}</p>
          </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between rounded-2xl border border-green-950/10 bg-white p-5">
        <span className="font-medium">Subtotal</span>
        <span className="font-display text-2xl font-medium text-green-950">{rupees(subtotalPaise)}</span>
      </div>
      <p className="text-sm text-stone-500">Delivery fee is calculated at checkout.</p>
      <Link
        href="/checkout"
        className="block rounded-full bg-green-900 px-4 py-4 text-center text-lg font-semibold text-white transition hover:bg-green-700"
      >
        Proceed to checkout
      </Link>
    </div>
  );
}
