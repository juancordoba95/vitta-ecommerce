import { InstagramIcon } from "@/components/icons";

const INSTAGRAM_URL = "https://www.instagram.com/vitta.bymarie/";

export function SiteFooter() {
  return (
    <footer className="border-t border-rose/15 bg-cream">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-12 text-center">
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-rose/25 bg-white px-5 py-2.5 text-xs tracking-label uppercase transition-colors hover:border-rose"
        >
          <InstagramIcon />
          @vitta.bymarie
        </a>
        <p className="font-script text-2xl text-charcoal/70">
          Vitta by Marie
        </p>
      </div>
    </footer>
  );
}
