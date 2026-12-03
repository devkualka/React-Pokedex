import { statSync } from 'node:fs';
import { getDb, nowIso } from '../db/index.js';
import { parseJson } from './normalize.js';
import {
  defaultPrinting,
  sortPrintings,
  summarizePrices,
} from './pricing.js';

function getSetName(db, setId) {
  const row = db.query('SELECT name FROM sets WHERE id = ?').get(setId);
  return row?.name ?? '';
}

function indexCard(db, cardId) {
  const row = db
    .query(
      `SELECT c.id, c.name, c.name_en, c.local_id, s.name AS set_name
       FROM cards c
       JOIN sets s ON s.id = c.set_id
       WHERE c.id = ?`
    )
    .get(cardId);

  if (!row) return;

  db.query('DELETE FROM cards_fts WHERE card_id = ?').run(cardId);
  db.query(
    `INSERT INTO cards_fts (card_id, name, name_en, set_name, local_id)
     VALUES (?, ?, ?, ?, ?)`
  ).run(row.id, row.name, row.name_en, row.set_name, row.local_id);
}

export function upsertSet(db, set) {
  const now = nowIso();

  db.query(
    `INSERT INTO sets (
      id, serie_id, serie_name, name, release_date,
      card_count_official, card_count_total, logo, symbol,
      legal_standard, legal_expanded, raw_json, synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      serie_id = excluded.serie_id,
      serie_name = excluded.serie_name,
      name = excluded.name,
      release_date = excluded.release_date,
      card_count_official = excluded.card_count_official,
      card_count_total = excluded.card_count_total,
      logo = excluded.logo,
      symbol = excluded.symbol,
      legal_standard = excluded.legal_standard,
      legal_expanded = excluded.legal_expanded,
      raw_json = excluded.raw_json,
      synced_at = excluded.synced_at`
  ).run(
    set.id,
    set.serieId,
    set.serieName,
    set.name,
    set.releaseDate,
    set.cardCountOfficial,
    set.cardCountTotal,
    set.logo,
    set.symbol,
    set.legalStandard,
    set.legalExpanded,
    set.rawJson,
    now
  );
}

export function upsertCardSummary(db, card, setName = '') {
  const now = nowIso();

  db.query(
    `INSERT INTO cards (
      id, set_id, local_id, name, image_base, image_low, image_high,
      image_lang, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      set_id = excluded.set_id,
      local_id = excluded.local_id,
      name = excluded.name,
      image_base = COALESCE(excluded.image_base, cards.image_base),
      image_low = COALESCE(excluded.image_low, cards.image_low),
      image_high = COALESCE(excluded.image_high, cards.image_high),
      image_lang = COALESCE(excluded.image_lang, cards.image_lang),
      updated_at = excluded.updated_at`
  ).run(
    card.id,
    card.setId,
    card.localId,
    card.name,
    card.imageBase,
    card.imageLow,
    card.imageHigh,
    card.imageLang,
    now,
    card.updatedAt ?? now
  );

  if (setName) {
    db.query('DELETE FROM cards_fts WHERE card_id = ?').run(card.id);
    db.query(
      `INSERT INTO cards_fts (card_id, name, name_en, set_name, local_id)
       VALUES (?, ?, ?, ?, ?)`
    ).run(card.id, card.name, '', setName, card.localId);
  }
}

