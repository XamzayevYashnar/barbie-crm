# Barbie-Shop: Technical Specification v2

Online store for women's and girls' clothing, with a customer website and an admin panel.

---

## 0. Instructions for the AI agent

1. Read this whole file before writing any code.
2. Build **one phase at a time** (section 13). Write a short plan first, then implement.
3. A phase is done only when its acceptance criteria pass, type-check, lint, tests and build succeed, and the screens work in a real browser at 360px and 1440px widths. Then stop and wait for approval.
4. Use current stable versions and follow their official docs. Pin versions with a lockfile.
5. No fake data in components, no dead buttons, no `TODO` in finished features. Demo data lives only in the seed script.
6. Never commit secrets. Keep `.env.example` up to date.
7. If something is unclear or conflicts with this file, ask instead of guessing.
8. After each phase, update `README.md` (setup, commands, progress).

## 1. Scope

**Goal:** customers find clothes, pick size and color, and order in a few steps. The owner manages the whole store without a developer.

**Defaults**
- Interface language: Uzbek (Latin). All UI text goes through i18n files so Russian and English can be added later.
- Currency: UZS, stored as integers. Display as `250 000 so'm`.
- Time zone: `Asia/Tashkent`. Store timestamps in UTC.
- Phone format: `+998XXXXXXXXX`.
- One store, one warehouse.

**Not in version 1:** online card payment (Payme, Click, Uzum), SMS or social login, multiple vendors, mobile app. Keep payment code separate so a provider can be added later.

## 2. Tech stack

| Layer | Choice |
|---|---|
| Frontend | React, TypeScript (strict), Vite, React Router, Tailwind CSS, TanStack Query, Axios, React Hook Form, Zod |
| Backend | Node.js (LTS), Express, TypeScript (strict), REST, Zod |
| Database | PostgreSQL on Neon, Prisma with migrations |
| Images | Cloudinary (signed uploads) |
| Email | HTTP email API such as Resend |
| Security | bcrypt, JWT, Helmet, CORS, rate limiting |
| Testing | Vitest, Supertest, Playwright |

Repository: `/frontend`, `/backend`, `/shared` (shared Zod schemas and types).

## 3. Roles and permissions

| Action | Guest | Customer | Admin |
|---|---|---|---|
| Browse, search, filter | Yes | Yes | Yes |
| Use cart | Yes (saved in browser) | Yes | Yes |
| Wishlist, checkout, order history | No | Yes | Yes |
| Write a review | No | Only for delivered items | No |
| Admin panel | No | No | Yes |

A guest cart merges into the account cart at login. The first admin is created by the seed script from environment variables. Registration can never create an admin.

## 4. Business rules (most important section)

### Prices and totals
- The backend calculates every price. The client sends only variant IDs, quantities and a coupon code.
- `total = subtotal - coupon discount + delivery fee`
- A discount price must be lower than the regular price.
- Order items save a **snapshot** of name, size, color, image and unit price, so later product edits do not change old orders.

### Stock
- Stock and SKU belong to a **variant** (product + size + color). Product stock is the sum of its variants.
- Creating an order reduces stock inside one database transaction, using a conditional update (`stock >= quantity`). Two buyers must never get the same last item.
- Cancelling an order returns its stock exactly once.
- Adding to cart does not reserve stock. Cart and checkout show a clear message if stock or price changed.
- Low stock means 3 or fewer (changeable in settings).

### Orders
- Status flow: `Pending → Confirmed → Processing → Shipped → Delivered`.
- `Cancelled` is possible from any status before `Delivered`. Customers may cancel only while `Pending`.
- Every status change is logged with time and author.
- Payment status is separate: `Unpaid`, `Awaiting confirmation`, `Paid`, `Refunded`.
- Cash on delivery becomes `Paid` when the admin confirms the money was received.
- Bank transfer: show card or account details, let the customer upload a receipt (private image), and let the admin approve or reject it.
- Checkout uses an idempotency key, so a double click creates only one order.

