/** Admin panel light/dark theme: shared constants (server and client). */

export type AdminTheme = "light" | "dark";

export const ADMIN_THEME_STORAGE_KEY = "vitta-admin-theme";
/** Set on <html> only inside /admin; its tokens live in globals.css. */
export const ADMIN_THEME_ATTRIBUTE = "data-admin-theme";

/**
 * Inline script for the first paint of a full page load: sets the attribute before the
 * panel renders, so a dark-mode admin never flashes the light theme. With no stored
 * choice it follows the OS.
 */
export const ADMIN_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${ADMIN_THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("${ADMIN_THEME_ATTRIBUTE}",t)}catch(e){}})();`;
