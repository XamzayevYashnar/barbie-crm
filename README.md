# Barbie Shop

Online store for women's and girls' clothing with a customer website and an admin panel.

- **Interface language:** Uzbek (Latin), structured via i18n files (`frontend/src/i18n/`) so Russian and English can be added later.
- **Currency:** UZS (integer amounts, displayed as `250 000 so'm`).
- **Time zone:** `Asia/Tashkent` (timestamps stored in UTC).
- **Phone format:** `+998XXXXXXXXX`.
- **Order number format:** `BS-000123`.

## Architecture

Monorepo managed with **pnpm workspaces**:

- `/shared` — shared Zod schemas, TypeScript types, constants, and formatting helpers (`@bella/shared`)
- `/backend` — Express 5, TypeScript (strict), Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Zod, Pino, Helmet, CORS, rate limiting, CSRF protection (`@bella/backend`)
- `/frontend` — React 19, TypeScript (strict), Vite 8, React Router 7, Tailwind CSS 4, TanStack Query 5, Axios, React Hook Form + Zod (`@bella/frontend`)

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env` and fill in your PostgreSQL connection strings (`DATABASE_URL`, `DIRECT_URL`, `TEST_DATABASE_URL`), `JWT_ACCESS_SECRET`, `CLOUDINARY_*` (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), and initial `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Build shared package and generate Prisma client:
   ```bash
   pnpm --filter @bella/shared build
   pnpm db:generate
   ```
4. Apply database migrations and seed development data:
   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```
5. Run development servers (API on `:4000`, frontend on `:5173` with `/api` proxy):
   ```bash
   pnpm dev
   ```

## Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run backend and frontend in dev mode |
| `pnpm build` | Build shared, backend, and frontend |
| `pnpm typecheck` | Run TypeScript type checks across all packages |
| `pnpm lint` | Run ESLint across the repository |
| `pnpm format:check` | Check Prettier formatting |
| `pnpm test` | Run Vitest unit & integration tests |
| `pnpm db:generate` | Generate Prisma Client |
| `pnpm db:migrate` | Run Prisma migrations in dev |
| `pnpm db:migrate:deploy` | Apply migrations in production |
| `pnpm db:seed` | Seed admin account (and demo catalog in non-production) |

## Progress

- [x] **Phase 1: Foundation** — Monorepo setup, full 21-table Prisma schema with PostgreSQL CHECK constraints and `order_number_seq`, dev seed script, shared Zod schemas & formatters, secure auth API (register, login, refresh rotation with reuse detection, CSRF protection, logout, forgot/reset password, `/me` & addresses, role-gated `/admin/dashboard`), design tokens, Uzbek i18n, reusable UI components (`Button`, `Input`, `Select`, `Badge`, `Modal`, `Drawer`, `Toast`, `ProductCard`, `Skeleton`, `Pagination`, `DataTable`), auth/profile/admin-guard pages. Verified via unit/integration tests and real Chrome at `360px` and `1440px`.
- [x] **Phase 2: Admin catalog** — Responsive admin layout (`/admin`, `/admin/categories`, `/admin/products`), category CRUD with product-count delete protection, product CRUD with archive/duplicate, drag-to-reorder & main/color-linked product images via Cloudinary signed uploads, color × size variant matrix builder with SKU & stock tracking, optional size guide (cm), and centralized `STORE_NAME` config. Verified via integration/unit tests, real Cloudinary image upload, and real Chrome at `360px` and `1440px`.
- [x] **Phase 3: Storefront** — Public catalog APIs (`GET /categories`, `GET /products`, `GET /products/home`, `GET /products/:slug`, `GET /products/:id/reviews`, `GET /settings`, `POST /newsletter`), effective-price filtering/sorting (`COALESCE(discount_price, price)`), same-variant size/color/stock matching, Home page (admin-editable hero banner, categories, New Arrivals, Best Sellers, Trending, Discounts, newsletter form, expanded footer), Shop page (search, URL-synced filters, mobile drawer, sorting, pagination), Product page (color-linked gallery, color/size pickers with unavailable options disabled, size guide modal in cm, approved reviews, related products), Cloudinary responsive image helper, and store name updated to `Barbie Shop` (including `store_settings` default migration and DB row update). Verified via typecheck, lint, tests (33/33), build, and real Chrome at `360px` and `1440px`.
- [x] **Phase 4: Shopping** — Cart API & retry-safe guest cart merge (`max(existing, requested)` capped at stock, clears `localStorage` only after server success), wishlist toggle & `/wishlist` page, coupon validation, backend-priced `/orders/quote` & `/orders` with per-user idempotency key + `expectedTotal` drift guard (`409 TOTAL_CHANGED` never creates an order), atomic conditional stock decrement & cancel-once restoration, bank transfer private authenticated Cloudinary receipt upload & owner/admin-only signed viewer, delivered-only customer review submission, `/cart`, `/checkout`, `/orders/:id`, and updated `/profile` (orders & wishlist preview). Verified via typecheck, lint, tests (45/45), build, and real Chrome at `360px` and `1440px` (guest cart → merge → checkout → stock decrement → cancel & restore → wishlist).
- [ ] **Phase 5: Management**
- [ ] **Phase 6: Release**
