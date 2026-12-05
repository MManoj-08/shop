import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductBuy } from "@/components/product-buy";
import { db } from "@/lib/db";
import { productEmoji, qtyLabel, rupees, type UnitName } from "@/lib/format";
import { productPhoto } from "@/lib/photos";

export default async function ProductPage(props: PageProps<"/product/[slug]">) {
  const { slug } = await props.params;
  const product = await db.product.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      variants: { orderBy: { pricePaise: "asc" } },
    },
  });
  if (!product || !product.active) notFound();

  const photo = productPhoto(product.nameEn);
  const variants = product.variants.map((v) => ({
    id: v.id,
    pricePaise: v.pricePaise,
    priceText: rupees(v.pricePaise),
    label: qtyLabel(v.unit as UnitName, v.quantity),
  }));
  const cat = product.category;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-2 lg:items-start">
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-3xl border border-green-950/10 bg-[#f4f1ea]">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.nameEn}
            className="h-full w-full object-contain p-8 mix-blend-multiply"
          />
        ) : photo ? (
          <Image src={photo} alt={product.nameEn} fill priority sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" />
        ) : (
          <span className="text-8xl">{productEmoji(product.nameEn, cat.slug)}</span>
        )}
        {!product.inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/65">
            <span className="rounded-full bg-stone-800 px-4 py-1.5 text-sm font-semibold text-white">Sold out today</span>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <p className="text-sm text-stone-500">
          <Link href="/" className="hover:text-green-700">Home</Link>
          {cat.parent && (
            <>
              {" / "}
              <Link href={`/category/${cat.parent.slug}`} className="hover:text-green-700">{cat.parent.nameEn}</Link>
            </>
          )}
          {" / "}
          <Link href={`/category/${cat.slug}`} className="hover:text-green-700">{cat.nameEn}</Link>
        </p>
        <div>
          <h1 className="font-display text-3xl font-medium text-green-950">{product.nameEn}</h1>
          {product.nameKn && <p className="mt-1 text-stone-500">{product.nameKn}</p>}
        </div>
        {product.description && <p className="leading-relaxed text-stone-600">{product.description}</p>}
        <div className="rounded-2xl border border-green-950/10 bg-white p-5">
          {variants.length > 0 ? (
            <ProductBuy name={product.nameEn} slug={product.slug} variants={variants} inStock={product.inStock} />
          ) : (
            <p className="text-sm text-stone-500">This item has no size yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
