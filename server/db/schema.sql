-- Esquema inicial del módulo de cartas y precios.
-- SQLite, sin ORM. Las migraciones se aplicarán por versión en server/db/index.js.

CREATE TABLE IF NOT EXISTS sets (
  id TEXT PRIMARY KEY,
  serie_id TEXT,
  serie_name TEXT,
  name TEXT NOT NULL,
  release_date TEXT,
  card_count_official INTEGER,
  card_count_total INTEGER,
  logo TEXT,
  symbol TEXT,
  legal_standard INTEGER NOT NULL DEFAULT 0,
  legal_expanded INTEGER NOT NULL DEFAULT 0,
  raw_json TEXT,
  synced_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  set_id TEXT NOT NULL REFERENCES sets(id),
  local_id TEXT NOT NULL,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  category TEXT,
  rarity TEXT,
  types TEXT NOT NULL DEFAULT '[]',
  hp INTEGER,
  stage TEXT,
  dex_id TEXT NOT NULL DEFAULT '[]',
  regulation_mark TEXT,
  illustrator TEXT,
  legal_standard INTEGER NOT NULL DEFAULT 0,
  legal_expanded INTEGER NOT NULL DEFAULT 0,
  image_base TEXT,
  image_low TEXT,
  image_high TEXT,
  image_lang TEXT,
  raw_json TEXT,
  detail_synced_at TEXT,
  last_viewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (set_id, local_id)
);

CREATE INDEX IF NOT EXISTS idx_cards_set ON cards(set_id);
CREATE INDEX IF NOT EXISTS idx_cards_name ON cards(name);
CREATE INDEX IF NOT EXISTS idx_cards_rarity ON cards(rarity);
CREATE INDEX IF NOT EXISTS idx_cards_legal ON cards(legal_standard, legal_expanded);
CREATE INDEX IF NOT EXISTS idx_cards_last_viewed ON cards(last_viewed_at);

CREATE TABLE IF NOT EXISTS printings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'es',
  variant TEXT NOT NULL,
  subtype TEXT NOT NULL DEFAULT '',
  stamp TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL,
  price_basis TEXT NOT NULL DEFAULT 'market_default',
  confidence TEXT NOT NULL DEFAULT 'media',
  raw_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (card_id, language, variant, subtype, stamp, size)
);

CREATE INDEX IF NOT EXISTS idx_printings_card ON printings(card_id);
CREATE INDEX IF NOT EXISTS idx_printings_variant ON printings(variant);

CREATE TABLE IF NOT EXISTS provider_refs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'media',
  raw_json TEXT,
  UNIQUE (provider, entity_type, entity_id, provider_id)
);

CREATE INDEX IF NOT EXISTS idx_provider_refs_entity
  ON provider_refs(provider, entity_type, entity_id);

CREATE TABLE IF NOT EXISTS price_quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  printing_id INTEGER NOT NULL REFERENCES printings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'tcgdex',
  market TEXT NOT NULL,
  currency TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'NM',
  metric TEXT NOT NULL,
  value REAL NOT NULL,
  source_updated_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  UNIQUE (printing_id, market, metric, source_updated_at)
);

CREATE INDEX IF NOT EXISTS idx_quotes_latest
  ON price_quotes(printing_id, market, metric, source_updated_at DESC);

CREATE VIEW IF NOT EXISTS latest_price_quotes AS
SELECT
  id,
  printing_id,
  provider,
  market,
  currency,
  condition,
  metric,
  value,
  source_updated_at,
  fetched_at
FROM (
  SELECT
    q.*,
    ROW_NUMBER() OVER (
      PARTITION BY printing_id, market, metric
      ORDER BY source_updated_at DESC, id DESC
    ) AS row_number
  FROM price_quotes q
)
WHERE row_number = 1;

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'tcgdex',
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  stats_json TEXT,
  error TEXT
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs(started_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
  card_id UNINDEXED,
  name,
  name_en,
  set_name,
  local_id,
  tokenize = 'unicode61 remove_diacritics 2'
);

PRAGMA user_version = 1;