export function upsertCardDetail(db, normalized) {
  const { card, printings } = normalized;
  const now = nowIso();
  const setName = getSetName(db, card.setId);

  if (!setName) {
    throw new Error(`No existe el set ${card.setId} para la carta ${card.id}`);
  }

  const transaction = db.transaction(() => {
    db.query(
      `INSERT INTO cards (
        id, set_id, local_id, name, category, rarity, types, hp, stage,
        dex_id, regulation_mark, illustrator, legal_standard, legal_expanded,
        image_base, image_low, image_high, image_lang, raw_json,
        detail_synced_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        set_id = excluded.set_id,
        local_id = excluded.local_id,
        name = excluded.name,
        category = excluded.category,
        rarity = excluded.rarity,
        types = excluded.types,
        hp = excluded.hp,
        stage = excluded.stage,
        dex_id = excluded.dex_id,
        regulation_mark = excluded.regulation_mark,
        illustrator = excluded.illustrator,
        legal_standard = excluded.legal_standard,
        legal_expanded = excluded.legal_expanded,
        image_base = COALESCE(excluded.image_base, cards.image_base),
        image_low = COALESCE(excluded.image_low, cards.image_low),
        image_high = COALESCE(excluded.image_high, cards.image_high),
        image_lang = COALESCE(excluded.image_lang, cards.image_lang),
        raw_json = excluded.raw_json,
        detail_synced_at = excluded.detail_synced_at,
        updated_at = excluded.updated_at`
    ).run(
      card.id,
      card.setId,
      card.localId,
      card.name,
      card.category,
      card.rarity,
      card.types,
      card.hp,
      card.stage,
      card.dexId,
      card.regulationMark,
      card.illustrator,
      card.legalStandard,
      card.legalExpanded,
      card.imageBase,
      card.imageLow,
      card.imageHigh,
      card.imageLang,
      card.rawJson,
      now,
      now,
      card.updatedAt ?? now
    );

    for (const printing of printings) {
      db.query(
        `INSERT INTO printings (
          card_id, language, variant, subtype, stamp, size, label,
          price_basis, confidence, raw_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(card_id, language, variant, subtype, stamp, size) DO UPDATE SET
          label = excluded.label,
          price_basis = excluded.price_basis,
          confidence = excluded.confidence,
          raw_json = excluded.raw_json,
          updated_at = excluded.updated_at`
      ).run(
        printing.cardId,
        printing.language,
        printing.variant,
        printing.subtype,
        printing.stamp.join('|'),
        printing.size,
        printing.label,
        printing.priceBasis,
        printing.confidence,
        printing.rawJson,
        now,
        now
      );

      const row = db
        .query(
          `SELECT id FROM printings
           WHERE card_id = ? AND language = ? AND variant = ?
             AND subtype = ? AND stamp = ? AND size = ?`
        )
        .get(
          printing.cardId,
          printing.language,
          printing.variant,
          printing.subtype,
          printing.stamp.join('|'),
          printing.size
        );

      if (!row) continue;

      for (const ref of printing.refs) {
        db.query(
          `INSERT INTO provider_refs (
            provider, entity_type, entity_id, provider_id, confidence, raw_json
          ) VALUES (?, 'printing', ?, ?, ?, NULL)
          ON CONFLICT(provider, entity_type, entity_id, provider_id)
          DO UPDATE SET confidence = excluded.confidence`
        ).run(ref.provider, String(row.id), ref.providerId, ref.confidence);
      }

      for (const quote of printing.quotes) {
        const latest = db
          .query(
            `SELECT value, source_updated_at
             FROM latest_price_quotes
             WHERE printing_id = ? AND market = ? AND metric = ?`
          )
          .get(row.id, quote.market, quote.metric);

        const sameDay =
          latest &&
          latest.source_updated_at?.slice(0, 10) === quote.sourceUpdatedAt.slice(0, 10);

        if (
          latest &&
          sameDay &&
          Number(latest.value) === Number(quote.value)
        ) {
          continue;
        }

        db.query(
          `INSERT OR IGNORE INTO price_quotes (
            printing_id, provider, market, currency, condition, metric,
            value, source_updated_at, fetched_at
          ) VALUES (?, 'tcgdex', ?, ?, 'NM', ?, ?, ?, ?)`
        ).run(
          row.id,
          quote.market,
          quote.currency,
          quote.metric,
          quote.value,
          quote.sourceUpdatedAt,
          now
        );
      }
    }

    indexCard(db, card.id);
  });

  transaction();
  return card.id;
}

