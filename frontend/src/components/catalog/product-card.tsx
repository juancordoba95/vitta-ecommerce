import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { isPlaceholderImage } from "@/lib/images";

/** Catalog card. Sizes are picked on the product page, so the card links there. */
export function ProductCard({ product }: { product: ProductSummary }) {
  return (
    <article className="group h-full">
      <Link
        href={`/productos/${product.slug}`}
        className="flex h-full flex-col rounded-2xl border border-rose/10 bg-white p-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-rose/30 hover:shadow-[0_8px_24px_-12px_rgb(184_86_111/0.35)] sm:p-2.5"
      >
        <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-peach/30">
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
              unoptimized={isPlaceholderImage(product.imageUrl)}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full items-center justify-center font-script text-3xl text-charcoal/40">
              Vitta
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1">
          <h3 className="text-sm leading-snug font-normal">{product.name}</h3>
          <p className="mt-1 text-[0.95rem] font-medium">{formatPrice(product.price)}</p>
          <span className="mt-3 rounded-full bg-rose py-2 text-center text-[0.65rem] tracking-label text-on-rose uppercase transition-colors group-hover:bg-rose-dark">
            Ver producto
          </span>
        </div>
      </Link>
    </article>
  );
}
