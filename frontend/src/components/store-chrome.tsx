import type { ReactNode } from "react";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** Public store frame: header, footer and the cart drawer around the page content. */
export function StoreChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 bg-blush pb-20">{children}</main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}
