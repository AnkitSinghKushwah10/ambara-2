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