export function getCardRow(db, cardId) {
  return db
    .query(
      `SELECT c.*, s.name AS set_name, s.serie_name, s.serie_id,
              s.release_date, s.logo AS set_logo, s.symbol AS set_symbol
       FROM cards c
       JOIN sets s ON s.id = c.set_id
       WHERE c.id = ?`
    )
    .get(cardId);
}

export function getPrintings(db, cardId) {
  return db
    .query(
      `SELECT * FROM printings
       WHERE card_id = ?
       ORDER BY CASE variant
         WHEN 'normal' THEN 0
         WHEN 'holo' THEN 1
         WHEN 'reverse' THEN 2
         WHEN 'firstEdition' THEN 3
         ELSE 4
       END, id`
    )
    .all(cardId);
}

export function getLatestQuotes(db, printingIds) {
  if (printingIds.length === 0) return [];

  const placeholders = printingIds.map(() => '?').join(', ');
  return db
    .query(
      `SELECT * FROM latest_price_quotes
       WHERE printing_id IN (${placeholders})
       ORDER BY printing_id, market, metric`
    )
    .all(...printingIds);
}

export function getProviderRefs(db, printingIds) {
  if (printingIds.length === 0) return new Map();

  const placeholders = printingIds.map(() => '?').join(', ');
  const rows = db
    .query(
      `SELECT entity_id, provider, provider_id, confidence
       FROM provider_refs
       WHERE entity_type = 'printing' AND entity_id IN (${placeholders})`
    )
    .all(...printingIds.map(String));

  const byPrinting = new Map();

  for (const row of rows) {
    const list = byPrinting.get(row.entity_id) ?? [];
    list.push({
      provider: row.provider,
      id: row.provider_id,
      confidence: row.confidence,
    });
    byPrinting.set(row.entity_id, list);
  }

  return byPrinting;
}

export function getPriceHistory(
  db,
  cardId,
  { market = null, variant = null, printingId = null, days = 90 } = {}
) {
  let printings = getPrintings(db, cardId);

  if (variant) {
    printings = printings.filter((printing) => printing.variant === variant);
  }

  if (printingId) {
    printings = printings.filter((printing) => printing.id === Number(printingId));
  }

  if (printings.length === 0) return [];

  const ids = printings.map((printing) => printing.id);
  const placeholders = ids.map(() => '?').join(', ');
  const filters = [`q.printing_id IN (${placeholders})`];
  const values = [...ids];

  if (market) {
    filters.push('q.market = ?');
    values.push(market);
  }

  if (days) {
    const cutoff = new Date(Date.now() - Number(days) * 86_400_000).toISOString();
    filters.push('q.source_updated_at >= ?');
    values.push(cutoff);
  }

  return db
    .query(
      `SELECT q.*, p.variant, p.label, p.language
       FROM price_quotes q
       JOIN printings p ON p.id = q.printing_id
       WHERE ${filters.join(' AND ')}
       ORDER BY q.source_updated_at ASC, q.id ASC`
    )
    .all(...values)
    .map((row) => ({
      printingId: row.printing_id,
      variant: row.variant,
      label: row.label,
      language: row.language,
      market: row.market,
      currency: row.currency,
      condition: row.condition,
      metric: row.metric,
      value: row.value,
      sourceUpdatedAt: row.source_updated_at,
      fetchedAt: row.fetched_at,
    }));
}

