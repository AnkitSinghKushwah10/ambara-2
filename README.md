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
- API health: http://localhost:4000/api/health
- Postgres: `localhost:5433`, user, password and database all `ambara`

The API creates the tables and seeds the 27 products on start, so there is nothing else to run. Stop with `Ctrl+C`. To wipe the database and start fresh: `docker compose down -v`.

## What the API does

| Method | Path | What |
| --- | --- | --- |
| GET | `/api/products` | The catalogue. Filters: `?kind=single\|pair`, `?category=Sarees`, `?town=Lucknow`, `?bridal=true` |
| GET | `/api/products/:id` | One product |
| POST | `/api/auth/signup` | `{name, email, password}` → `{token, user}` |
| POST | `/api/auth/login` | `{email, password}` → `{token, user}` |
| GET | `/api/me` | The signed-in user |
| GET / PUT | `/api/cart` | The signed-in user's bag. PUT replaces it with `{items:[{id,size,qty}]}` |
| POST | `/api/orders` | Places an order from the bag: `{shipping:{name,phone,address,city,pin}}`. Prices come from the database. No payment is taken. |
| GET | `/api/orders` | The signed-in user's orders |
| POST | `/api/subscribe` | Newsletter sign-up `{email}` |

Signed-in calls send `Authorization: Bearer <token>`. Passwords are hashed with scrypt; tokens are JWTs valid for 30 days.

Guests keep their bag in the browser. When they sign in, it merges into their saved bag.

To change the catalogue, edit `api/src/seed.js` and restart; products are upserted by id.

## Deploying

- **Frontend:** Netlify, publishing `web/` (see `netlify.toml`). Netlify proxies `/api/*` to the API, so set the API URL there.
- **API:** any Node host (Render, Railway, Fly). Set `DATABASE_URL`, `JWT_SECRET` (a long random string), `NODE_ENV=production`, and `DATABASE_SSL=true` for hosted Postgres.
- **Database:** any hosted Postgres (Neon, Render, Railway, Supabase).

Model images are AI-generated campaign visuals, not real people or customers. Two product photos are from Pexels (Pexels License). Prices are sample prices for a demo store.
