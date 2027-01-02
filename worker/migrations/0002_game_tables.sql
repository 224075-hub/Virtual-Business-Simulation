-- PROPOSED by Member 3. Member 2 owns the real migrations: copy or adapt this.
-- The engine's tests and demo run on this file. user_id should match the type
-- of Member 1's users.id (add the foreign key once that table exists).

CREATE TABLE game_state (
  user_id TEXT PRIMARY KEY,
  day INTEGER NOT NULL,
  cash REAL NOT NULL CHECK (cash >= 0),
  phase TEXT NOT NULL CHECK (phase IN ('restock', 'selling')),
  prices_day INTEGER NOT NULL,      -- last day the supplier prices were moved
  next_event_day INTEGER NOT NULL,  -- used by getMarketEvent (Member 4)
  shift_json TEXT,                  -- today's customers and locked prices
  shift_started_at INTEGER          -- milliseconds
);

CREATE TABLE menu_items (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  code TEXT NOT NULL,               -- a key of ITEMS or TOPPINGS in config.js
  kind TEXT NOT NULL CHECK (kind IN ('item', 'topping')),
  name TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  active INTEGER NOT NULL DEFAULT 1, -- 0 = discontinued
  UNIQUE (user_id, kind, code)
);

CREATE TABLE ingredient_stock (
  user_id TEXT NOT NULL,
  ingredient TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 0), -- portions, not packs
  avg_cost REAL NOT NULL,           -- average RM paid per portion
  supplier_price REAL NOT NULL,     -- today's RM per pack
  PRIMARY KEY (user_id, ingredient)
);

CREATE TABLE purchases (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  ingredient TEXT NOT NULL,
  packs INTEGER NOT NULL,
  total REAL NOT NULL
);

CREATE TABLE day_log (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  revenue REAL NOT NULL,
  ingredient_cost REAL NOT NULL,
  profit REAL NOT NULL,
  customers_served INTEGER NOT NULL,
  customers_lost INTEGER NOT NULL,
  leftover_json TEXT NOT NULL,
  cash_after REAL NOT NULL,
  UNIQUE (user_id, day)             -- a day can only be closed once
);

CREATE TABLE market_events (        -- columns from market-event-contract.md
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  headline TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('none','ayam','sosej','cheese_powder','chilli_powder','ori_powder','oil')),
  price_change_pct INTEGER NOT NULL CHECK (price_change_pct BETWEEN -30 AND 30),
  source TEXT NOT NULL CHECK (source IN ('ai','fallback')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, day)
);