export function buildCardResponse(db, row) {
  const printings = sortPrintings(getPrintings(db, row.id));
  const printingIds = printings.map((printing) => printing.id);
  const quotes = getLatestQuotes(db, printingIds);
  const refsByPrinting = getProviderRefs(db, printingIds);
  const quotesByPrinting = new Map();

  for (const quote of quotes) {
    const list = quotesByPrinting.get(quote.printing_id) ?? [];
    list.push(quote);
    quotesByPrinting.set(quote.printing_id, list);
  }

  const fallback = defaultPrinting(printings, quotesByPrinting);
  const prices = summarizePrices(fallback, quotesByPrinting.get(fallback?.id) ?? []);
  const raw = parseJson(row.raw_json, {}) ?? {};

  return {
    id: row.id,
    setId: row.set_id,
    setName: row.set_name,
    serieId: row.serie_id,
    serieName: row.serie_name,
    releaseDate: row.release_date,
    localId: row.local_id,
    name: row.name,
    nameEn: row.name_en || null,
    category: row.category,
    rarity: row.rarity,
    types: parseJson(row.types, []),
    hp: row.hp,
    stage: row.stage,
    dexId: parseJson(row.dex_id, []),
    regulationMark: row.regulation_mark,
    illustrator: row.illustrator,
    evolveFrom: raw.evolveFrom ?? null,
    trainerType: raw.trainerType ?? null,
    effect: raw.effect ?? null,
    rules: raw.rules ?? [],
    attacks: raw.attacks ?? [],
    abilities: raw.abilities ?? [],
    weaknesses: raw.weaknesses ?? [],
    retreat: raw.retreat ?? null,
    legal: {
      standard: Boolean(row.legal_standard),
      expanded: Boolean(row.legal_expanded),
    },
    image: {
      base: row.image_base,
      low: row.image_low,
      high: row.image_high,
      language: row.image_lang,
    },
    detailSyncedAt: row.detail_synced_at,
    updatedAt: row.updated_at,
    prices,
    priceStatus: prices?.status ?? 'missing',
    printings: printings.map((printing) => ({
      id: printing.id,
      variant: printing.variant,
      subtype: printing.subtype || null,
      stamp: printing.stamp ? printing.stamp.split('|') : [],
      size: printing.size || null,
      label: printing.label,
      priceBasis: printing.price_basis,
      confidence: printing.confidence,
      refs: refsByPrinting.get(String(printing.id)) ?? [],
      prices: summarizePrices(printing, quotesByPrinting.get(printing.id) ?? []),
    })),
  };
}

function buildFtsQuery(query) {
  const tokens = query
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/["*]/g, '').trim())
    .filter(Boolean);

  if (tokens.length === 0) return null;

  return tokens.map((token) => `"${token}"*`).join(' ');
}

export function searchCards(db, params = {}) {
  const {
    q = '',
    set = null,
    rarity = null,
    type = null,
    legal = null,
    variant = null,
    page = 1,
    pageSize = 24,
  } = params;

  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(60, Math.max(1, Number(pageSize) || 24));
  const offset = (safePage - 1) * safePageSize;

  const filters = [];
  const values = [];
  const ftsQuery = buildFtsQuery(q);

  if (set) {
    filters.push('c.set_id = ?');
    values.push(set);
  }

  if (rarity) {
    filters.push('c.rarity = ?');
    values.push(rarity);
  }

  if (type) {
    filters.push('EXISTS (SELECT 1 FROM json_each(c.types) WHERE value = ?)');
    values.push(type);
  }

  if (legal === 'standard') filters.push('c.legal_standard = 1');
  if (legal === 'expanded') filters.push('c.legal_expanded = 1');

  if (variant) {
    filters.push(
      'EXISTS (SELECT 1 FROM printings p WHERE p.card_id = c.id AND p.variant = ?)'
    );
    values.push(variant);
  }

  const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';

  const runQuery = ({ useFts }) => {
    const join = useFts ? 'JOIN cards_fts f ON f.card_id = c.id' : '';
    const search = useFts
      ? `cards_fts MATCH ?`
      : `(c.name LIKE ? ESCAPE '\\' OR c.local_id LIKE ? ESCAPE '\\' OR s.name LIKE ? ESCAPE '\\')`;
    const searchValues = useFts
      ? [ftsQuery]
      : [`%${escapeLike(q)}%`, `%${escapeLike(q)}%`, `%${escapeLike(q)}%`];
    const allFilters = [search, ...filters];
    const allValues = [...searchValues, ...values];
    const clause = allFilters.length > 0 ? `WHERE ${allFilters.join(' AND ')}` : '';

    const from = `FROM cards c ${join} JOIN sets s ON s.id = c.set_id ${clause}`;

    const total = db
      .query(`SELECT COUNT(*) AS total ${from}`)
      .get(...allValues)?.total ?? 0;

    const order = useFts
      ? 'ORDER BY bm25(cards_fts), c.name COLLATE NOCASE'
      : q
        ? 'ORDER BY c.name COLLATE NOCASE, c.local_id'
        : `ORDER BY COALESCE(s.release_date, '') DESC, c.local_id`;

    const rows = db
      .query(
        `SELECT c.*, s.name AS set_name, s.serie_name, s.serie_id,
                s.release_date, s.logo AS set_logo, s.symbol AS set_symbol
         ${from}
         ${order}
         LIMIT ? OFFSET ?`
      )
      .all(...allValues, safePageSize, offset);

    return { total, rows };
  };

  let result;

  if (q && ftsQuery) {
    try {
      result = runQuery({ useFts: true });
    } catch {
      result = runQuery({ useFts: false });
    }
  } else if (q) {
    result = runQuery({ useFts: false });
  } else {
    result = runQuery({ useFts: false });
  }

  return {
    items: result.rows.map((row) => buildCardResponse(db, row)),
    total: result.total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(result.total / safePageSize),
  };
}

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (match) => `\\${match}`);
}

