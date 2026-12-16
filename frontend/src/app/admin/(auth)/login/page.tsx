import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";
import { AdminThemeToggle } from "@/components/admin/admin-theme";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = {
  title: "Ingresar",
};

export default function AdminLoginPage() {
  return (
    <main className="relative flex flex-1 items-center justify-center bg-blush px-4 py-12">
      <AdminThemeToggle className="absolute top-4 right-4" />
      <div className="flex w-full max-w-sm flex-col gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Wordmark />
          <h1 className="text-xs font-normal tracking-title uppercase">Panel de administración</h1>
        </div>
        <div className="rounded-2xl border border-rose/15 bg-white p-6 sm:p-8">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
