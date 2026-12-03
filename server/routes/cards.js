import { Hono } from 'hono';
import { getDb } from '../db/index.js';
import {
  buildCardResponse,
  getCardRow,
  getFacets,
  getPriceHistory,
  markViewed,
  searchCards,
} from '../services/catalog.js';
import { ensureCardDetail } from '../services/sync.js';
import { canonicalCardId } from '../services/normalize.js';

const cards = new Hono();

cards.get('/', (c) => {
  const db = getDb();
  const result = searchCards(db, {
    q: c.req.query('q') ?? '',
    set: c.req.query('set') ?? null,
    rarity: c.req.query('rarity') ?? null,
    type: c.req.query('type') ?? null,
    legal: c.req.query('legal') ?? null,
    variant: c.req.query('variant') ?? null,
    page: c.req.query('page') ?? 1,
    pageSize: c.req.query('pageSize') ?? 24,
  });

  return c.json(result);
});

cards.get('/facets', (c) => {
  const db = getDb();
  return c.json(getFacets(db));
});

cards.get('/:id/prices', async (c) => {
  const db = getDb();
  const cardId = canonicalCardId(c.req.param('id'));

  try {
    await ensureCardDetail(cardId, { db });
  } catch (error) {
    if (!getCardRow(db, cardId)) {
      return c.json(
        { error: 'Carta no encontrada', code: 'card_not_found' },
        404
      );
    }
  }

  const quotes = getPriceHistory(db, cardId, {
    market: c.req.query('market') ?? null,
    variant: c.req.query('variant') ?? null,
    printingId: c.req.query('printingId') ?? null,
    days: c.req.query('days') ?? 90,
  });

  return c.json({
    cardId,
    quotes,
  });
});

cards.get('/:id', async (c) => {
  const db = getDb();
  const cardId = canonicalCardId(c.req.param('id'));

  try {
    await ensureCardDetail(cardId, { db });
  } catch (error) {
    const existing = getCardRow(db, cardId);

    if (!existing) {
      return c.json(
        {
          error: 'Carta no encontrada',
          code: 'card_not_found',
          detail: error instanceof Error ? error.message : String(error),
        },
        404
      );
    }
  }

  const row = getCardRow(db, cardId);

  if (!row) {
    return c.json({ error: 'Carta no encontrada', code: 'card_not_found' }, 404);
  }

  markViewed(db, cardId);

  return c.json({
    source: 'tcgdex',
    ...buildCardResponse(db, row),
  });
});

export default cards;
