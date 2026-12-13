# Vitta Ecommerce

Online store for **Vitta**, a lingerie and accessories brand that sells through Instagram and WhatsApp. Customers browse the catalog, build a cart with sizes and quantities, and send the order to the store as a pre-filled WhatsApp message. The owner manages products, photos, prices and stock from an admin panel.

Built end to end as a freelance project for a real client: Spring Boot REST API, Next.js storefront and admin panel, CI on GitHub Actions, deployed on Render, Netlify, TiDB Cloud and Cloudinary.

<!-- TODO(juan): add the CI badge once the repo is public:
[![CI](https://github.com/juancordoba95/vitta-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/juancordoba95/vitta-ecommerce/actions/workflows/ci.yml) -->

**Live store:** https://vittabymarie.netlify.app

**Demo admin:** <!-- TODO(juan): demo admin URL and credentials, or "available on request". Never the real store's admin account. -->

<!-- TODO(juan): screenshots (store home, product detail, cart drawer, WhatsApp message, admin product editor):
![Store home](docs/screenshots/home.png)
![Product detail](docs/screenshots/product.png)
![Admin panel](docs/screenshots/admin.png) -->

## Features

**Store**
- Catalog with category filter, product detail with photo gallery, sizes sorted logically (XS to XXL, then numeric) and per-size stock states.
- Cart in a drawer, kept in the browser and re-validated against the API (current price, stock, unpublished products) before checkout.
- Checkout via WhatsApp: a short order code (`VT-4F7K`) and a plain-text message with items, sizes, totals and delivery details. No online payment in v1, by design.
- A "waking up" screen with retry while the free-tier backend starts.

**Admin panel**
- JWT login with rate limiting (per account and per IP). The token lives in an `httpOnly` cookie handled by the Next.js server and is never exposed to browser JavaScript.
- Products (create, edit, publish and unpublish as a logical delete), categories, sizes and stock.
- Photo gallery: upload (JPEG, PNG or WebP checked by file content, 5 MB each, 8 per product), reorder and delete; the first photo is the cover. Stored in Cloudinary.

## Tech stack

| Layer | Stack |
| --- | --- |
| Backend | Java 21, Spring Boot 4.1, Spring Security (OAuth2 resource server, HS256 JWT), Spring Data JPA, Bean Validation, Flyway, MySQL 8 |
| Frontend | Next.js 16 (App Router, Server Components, Route Handlers), React 19, TypeScript, Tailwind CSS 4 |
| Tests | JUnit 5, Mockito, AssertJ, `@WebMvcTest` slices, Testcontainers (real MySQL 8.4) |
| CI | GitHub Actions: path-filtered backend and frontend jobs plus one aggregate required check |
| Hosting | Render (Docker), Netlify, TiDB Cloud Starter (MySQL-compatible), Cloudinary |

## Architecture

```mermaid
flowchart LR
    C[Customer browser] --> N[Next.js on Netlify<br/>pages + route handlers]
    A[Admin browser] --> N
    N -- REST + Bearer JWT<br/>server-side only --> B[Spring Boot API<br/>Render, Docker]
    B --> D[(TiDB Cloud<br/>MySQL-compatible)]
    B --> I[Cloudinary<br/>product photos]
    C -. order message .-> W[WhatsApp<br/>store number]
```

- The browser never calls the backend directly: Next.js server components and route handlers do, so `BACKEND_URL` and the admin JWT stay on the server.
- The API is stateless and **deny by default**: public `GET` catalog, cart validation and login; everything under `/api/admin/**` requires `ROLE_ADMIN`.
- Every error is an RFC 9457 Problem Detail, including the 401 and 403 raised by the security filter chain.
- Flyway owns the schema (`ddl-auto: validate`). The `prod` profile reads every setting from the environment, never runs the dev seed and refuses to start together with `dev`.

Backend packages, by feature: `catalog` (public read API), `cart` (validation), `admin.catalog` (admin CRUD and images), `auth` (login, JWT, rate limit), `storage` (Cloudinary or local disk), `common` (errors, security, config).

More detail: [`docs/spec.md`](docs/spec.md) (scope, domain model, API, UI) and [`docs/deploy.md`](docs/deploy.md) (production runbook).

## Run it locally

Requirements: Java 21, Node 22 and Docker (for MySQL and the integration tests).

**1. Database**

```bash
docker run -d --name vitta-mysql -p 3306:3306 \
  -e MYSQL_DATABASE=vitta_db -e MYSQL_USER=vitta_app -e MYSQL_PASSWORD=change-me \
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes mysql:8.4
```

**2. Backend** (http://localhost:8080)

```bash
cd backend
cp .env.example .env        # set DB_PASSWORD=change-me and keep SPRING_PROFILES_ACTIVE=dev
./mvnw spring-boot:run
```

The `dev` profile loads a sample catalog and creates a local admin (`admin@vitta.local` / `dev-admin-password`, dev only). Health check: `GET /actuator/health`.

**3. Frontend** (http://localhost:3000)

```bash
cd frontend
cp .env.example .env.local  # BACKEND_URL=http://localhost:8080 and a test NEXT_PUBLIC_WHATSAPP_NUMBER
npm install
npm run dev
```

The admin panel is at http://localhost:3000/admin.

## Demo data

- **Local dev:** the `dev` profile seeds 3 categories and 8 products automatically (`backend/src/main/resources/db/dev-data`).
- **Any environment, through the API:** [`scripts/seed-demo`](scripts/seed-demo) loads a fuller demo catalog (4 categories, 12 products with sizes, stock and optional photos) using the admin API. It is idempotent, and it refuses non-local targets unless told otherwise, so demo products never reach the real store by accident.

```bash
ADMIN_EMAIL=admin@vitta.local ADMIN_PASSWORD=dev-admin-password node scripts/seed-demo/seed-demo.mjs
```

## Tests

```bash
cd backend
./mvnw verify    # everything; needs Docker (Testcontainers starts MySQL 8.4)

# Without Docker: unit tests and @WebMvcTest slices only
./mvnw -B verify "-Dtest=!*IntegrationTest,!BackendApplicationTests,!*RepositoryTest,!*MigrationTest" -Dsurefire.failIfNoSpecifiedTests=false
```

<!-- TODO(juan): refresh this count after merging (231 on chore/vitrina). -->
The backend suite runs 231 tests: services with Mockito (login and JWT, catalog, admin CRUD, photo gallery, cart validation, rate limiter), controllers and security rules with `@WebMvcTest`, repositories and migrations against a real MySQL, and full API flows (catalog, cart, admin, auth) with Testcontainers. The frontend job in CI runs ESLint, `tsc --noEmit` and a production build.

## Deploy

| Part | Where | Notes |
| --- | --- | --- |
| Frontend | Netlify | `netlify.toml` at the repo root, `@netlify/plugin-nextjs` |
| Backend | Render (Docker, free tier) | `backend/Dockerfile`: multi-stage, non-root JRE; `prod` profile |
| Database | TiDB Cloud Starter | MySQL-compatible, over TLS |
| Images | Cloudinary | folder `vitta/products` |

A scheduled ping to `/actuator/health` keeps the free Render instance awake. Variables, runbook and troubleshooting: [`docs/deploy.md`](docs/deploy.md).

## Workflow

One branch per mission (`feat/`, `fix/`, `chore/`, `docs/`, `ci/`), Conventional Commits, and PRs into a protected `main` that must pass the `ci` check. Working agreements: [`CLAUDE.md`](CLAUDE.md) and [`docs/workflow.md`](docs/workflow.md).

## Roadmap

- Online payments (Mercado Pago) and shipping costs, left out of v1 on purpose.
- Frontend tests: Vitest for the cart and checkout logic, and a Playwright end-to-end test of the buying flow.
- Security headers on Netlify, Dependabot and CodeQL.
- Automatic deploy on merge to `main`.

## Author

Juan Diego Córdoba, backend developer (Java, Spring Boot).
<!-- TODO(juan): LinkedIn and portfolio links. -->
