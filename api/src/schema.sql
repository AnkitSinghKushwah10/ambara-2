-- Ambara schema. Safe to run on every start.

CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  kind        TEXT NOT NULL DEFAULT 'single' CHECK (kind IN ('single', 'pair')),
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,            -- Sarees, Lehengas, Kurta sets, Men, Kids, Couples
  town        TEXT NOT NULL,
  fabric      TEXT,
  price       INTEGER NOT NULL CHECK (price >= 0),   -- in rupees
  weeks       INTEGER,                  -- weeks on the loom
  tag         TEXT,
  bridal      BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT,
  image       TEXT NOT NULL,            -- path served by the web app, e.g. img/ai/gulnaar.jpg
  image_alt   TEXT,
  sizes       TEXT[] NOT NULL DEFAULT '{}',
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,   -- extra fields, e.g. for/her/him on couple pairs
  stock       INTEGER NOT NULL DEFAULT 10,
  sort        INTEGER NOT NULL DEFAULT 0,
  active      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size       TEXT NOT NULL,
  qty        INTEGER NOT NULL CHECK (qty > 0),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id, size)
);

CREATE TABLE IF NOT EXISTS orders (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'placed',
  total        INTEGER NOT NULL,
  ship_name    TEXT NOT NULL,
  ship_phone   TEXT NOT NULL,
  ship_address TEXT NOT NULL,
  ship_city    TEXT NOT NULL,
  ship_pin     TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  name       TEXT NOT NULL,
  image      TEXT NOT NULL,
  size       TEXT NOT NULL,
  qty        INTEGER NOT NULL,
  price      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  email      TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_user_idx ON orders(user_id, created_at DESC);

-- ---------- v2: admin, accounts, tracking, CMS, payments, currencies ----------

ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'customer';
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS categories (
  name   TEXT PRIMARY KEY,
  slug   TEXT NOT NULL UNIQUE,
  sort   INTEGER NOT NULL DEFAULT 0,
  in_nav BOOLEAN NOT NULL DEFAULT TRUE,   -- shown as a filter chip in the shop
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS addresses (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label      TEXT,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  line1      TEXT NOT NULL,
  line2      TEXT,
  city       TEXT NOT NULL,
  state      TEXT,
  pin        TEXT NOT NULL,
  country    TEXT NOT NULL DEFAULT 'India',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Orders keep a full copy of both addresses so later edits never change history.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping JSONB;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS billing JSONB;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cod';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_ref TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gateway_order_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fx_rate NUMERIC(14,6) NOT NULL DEFAULT 1;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE orders ALTER COLUMN ship_name DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN ship_phone DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN ship_address DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN ship_city DROP NOT NULL;
ALTER TABLE orders ALTER COLUMN ship_pin DROP NOT NULL;

-- Tracking timeline: one row per status change.
CREATE TABLE IF NOT EXISTS order_events (
  id         SERIAL PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  note       TEXT,
  by_admin   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_idx ON order_events(order_id, created_at);

-- Key/value settings edited in the admin: content, payments, currencies.
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- CMS pages: shipping, returns, size guide, privacy...
CREATE TABLE IF NOT EXISTS pages (
  slug       TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  published  BOOLEAN NOT NULL DEFAULT TRUE,
  sort       INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- v3: password reset ----------
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- v4: appointments (store visits and video consults) ----------
CREATE TABLE IF NOT EXISTS appointments (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('store', 'video')),
  store      TEXT,
  starts_at  TIMESTAMPTZ NOT NULL,
  minutes    INTEGER NOT NULL DEFAULT 45,
  guests     INTEGER NOT NULL DEFAULT 1,
  topic      TEXT,
  note       TEXT,
  products   JSONB NOT NULL DEFAULT '[]',
  room       TEXT,
  status     TEXT NOT NULL DEFAULT 'booked',
  staff_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS appointments_user_idx ON appointments(user_id, starts_at);
CREATE INDEX IF NOT EXISTS appointments_slot_idx ON appointments(kind, store, starts_at) WHERE status <> 'cancelled';

-- ---------- v5: customer notifications (email, SMS, app push) ----------
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id   INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  event      TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  link       TEXT,
  channels   JSONB NOT NULL DEFAULT '{}',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);

-- Phones that registered for push (Firebase Cloud Messaging tokens).
CREATE TABLE IF NOT EXISTS device_tokens (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform   TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- v6: AI photo try-on runs, for the daily limits set in the admin. The photos are never stored.
CREATE TABLE IF NOT EXISTS tryon_runs (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  product_id TEXT,
  provider   TEXT,
  ok         BOOLEAN NOT NULL DEFAULT false,
  error      TEXT,
  ms         INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tryon_runs_day ON tryon_runs (created_at);
