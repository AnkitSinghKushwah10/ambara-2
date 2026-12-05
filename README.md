# Ambara 2.0

An ultra-premium shop for **Ambara (अम्बर)**, an Indian ethnic couture label: bridal lehengas, heirloom sarees, sherwanis, kidswear and the couples' Jodi edit.

It is a full app: the original Motion + Lenis site, a Node API, and PostgreSQL. Products, accounts, the bag and orders all live in the database.

```
web/   the site (HTML, Motion animations, photos), served by nginx
api/   Node 22 + Express API, talks to Postgres
docker-compose.yml   runs all three together
```

## Run it locally

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/). Then, from this folder:

```bash
docker compose up --build
```

- Shop: http://localhost:8080
- Admin panel: http://localhost:8080/admin/
- API health: http://localhost:4000/api/health
- Emails sent locally (password resets): http://localhost:8025 (Mailpit)
- Postgres: `localhost:5433`, user, password and database all `ambara`

The API creates the tables and seeds the 27 products on start, so there is nothing else to run. Stop with `Ctrl+C`. To wipe the database and start fresh: `docker compose down -v`.

## Sample logins (local only)

These are created on first start by `docker-compose.yml`. Change them before you deploy anywhere.

| Who | Email | Password |
| --- | --- | --- |
| Admin | `admin@ambara.local` | `Ambara@Admin2026` |
| Demo customer | `customer@ambara.local` | `Customer@2026` |

Forgot a password? Use "Forgot your password?" on the shop or admin sign-in. Locally the reset email lands in Mailpit at http://localhost:8025; in production set `SMTP_URL`, `MAIL_FROM` and `APP_URL` so it goes to real inboxes.

The admin account is only created when no admin exists yet. You can make any customer an admin from Admin → Customers.

## Admin panel

- **Dashboard:** revenue, orders, what's waiting to ship, low stock, last 14 days.
- **Orders:** search and filter, full order with both addresses, move it along (placed → confirmed → packed → shipped → out for delivery → delivered), cancel, add courier, tracking number and link, notes the customer sees, payment status. Cash on delivery is marked paid on delivery.
- **Products:** add, edit, hide, delete, photo upload, sizes, stock, badges, couple pairs.
- **Categories:** add, rename (products move with it), reorder, show or hide in the shop menu.
- **Customers:** orders, addresses, make admin, disable account.
- **Home page (CMS):** every heading and paragraph on the home page, contact details.
- **Pages (CMS):** shipping, returns, size guide, privacy, or any new page; linked in the footer.
- **Payments:** Razorpay key id and secret, on or off; cash on delivery. If Razorpay is not live, cash on delivery is used.
- **Currencies:** which currencies shoppers can pick and their rates. Prices are stored in INR and orders are charged in INR.

## Customer account

Orders with a tracking timeline and courier link, cancel before packing, saved addresses, profile and password. Checkout takes a delivery address and a billing address (or "same as delivery"), any country (India by default), and cash on delivery or Razorpay.

## What the API does

| Method | Path | What |
| --- | --- | --- |
| GET | `/api/products` | The catalogue. Filters: `?kind=single\|pair`, `?category=Sarees`, `?town=Lucknow`, `?bridal=true` |
| GET | `/api/products/:id` | One product |
| POST | `/api/auth/signup` | `{name, email, password}` → `{token, user}` |
| POST | `/api/auth/login` | `{email, password}` → `{token, user}` |
| POST | `/api/auth/forgot` | `{email}`: emails a one-time reset link (1 hour) |
| POST | `/api/auth/reset` | `{token, password}` → `{token, user}` |
| GET | `/api/site` | CMS content, categories, currencies, available payment methods, page list |
| GET | `/api/pages/:slug` | A CMS page |
| GET / PATCH | `/api/me` | The signed-in user; update name and phone |
| POST | `/api/me/password` | `{current, next}` |
| GET / POST / PATCH / DELETE | `/api/addresses` | Saved addresses |
| GET / PUT | `/api/cart` | The signed-in user's bag. PUT replaces it with `{items:[{id,size,qty}]}` |
| POST | `/api/orders` | Places an order from the bag: `{shipping, billingSameAsShipping, billing, paymentMethod: "cod"\|"razorpay", currency, saveAddress}`. Prices come from the database. |
| POST | `/api/orders/:id/verify-payment` | Confirms a Razorpay payment by its signature |
| GET | `/api/orders`, `/api/orders/:id` | The signed-in user's orders, one order with its tracking timeline |
| POST | `/api/orders/:id/cancel` | Cancel before it is packed |
| * | `/api/admin/*` | Admin only: stats, orders, products, uploads, categories, customers, settings, pages, subscribers |
| POST | `/api/subscribe` | Newsletter sign-up `{email}` |

Signed-in calls send `Authorization: Bearer <token>`. Passwords are hashed with scrypt; tokens are JWTs valid for 30 days.

Guests keep their bag in the browser. When they sign in, it merges into their saved bag.

The seed in `api/src/seed.js` only fills an empty shop. After that, manage everything from the admin panel.

## Deploying

- **Frontend:** Netlify, publishing `web/` (see `netlify.toml`). Netlify proxies `/api/*` to the API, so set the API URL there.
- **API:** any Node host (Render, Railway, Fly). Set `DATABASE_URL`, `JWT_SECRET` (a long random string), `NODE_ENV=production`, `DATABASE_SSL=true` for hosted Postgres, and `ADMIN_EMAIL` / `ADMIN_PASSWORD` (your own) for the first admin. Do not set `SEED_DEMO`.
- **Uploads:** product photos are saved in `UPLOAD_DIR`. On a host with a temporary disk (like Render free), give it a persistent disk or move uploads to object storage before relying on it.
- **Database:** any hosted Postgres (Neon, Render, Railway, Supabase).

Model images are AI-generated campaign visuals, not real people or customers. Two product photos are from Pexels (Pexels License). Prices are sample prices for a demo store.
