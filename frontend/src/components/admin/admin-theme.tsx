"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  ADMIN_THEME_ATTRIBUTE,
  ADMIN_THEME_STORAGE_KEY,
  type AdminTheme,
} from "@/lib/admin/theme";

/**
 * Light/dark theme for the admin panel only. The choice lives in localStorage; with no
 * choice yet it follows the OS. The theme is applied as `data-admin-theme` on <html>
 * (tokens in globals.css) and removed when leaving /admin, so the store never sees it.
 */

type Theme = AdminTheme;

const STORAGE_KEY = ADMIN_THEME_STORAGE_KEY;
const ATTRIBUTE = ADMIN_THEME_ATTRIBUTE;
const CHANGE_EVENT = "vitta-admin-theme-change";

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage blocked (private mode, policies): fall back to the OS
  }
}

function resolveTheme(): Theme {
  return storedTheme() ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function apply(theme: Theme) {
  document.documentElement.setAttribute(ATTRIBUTE, theme);
}

function subscribe(onChange: () => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

function useAdminTheme(): Theme | null {
  // null on the server and during hydration: the toggle renders a neutral placeholder.
  return useSyncExternalStore(subscribe, resolveTheme, () => null);
}

/**
 * Mounted once by the admin root layout: keeps <html> in sync on client navigations
 * (where the inline script doesn't run) and clears the attribute when leaving /admin.
 */
export function AdminThemeSync() {
  const theme = useAdminTheme();

  useEffect(() => {
    if (theme) apply(theme);
  }, [theme]);

  useEffect(() => () => document.documentElement.removeAttribute(ATTRIBUTE), []);

  return null;
}

/** Sun/moon button that switches the panel between light and dark. */
export function AdminThemeToggle({ className = "" }: { className?: string }) {
  const theme = useAdminTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";

  const toggle = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // not persisted, but still applied for this visit
    }
    apply(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [next]);

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={theme === null}
      aria-label={theme === "dark" ? "Usar modo claro" : "Usar modo oscuro"}
      title={theme === "dark" ? "Modo claro" : "Modo oscuro"}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-charcoal/30 transition-colors hover:border-charcoal disabled:opacity-0 ${className}`}
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function MoonIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
