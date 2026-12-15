import { Suspense } from "react";
import { HeroBanner } from "@/components/hero-banner";
import { Catalog } from "@/components/catalog/catalog";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <HeroBanner />
      <section
        id="catalogo"
        aria-labelledby="catalog-title"
        className="mx-auto max-w-6xl scroll-mt-6 px-4 pt-12 sm:pt-16"
      >
        <div className="mb-8 flex flex-col items-center gap-1 text-center">
          <p className="text-[0.65rem] font-normal tracking-label text-rose-dark uppercase">
            Nuestra colección
          </p>
          <h2 id="catalog-title" className="font-script text-4xl sm:text-5xl">
            Elegí lo tuyo
          </h2>
        </div>
        {/* searchParams is runtime data: the catalog streams in after the static shell. */}
        <Suspense fallback={<CatalogSkeleton />}>
          <Catalog searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}