export function purgePocketSets(db) {
  const setIds = db
    .query("SELECT id FROM sets WHERE serie_id = 'tcgp'")
    .all()
    .map((row) => row.id);

  if (setIds.length === 0) return { sets: 0, cards: 0 };

  const setPlaceholders = setIds.map(() => '?').join(', ');
  const cardIds = db
    .query(`SELECT id FROM cards WHERE set_id IN (${setPlaceholders})`)
    .all(...setIds)
    .map((row) => row.id);

  const transaction = db.transaction(() => {
    if (cardIds.length > 0) {
      const cardPlaceholders = cardIds.map(() => '?').join(', ');
      db.query(`DELETE FROM cards_fts WHERE card_id IN (${cardPlaceholders})`).run(
        ...cardIds
      );
    }

    db.query(`DELETE FROM cards WHERE set_id IN (${setPlaceholders})`).run(...setIds);
    db.query(`DELETE FROM sets WHERE id IN (${setPlaceholders})`).run(...setIds);
  });

  transaction();

  return { sets: setIds.length, cards: cardIds.length };
}

export function getFacets(db) {
  const rarities = db
    .query(
      `SELECT DISTINCT rarity AS value FROM cards
       WHERE rarity IS NOT NULL AND rarity <> ''
       ORDER BY value COLLATE NOCASE`
    )
    .all()
    .map((row) => row.value);

  const types = db
    .query(
      `SELECT DISTINCT value FROM cards, json_each(cards.types)
       WHERE value IS NOT NULL AND value <> ''
       ORDER BY value COLLATE NOCASE`
    )
    .all()
    .map((row) => row.value);

  const variants = db
    .query(
      `SELECT DISTINCT variant AS value FROM printings
       ORDER BY value COLLATE NOCASE`
    )
    .all()
    .map((row) => row.value);

  return { rarities, types, variants };
}

export function listSets(db) {
  return db
    .query(
      `SELECT s.*, COUNT(c.id) AS cards_count
       FROM sets s
       LEFT JOIN cards c ON c.set_id = s.id
       GROUP BY s.id
       ORDER BY COALESCE(s.release_date, '') DESC, s.name COLLATE NOCASE`
    )
    .all()
    .map((row) => ({
      id: row.id,
      serieId: row.serie_id,
      serieName: row.serie_name,
      name: row.name,
      releaseDate: row.release_date,
      cardCountOfficial: row.card_count_official,
      cardCountTotal: row.card_count_total,
      cardsIndexed: row.cards_count,
      logo: row.logo,
      symbol: row.symbol,
      legal: {
        standard: Boolean(row.legal_standard),
        expanded: Boolean(row.legal_expanded),
      },
    }));
}