### Coupons
- Percentage discount, start and expiry date, minimum order amount, total usage limit, per-customer limit, active flag.
- One coupon per order, validated again when the order is created. A cancelled order gives the use back.

### Deletion
- Products, variants and categories that appear in orders are **archived**, never hard-deleted.
- A category with products cannot be deleted until they are moved.

## 5. Customer website

| Page | Requirements |
|---|---|
| Home | Hero banner (editable by admin), categories, New Arrivals, Best Sellers, Trending, Discounts, newsletter form, footer |
| Shop | Search; filters for category, audience (Women, Teen girls, Girls), price, size, color, availability; sort by newest, price, popularity; pagination. Filters are stored in the URL. On mobile they open in a drawer |
| Product | Gallery that follows the selected color, price and discount, size and color pickers, unavailable options disabled, quantity, size guide in cm, wishlist, reviews, related products |
| Cart | Edit quantity, remove, size and color shown, coupon field, price summary |
| Checkout | Name, phone, region, city or district, street, note, saved address choice, delivery fee, payment method, final summary |
| Auth | Register, login, logout, forgot and reset password |
| Profile | Personal data, orders with status timeline, addresses, wishlist, change password |
| Info | About, delivery and returns, privacy, contacts, 404 |

Definitions: **Best Sellers** = most units delivered, all time. **Trending** = most units ordered in the last 14 days, excluding cancelled orders.

## 6. Admin panel (`/admin`)

- **Dashboard:** revenue (delivered and paid orders), orders, pending orders, products, customers, low stock; monthly revenue and order charts with a date filter; recent orders, best sellers, new customers.
- **Products:** create, edit, archive, duplicate. Fields: name, unique slug, description, price, discount price, category, audience, status (Draft, Published, Archived). Multiple images with drag-to-reorder, main image and color link. Variant grid with SKU and stock.
- **Categories:** name, slug, image, order, active flag.
- **Orders:** search, filter, details, receipt review, status change, printable order slip.
- **Customers:** list, details, order history, block or unblock. A blocked user is signed out and cannot log in or order.
- **Inventory:** variant stock editing, low and out-of-stock lists, stock change history.
- **Coupons:** as in section 4.
- **Reviews:** approve, reject, delete. Only approved reviews are public.
- **Settings:** store name, logo, contacts, social links, delivery fee, free-delivery threshold, bank transfer details, home banner.

Every table has pagination, search, loading and empty states. Destructive actions ask for confirmation.

## 7. Database

Tables: `users`, `refresh_tokens`, `password_reset_tokens`, `addresses`, `categories`, `products`, `product_images`, `product_variants`, `carts`, `cart_items`, `wishlists`, `wishlist_items`, `orders`, `order_items`, `order_status_history`, `coupons`, `coupon_usages`, `reviews`, `stock_movements`, `newsletter_subscribers`, `store_settings`.

Rules:
- UUID primary keys, `createdAt` and `updatedAt` on main tables.
- Unique: user email, product and category slug, variant SKU, (product, size, color), (cart, variant), coupon code, (user, product) review.
- Database checks: stock and prices cannot be negative.
- Index slugs, foreign keys, order status and date, product filter fields.
- Human-readable order number, for example `BS-000123`.

## 8. API

Base path `/api/v1`.

| Group | Endpoints |
|---|---|
| Auth | `POST /auth/register, /login, /refresh, /logout, /forgot-password, /reset-password` |
| Me | `GET, PATCH /me`, `PATCH /me/password`, CRUD `/me/addresses` |
| Catalog | `GET /categories`, `GET /products`, `GET /products/:slug`, `GET, POST /products/:id/reviews`, `GET /settings` |
| Cart | `GET /cart`, `POST /cart/items`, `PATCH, DELETE /cart/items/:id`, `POST /cart/merge` |
| Wishlist | `GET /wishlist`, `POST, DELETE /wishlist/:productId` |
| Orders | `POST /orders/quote`, `POST /orders`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, `POST /orders/:id/receipt` |
| Newsletter | `POST /newsletter` |
| Admin | `/admin/dashboard, /products, /categories, /orders, /customers, /coupons, /reviews, /inventory, /settings, /uploads` |

