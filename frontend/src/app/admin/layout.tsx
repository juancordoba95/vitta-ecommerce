import type { Metadata } from "next";
import { AdminThemeSync } from "@/components/admin/admin-theme";
import { ADMIN_THEME_SCRIPT } from "@/lib/admin/theme";

// Applies to the whole /admin tree, login included: never indexed.
export const metadata: Metadata = {
  title: { template: "%s · Admin Vitta", default: "Admin Vitta" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      {/* Light/dark theme before first paint (full loads); AdminThemeSync covers client navigations. */}
      <script dangerouslySetInnerHTML={{ __html: ADMIN_THEME_SCRIPT }} />
      <AdminThemeSync />
      {children}
    </>
  );
}
