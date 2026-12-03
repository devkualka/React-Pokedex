import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createDatabase } from '../db/index.js';
import {
  compactPriceQuotes,
  getLatestQuotes,
  getPrintings,
  getRecentCardIds,
  getStats,
  markViewed,
  searchCards,
  upsertCardDetail,
  upsertCardSummary,
  upsertSet,
} from './catalog.js';
import { normalizeCardDetail, normalizeSet } from './normalize.js';

function fixture(name) {
  return JSON.parse(
    readFileSync(new URL(`../providers/__fixtures__/${name}`, import.meta.url), 'utf8')
  );
}

let db;

beforeAll(() => {
  db = createDatabase(':memory:');

  upsertSet(
    db,
    normalizeSet({
      id: 'swsh3',
      name: 'Oscuridad Incandescente',
      releaseDate: '2020-08-14',
      serie: { id: 'swsh', name: 'Espada y Escudo' },
      cardCount: { official: 189, total: 201 },
      legal: { standard: false, expanded: true },
    })
  );

  upsertCardDetail(db, normalizeCardDetail(fixture('furret-es.json')));

  upsertCardSummary(
    db,
    {
      id: 'tcgdex:swsh3-999',
      setId: 'swsh3',
      localId: '999',
      name: 'Pikachu de prueba',
      imageBase: null,
      imageLow: null,
      imageHigh: null,
      imageLang: null,
      updatedAt: null,
    },
    'Oscuridad Incandescente'
  );
});

afterAll(() => {
  db.close();
});

describe('búsqueda de catálogo', () => {
  test('encuentra por nombre y aplica paginación', () => {
    const result = searchCards(db, { q: 'furret' });
    expect(result.total).toBe(1);
    expect(result.items[0].id).toBe('tcgdex:swsh3-136');
  });

  test('filtra por set, rareza, tipo, legalidad y variante', () => {
    expect(searchCards(db, { set: 'swsh3' }).total).toBe(2);
    expect(searchCards(db, { rarity: 'Uncommon' }).total).toBe(1);
    expect(searchCards(db, { type: 'Incolora' }).total).toBe(1);
    expect(searchCards(db, { legal: 'expanded' }).total).toBe(1);
    expect(searchCards(db, { variant: 'reverse' }).total).toBe(1);
  });

  test('devuelve páginas y totales correctos', () => {
    const page = searchCards(db, { set: 'swsh3', page: 2, pageSize: 1 });

    expect(page.total).toBe(2);
    expect(page.totalPages).toBe(2);
    expect(page.items).toHaveLength(1);
  });

  test('devuelve cero resultados para una búsqueda inexistente', () => {
    expect(searchCards(db, { q: 'zzzz-no-existe' }).total).toBe(0);
  });
});

describe('estado y cotizaciones', () => {
  test('expone el estado de la base para el panel de salud', () => {
    const stats = getStats(db);

    expect(stats.cards).toBe(2);
    expect(stats.sets).toBe(1);
    expect(stats.detailed).toBe(1);
    expect(stats.pendingDetails).toBe(1);
    expect(stats.cardsWithPrices).toBe(1);
    expect(stats.quotes).toBeGreaterThan(0);
    expect(stats.status).toBe('empty');
  });

  test('devuelve printings y últimas cotizaciones', () => {
    const printings = getPrintings(db, 'tcgdex:swsh3-136');
    const quotes = getLatestQuotes(
      db,
      printings.map((printing) => printing.id)
    );

    expect(printings).toHaveLength(2);
    expect(quotes.some((quote) => quote.metric === 'trend')).toBe(true);
    expect(quotes.some((quote) => quote.metric === 'normal.marketPrice')).toBe(true);
  });

  test('compacta cotizaciones duplicadas del mismo día', () => {
    const printing = getPrintings(db, 'tcgdex:swsh3-136').find(
      (item) => item.variant === 'normal'
    );
    const before = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;

    db.query(
      `INSERT INTO price_quotes
        (printing_id, provider, market, currency, condition, metric, value, source_updated_at, fetched_at)
       VALUES (?, 'test', 'cardmarket', 'EUR', 'NM', 'trend', 999, '2099-01-01T10:00:00.000Z', 'TEST')`
    ).run(printing.id);
    db.query(
      `INSERT INTO price_quotes
        (printing_id, provider, market, currency, condition, metric, value, source_updated_at, fetched_at)
       VALUES (?, 'test', 'cardmarket', 'EUR', 'NM', 'trend', 1000, '2099-01-01T12:00:00.000Z', 'TEST')`
    ).run(printing.id);

    const removed = compactPriceQuotes(db);
    const after = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;

    expect(removed).toBeGreaterThan(0);
    expect(after).toBe(before + 1);
  });

  test('filtra cartas vistas por antigüedad', () => {
    markViewed(db, 'tcgdex:swsh3-136');
    expect(getRecentCardIds(db, 10, 7)).toContain('tcgdex:swsh3-136');

    db.query('UPDATE cards SET last_viewed_at = ? WHERE id = ?').run(
      '2020-01-01T00:00:00.000Z',
      'tcgdex:swsh3-136'
    );

    expect(getRecentCardIds(db, 10, 7)).not.toContain('tcgdex:swsh3-136');
    expect(getRecentCardIds(db, 10, 0)).toContain('tcgdex:swsh3-136');
  });
});