Response format:

```json
{ "data": {}, "meta": { "page": 1, "limit": 20, "total": 84 } }
{ "error": { "code": "OUT_OF_STOCK", "message": "...", "details": [] } }
```

Backend modules live in `src/modules/<name>/` with `routes`, `controller`, `service` and `validation` files. Business logic stays in services.

## 9. Security

- bcrypt cost 12 or higher; password minimum 8 characters.
- Access token about 15 minutes, kept in memory. Refresh token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie, rotated on use, stored hashed, revocable.
- Password reset token: hashed, single use, expires in 30 minutes. The response never reveals whether an email exists.
- Role checks on the server for every admin route. Customers can access only their own data.
- Validate all input; limit upload type and size.
- Strict CORS, Helmet, CSRF protection for cookie endpoints, rate limits on auth, coupon and order endpoints.
- No passwords, tokens or full personal data in logs.

## 10. Design

**Style:** elegant, feminine, modern, minimal. The clothes are the focus. Do not use Barbie trademarks, logos or doll imagery.

| Token | Value | Use |
|---|---|---|
| Soft pink | `#F8C8DC` | Primary buttons with dark text, highlights |
| Light pink | `#FCE4EC` | Section backgrounds, badges |
| Cream | `#FFF9F5` | Page background |
| White | `#FFFFFF` | Cards |
| Dark | `#292329` | Text |
| Gray | `#8A858A` | Borders, icons and large text only |
| Gray text | `#6B666B` | Small secondary text (readable contrast) |

- Fonts: Playfair Display for headings, Inter for text.
- Spacing scale of 4/8px; card radius 16px; subtle hover animations that respect reduced-motion settings.
- Product images 3:4, lazy loaded, responsive sizes from Cloudinary.
- Mobile first. Product grid: 2 columns on phones, 3 on tablets, 4 on desktop.
- Reusable components: Button, Input, Select, Modal, Drawer, Toast, ProductCard, Skeleton, Pagination, DataTable.

## 11. Quality

- Lighthouse on mobile for home, shop and product pages: Performance 85+, Accessibility 90+, SEO 90+.
- Keyboard navigation, visible focus, labels and alt text.
- SEO: unique titles and descriptions, Open Graph tags, sitemap, product structured data. Choose a pre-rendering approach so link previews work, and explain the choice before building it.
- Error boundary, friendly messages, central API error handler, structured logs, `/health` endpoint.
- Required tests: totals and coupons, stock under simultaneous orders, double checkout, access control, and one end-to-end purchase.

## 12. Deployment

- Frontend: Vercel. Backend: Render or Railway. Database: Neon.
- Proxy `/api` through the frontend domain so the refresh cookie stays first-party. Configure Express `trust proxy` correctly for rate limiting.
- Separate development and production databases. Run migrations during deploy.
- Environment variables: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `CLOUDINARY_*`, `EMAIL_API_KEY`, `EMAIL_FROM`, `CLIENT_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

## 13. Phases and acceptance criteria

| Phase | Build | Done when |
|---|---|---|
| 1. Foundation | Setup, schema, migrations, seed, auth, design tokens, base components | A user can register, log in, stay logged in after refresh and reset a password; a customer gets 403 on admin routes |
| 2. Admin catalog | Admin layout, categories, products, variants, image upload | Admin publishes a product with 2 colors and 3 sizes |
| 3. Storefront | Home, shop, product page, search, filters | That product can be found, filtered and opened on a phone |
| 4. Shopping | Cart, wishlist, checkout, orders, profile, coupons | A full order works; stock is correct; the last item cannot be sold twice |
| 5. Management | Orders, payments, customers, inventory, reviews, settings, dashboard | Admin takes an order to Delivered and dashboard numbers match the database |
| 6. Release | SEO, accessibility, security review, tests, deployment | All checks in sections 9 and 11 pass on the live site |

Seed data: 1 admin, 8 categories, 30 products with variants, 2 coupons, sample orders (development only).