export function markViewed(db, cardId) {
  db.query('UPDATE cards SET last_viewed_at = ? WHERE id = ?').run(nowIso(), cardId);
}

export function getRecentCardIds(db, limit = 50, days = 7) {
  if (days) {
    const cutoff = new Date(Date.now() - Number(days) * 86_400_000).toISOString();

    return db
      .query(
        `SELECT id FROM cards
         WHERE last_viewed_at IS NOT NULL AND last_viewed_at >= ?
         ORDER BY last_viewed_at DESC
         LIMIT ?`
      )
      .all(cutoff, limit)
      .map((row) => row.id);
  }

  return db
    .query(
      `SELECT id FROM cards
       WHERE last_viewed_at IS NOT NULL
       ORDER BY last_viewed_at DESC
       LIMIT ?`
    )
    .all(limit)
    .map((row) => row.id);
}

export function getCardIdsBySet(db, setId, limit = 500) {
  return db
    .query(
      `SELECT id FROM cards
       WHERE set_id = ?
       ORDER BY local_id
       LIMIT ?`
    )
    .all(setId, limit)
    .map((row) => row.id);
}

function mapSyncRun(row) {
  if (!row) return null;

  return {
    id: row.id,
    kind: row.kind,
    provider: row.provider,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    status: row.status,
    stats: parseJson(row.stats_json, null),
    error: row.error,
  };
}

export function compactPriceQuotes(db) {
  const result = db
    .query(
      `DELETE FROM price_quotes
       WHERE id NOT IN (
         SELECT MAX(id)
         FROM price_quotes
         GROUP BY printing_id, market, metric, substr(source_updated_at, 1, 10)
       )`
    )
    .run();

  return result.changes;
}

export function getStats(db = getDb()) {
  const cards = db.query('SELECT COUNT(*) AS count FROM cards').get()?.count ?? 0;
  const sets = db.query('SELECT COUNT(*) AS count FROM sets').get()?.count ?? 0;
  const printings = db.query('SELECT COUNT(*) AS count FROM printings').get()?.count ?? 0;
  const quotes = db.query('SELECT COUNT(*) AS count FROM price_quotes').get()?.count ?? 0;
  const detailed = db
    .query('SELECT COUNT(*) AS count FROM cards WHERE detail_synced_at IS NOT NULL')
    .get()?.count ?? 0;
  const pendingDetails = db
    .query('SELECT COUNT(*) AS count FROM cards WHERE detail_synced_at IS NULL')
    .get()?.count ?? 0;

  const staleCutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const staleDetails = db
    .query(
      `SELECT COUNT(*) AS count FROM cards
       WHERE detail_synced_at IS NOT NULL AND detail_synced_at < ?`
    )
    .get(staleCutoff)?.count ?? 0;

  const cardsWithPrices = db
    .query(
      `SELECT COUNT(DISTINCT p.card_id) AS count
       FROM printings p
       JOIN price_quotes q ON q.printing_id = p.id`
    )
    .get()?.count ?? 0;

  const recentSyncs = db
    .query('SELECT * FROM sync_runs ORDER BY id DESC LIMIT 5')
    .all()
    .map(mapSyncRun);

  const lastSync = recentSyncs[0] ?? null;

  const dbPath = process.env.DB_PATH ?? 'data/pokedex.db';
  let dbSizeBytes = null;

  if (dbPath !== ':memory:') {
    try {
      dbSizeBytes = statSync(dbPath).size;
    } catch {
      dbSizeBytes = null;
    }
  }

  return {
    cards,
    sets,
    printings,
    quotes,
    detailed,
    pendingDetails,
    staleDetails,
    cardsWithPrices,
    lastSync,
    recentSyncs,
    dbSizeBytes,
    status: lastSync?.status === 'error' ? 'degraded' : lastSync ? 'ok' : 'empty',
  };
}
