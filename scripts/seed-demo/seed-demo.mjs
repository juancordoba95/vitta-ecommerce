#!/usr/bin/env node
/**
 * Loads a demo catalog into a running Vitta backend through the admin API, so the store and
 * the admin panel look complete for a demo, screenshots or a recruiter walkthrough.
 *
 * - Talks only to the public admin API (login, categories, products, variants, images): no
 *   database access, so it works against any environment the API reaches.
 * - Idempotent: categories and products that already exist (matched by slug) are left as they
 *   are, so it can be run again safely. It never updates or deletes anything.
 * - Credentials only from environment variables; nothing secret lives in this repo.
 * - Refuses to run against anything but localhost unless SEED_ALLOW_REMOTE=yes, so demo
 *   products never land in the real store by accident.
 *
 * Usage (Node 22, no dependencies):
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seed-demo/seed-demo.mjs
 *
 * Environment:
 *   API_URL           Backend base URL (default http://localhost:8080).
 *   ADMIN_EMAIL       Admin account to log in with (required).
 *   ADMIN_PASSWORD    Its password (required).
 *   SEED_IMAGES_DIR   Optional folder with one subfolder per product slug holding its photos
 *                     (JPEG/PNG/WebP, max 5 MB each, uploaded in filename order, max 8).
 *   SEED_CATALOG      Optional path to another catalog JSON (default: catalog.json next to this file).
 *   SEED_ALLOW_REMOTE Set to "yes" to allow an API_URL that is not localhost.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { openAsBlob } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const API_URL = (process.env.API_URL || "http://localhost:8080").replace(/\/+$/, "");
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const MAX_IMAGES = 8;

function fail(message) {
  console.error(`seed-demo: ${message}`);
  process.exit(1);
}

function assertSafeTarget() {
  let host;
  try {
    host = new URL(API_URL).hostname;
  } catch {
    fail(`API_URL is not a valid URL: ${API_URL}`);
  }
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (!local && process.env.SEED_ALLOW_REMOTE !== "yes") {
    fail(
      `refusing to seed ${host}: it is not localhost. Demo products would show up in that store.\n` +
        "  If this is a demo environment, run again with SEED_ALLOW_REMOTE=yes.",
    );
  }
}

async function api(path, { method = "GET", token, json, form } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body, signal: AbortSignal.timeout(90_000) });
  } catch (error) {
    fail(`cannot reach ${API_URL}${path} (${error.cause?.code ?? error.message}). Is the backend running?`);
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!response.ok) {
    const detail = data?.detail ?? text ?? "";
    const error = new Error(`${method} ${path} -> ${response.status} ${detail}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function login() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) fail("set ADMIN_EMAIL and ADMIN_PASSWORD (the backend's admin account).");
  try {
    const { token } = await api("/api/auth/login", { method: "POST", json: { email, password } });
    return token;
  } catch (error) {
    if (error.status === 401) fail("login rejected: check ADMIN_EMAIL and ADMIN_PASSWORD.");
    if (error.status === 429) fail("too many failed logins: wait a minute and try again.");
    throw error;
  }
}

async function ensureCategories(token, categories) {
  const existing = await api("/api/admin/categories", { token });
  const bySlug = new Map(existing.map((category) => [category.slug, category]));
  let created = 0;
  for (const category of categories) {
    if (bySlug.has(category.slug)) continue;
    const saved = await api("/api/admin/categories", { method: "POST", token, json: category });
    bySlug.set(saved.slug, saved);
    created++;
  }
  return { bySlug, created };
}

async function productExists(token, product) {
  const page = await api(`/api/admin/products?q=${encodeURIComponent(product.name)}&size=100`, { token });
  return page.content.some((candidate) => candidate.slug === product.slug);
}

async function imageFiles(slug) {
  const root = process.env.SEED_IMAGES_DIR;
  if (!root) return [];
  const folder = resolve(root, slug);
  try {
    if (!(await stat(folder)).isDirectory()) return [];
  } catch {
    return [];
  }
  const names = (await readdir(folder))
    .filter((name) => IMAGE_EXTENSIONS.has(extname(name).toLowerCase()))
    .sort();
  return names.slice(0, MAX_IMAGES).map((name) => join(folder, name));
}

async function uploadImages(token, productId, files) {
  // One file per request keeps each request well under the backend's multipart limits.
  for (const file of files) {
    const form = new FormData();
    form.append("files", await openAsBlob(file), basename(file));
    await api(`/api/admin/products/${productId}/images`, { method: "POST", token, form });
  }
}

async function createProduct(token, product, categoryId) {
  const created = await api("/api/admin/products", {
    method: "POST",
    token,
    json: {
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: product.price,
      categoryId,
    },
  });
  for (const [size, stock] of Object.entries(product.variants)) {
    await api(`/api/admin/products/${created.id}/variants`, { method: "POST", token, json: { size, stock } });
  }
  const images = await imageFiles(product.slug);
  await uploadImages(token, created.id, images);
  // Products are created inactive; publish unless the catalog says otherwise.
  if (product.active !== false) {
    await api(`/api/admin/products/${created.id}/active`, { method: "PATCH", token, json: { active: true } });
  }
  return images.length;
}

async function main() {
  assertSafeTarget();
  const catalogPath = process.env.SEED_CATALOG ? resolve(process.env.SEED_CATALOG) : join(here, "catalog.json");
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));

  console.log(`Seeding ${API_URL} from ${catalogPath}`);
  const token = await login();
  const { bySlug, created: categoriesCreated } = await ensureCategories(token, catalog.categories);

  let created = 0;
  let skipped = 0;
  let images = 0;
  for (const product of catalog.products) {
    const category = bySlug.get(product.category);
    if (!category) fail(`product ${product.slug} uses unknown category ${product.category}`);
    if (await productExists(token, product)) {
      console.log(`  = ${product.slug} (already there)`);
      skipped++;
      continue;
    }
    const uploaded = await createProduct(token, product, category.id);
    images += uploaded;
    console.log(`  + ${product.slug}${uploaded ? ` (${uploaded} photos)` : " (no photos)"}`);
    created++;
  }

  console.log(
    `Done: ${categoriesCreated} categories and ${created} products created, ${skipped} products already present, ${images} photos uploaded.`,
  );
  if (!process.env.SEED_IMAGES_DIR) {
    console.log("Tip: set SEED_IMAGES_DIR to upload photos; without them the store shows its placeholder.");
  }
}

main().catch((error) => fail(error.message));
