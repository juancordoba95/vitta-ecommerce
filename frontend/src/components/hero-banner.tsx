export function HeroBanner() {
  return (
    <section>
      <div className="rounded-b-[2rem] bg-[linear-gradient(135deg,var(--color-butter),var(--color-peach)_45%,var(--color-orchid))] sm:rounded-b-[3rem]">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-6 py-16 text-center sm:py-24">
          <p className="text-[0.65rem] font-normal tracking-label uppercase">
            Lencería &amp; accesorios
          </p>
          <h1 className="max-w-lg text-2xl leading-snug font-normal sm:text-4xl">
            Hecha para que te elijas todos los días
          </h1>
          <p className="font-script text-2xl sm:text-3xl">con amor, Marie</p>
          <a
            href="#catalogo"
            className="mt-2 rounded-full bg-charcoal px-7 py-3 text-[0.7rem] tracking-label text-cream uppercase transition-colors hover:bg-charcoal/85"
          >
            Ver colección
          </a>
        </div>
      </div>
    </section>
  );
}
