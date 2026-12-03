import { getDb, nowIso } from '../db/index.js';
import { tcgdex } from '../providers/tcgdex.js';
import {
  normalizeCardDetail,
  normalizeCardSummary,
  normalizeSet,
} from './normalize.js';
import {
  compactPriceQuotes,
  getCardRow,
  getRecentCardIds,
  purgePocketSets,
  upsertCardDetail,
  upsertCardSummary,
  upsertSet,
} from './catalog.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function startRun(db, kind) {
  const startedAt = nowIso();
  const result = db
    .query(
      `INSERT INTO sync_runs (kind, provider, started_at, status)
       VALUES (?, 'tcgdex', ?, 'running')`
    )
    .run(kind, startedAt);

  return Number(result.lastInsertRowid);
}

function finishRun(db, id, status, stats = null, error = null) {
  db.query(
    `UPDATE sync_runs
     SET finished_at = ?, status = ?, stats_json = ?, error = ?
     WHERE id = ?`
  ).run(
    nowIso(),
    status,
    stats ? JSON.stringify(stats) : null,
    error ? String(error) : null,
    id
  );
}

export function stripCardPrefix(cardId) {
  return String(cardId).replace(/^tcgdex:/, '');
}

export async function syncCatalog({
  db = getDb(),
  provider = tcgdex,
  language = 'es',
  setLimit = null,
  setIds = null,
  pauseMs = 250,
  includePocket = false,
  onlyNew = false,
  recentDays = 0,
  onProgress = null,
} = {}) {
  const runId = startRun(db, 'catalog');
  const stats = {
    setsSeen: 0,
    setsSynced: 0,
    setsSkipped: 0,
    setsKnown: 0,
    pocketPurged: 0,
    cardsSynced: 0,
    errors: [],
  };

  try {
    if (!includePocket) {
      const purged = purgePocketSets(db);
      stats.pocketPurged = purged.sets;
    }

    const sets = await provider.listSets(language);
    stats.setsSeen = sets.length;

    let selected = sets;

    if (Array.isArray(setIds) && setIds.length > 0) {
      const allowed = new Set(setIds);
      selected = sets.filter((set) => allowed.has(set.id));
    } else if (setLimit) {
      selected = sets.slice(0, setLimit);
    } else if (onlyNew) {
      const known = new Set(db.query('SELECT id FROM sets').all().map((row) => row.id));
      const recent =
        recentDays > 0
          ? new Set(
              db
                .query('SELECT id FROM sets WHERE release_date >= ?')
                .all(
                  new Date(Date.now() - Number(recentDays) * 86_400_000).toISOString()
                )
                .map((row) => row.id)
            )
          : new Set();

      selected = sets.filter((set) => !known.has(set.id) || recent.has(set.id));
      stats.setsKnown = sets.length - selected.length;
    }

    for (const setSummary of selected) {
      if (!includePocket && setSummary.serie?.id === 'tcgp') {
        stats.setsSkipped += 1;
        continue;
      }

      try {
        const rawSet = await provider.getSet(setSummary.id, language);

        if (!includePocket && rawSet.serie?.id === 'tcgp') {
          stats.setsSkipped += 1;
          continue;
        }

        const set = normalizeSet(rawSet);

        // El listado de sets no siempre trae la fecha; el detalle sí.
        if (!set.releaseDate && setSummary.releaseDate) {
          set.releaseDate = setSummary.releaseDate;
        }

        upsertSet(db, set);

        const cards = Array.isArray(rawSet.cards) ? rawSet.cards : [];
        for (const summary of cards) {
          const card = normalizeCardSummary(summary, { setId: set.id });
          upsertCardSummary(db, card, set.name);
          stats.cardsSynced += 1;
        }

        stats.setsSynced += 1;

        if (onProgress) {
          onProgress({ set: set.id, name: set.name, cards: cards.length, stats });
        }
      } catch (error) {
        stats.errors.push({
          set: setSummary.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      if (pauseMs > 0) await sleep(pauseMs);
    }

    finishRun(db, runId, stats.errors.length > 0 ? 'partial' : 'ok', stats);
    return stats;
  } catch (error) {
    finishRun(db, runId, 'error', stats, error);
    throw error;
  }
}

export async function syncCardDetail(
  cardId,
  { db = getDb(), provider = tcgdex, language = 'es', pauseMs = 0 } = {}
) {
  const rawId = stripCardPrefix(cardId);
  const rawCard = await provider.getCard(rawId, language);

  let fallbackImage = null;

  if (!rawCard.image) {
    try {
      const english = await provider.getCard(rawId, 'en');
      if (english.image) {
        fallbackImage = { base: english.image, language: 'en' };
      }
    } catch {
      // Sin imagen inglesa: la carta se guarda igualmente con placeholder.
    }
  }

  const normalized = normalizeCardDetail(rawCard, { language, fallbackImage });
  upsertCardDetail(db, normalized);

  if (pauseMs > 0) await sleep(pauseMs);

  return normalized;
}

export async function syncPrices({
  db = getDb(),
  provider = tcgdex,
  cardIds = null,
  limit = 50,
  days = 7,
  pauseMs = 250,
  onProgress = null,
} = {}) {
  const runId = startRun(db, 'prices');
  const ids = cardIds?.length ? cardIds : getRecentCardIds(db, limit, days);
  const stats = { requested: ids.length, synced: 0, compacted: 0, errors: [] };

  try {
    for (const cardId of ids) {
      try {
        await syncCardDetail(cardId, { db, provider });
        stats.synced += 1;

        if (onProgress) {
          onProgress({ cardId, stats });
        }
      } catch (error) {
        stats.errors.push({
          cardId,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      if (pauseMs > 0) await sleep(pauseMs);
    }

    stats.compacted = compactPriceQuotes(db);
    finishRun(db, runId, stats.errors.length > 0 ? 'partial' : 'ok', stats);
    return stats;
  } catch (error) {
    finishRun(db, runId, 'error', stats, error);
    throw error;
  }
}

export async function syncDaily(options = {}) {
  const catalog = await syncCatalog({
    ...options,
    onlyNew: true,
    recentDays: options.recentDays ?? 90,
  });
  const prices = await syncPrices({
    ...options,
    limit: options.priceLimit ?? 50,
    days: options.priceDays ?? 7,
  });

  return { catalog, prices };
}

export function isDetailStale(card, maxAgeHours = 12) {
  if (!card?.detail_synced_at) return true;

  const ageMs = Date.now() - new Date(card.detail_synced_at).getTime();
  return ageMs > maxAgeHours * 3_600_000;
}

export async function ensureCardDetail(
  cardId,
  { db = getDb(), provider = tcgdex, maxAgeHours = 12, force = false } = {}
) {
  const row = getCardRow(db, cardId);

  if (row && !force && !isDetailStale(row, maxAgeHours)) {
    return row;
  }

  try {
    await syncCardDetail(cardId, { db, provider });
  } catch (error) {
    if (row) {
      // El proveedor falló, pero conservamos la última copia disponible.
      return row;
    }

    throw error;
  }

  return getCardRow(db, cardId);
}
