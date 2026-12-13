# Demo catalog seed

Loads a demo catalog (4 categories, 12 products with sizes and stock, optional photos) into a running backend **through the admin API**, so the store and the admin panel look complete for a demo, screenshots or a walkthrough.

- **Idempotent:** categories and products that already exist (same slug) are left untouched. It never updates or deletes anything, so it is safe to run again.
- **No secrets in the repo:** the admin credentials come from environment variables.
- **Safe by default:** it refuses any `API_URL` that is not localhost unless `SEED_ALLOW_REMOTE=yes`. Do not point it at the real store: demo products would show up for customers.
- **No dependencies:** plain Node 22 (`fetch`, `FormData`).

## Usage

From the repo root, with the backend running:

```bash
ADMIN_EMAIL=admin@vitta.local ADMIN_PASSWORD=dev-admin-password \
  node scripts/seed-demo/seed-demo.mjs
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `API_URL` | `http://localhost:8080` | Backend base URL |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | (required) | Admin account to log in with |
| `SEED_IMAGES_DIR` | (none) | Folder with one subfolder per product slug (e.g. `demo-body-encaje-negro/`) holding JPEG, PNG or WebP photos up to 5 MB; uploaded in filename order, 8 at most. The first one becomes the cover. |
| `SEED_CATALOG` | `catalog.json` here | Another catalog file with the same shape |
| `SEED_ALLOW_REMOTE` | (unset) | `yes` to allow a non-local `API_URL` (a separate demo environment) |

Products are created unpublished, get their sizes and photos, and are then published, unless the catalog entry has `"active": false`.

Demo slugs start with `demo-`, so they don't clash with the `dev` profile's sample data and are easy to find and unpublish later from the admin panel.
