import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const { app } = await import('./app.js');
const { closeDb, getDb } = await import('./db/index.js');
const { normalizeCardDetail, normalizeSet } = await import('./services/normalize.js');
const { upsertCardDetail, upsertSet } = await import('./services/catalog.js');

function fixture(name) {
  return JSON.parse(
    readFileSync(new URL(`./providers/__fixtures__/${name}`, import.meta.url), 'utf8')
  );
}

beforeAll(() => {
  const db = getDb();
  const set = normalizeSet({
    id: 'swsh3',
    name: 'Oscuridad Incandescente',
    releaseDate: '2020-08-14',
    serie: { id: 'swsh', name: 'Espada y Escudo' },
    cardCount: { official: 189, total: 201 },
    legal: { standard: false, expanded: true },
  });

  upsertSet(db, set);
  upsertCardDetail(db, normalizeCardDetail(fixture('furret-es.json')));
});

afterAll(() => {
  closeDb();
});

describe('API de cartas', () => {
  test('health devuelve contadores y estado', async () => {
    const response = await app.request('/api/health');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('empty');
    expect(body.lastSync).toBeNull();
    expect(body.cards).toBe(1);
    expect(body.sets).toBe(1);
    expect(body.quotes).toBeGreaterThan(0);
    expect(body.cardsWithPrices).toBe(1);
    expect(body.pendingDetails).toBe(0);
    expect(body.staleDetails).toBe(0);
    expect(Array.isArray(body.recentSyncs)).toBe(true);
  });

  test('una segunda sincronización no duplica cotizaciones', () => {
    const db = getDb();
    const before = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;

    upsertCardDetail(db, normalizeCardDetail(fixture('furret-es.json')));

    const after = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;
    expect(after).toBe(before);
  });

  test('busca por nombre y devuelve precios', async () => {
    const response = await app.request('/api/cards?q=furret');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.items[0].id).toBe('tcgdex:swsh3-136');
    expect(body.items[0].prices.cardmarket.trend).toBeGreaterThan(0);
    expect(body.items[0].prices.tcgplayer.marketPrice).toBeGreaterThan(0);
  });

  test('filtra por variante', async () => {
    const reverse = await app.request('/api/cards?q=furret&variant=reverse');
    const holo = await app.request('/api/cards?q=furret&variant=holo');

    expect((await reverse.json()).total).toBe(1);
    expect((await holo.json()).total).toBe(0);
  });

  test('filtra por tipo y legalidad', async () => {
    const type = await app.request('/api/cards?q=furret&type=Incolora');
    const legal = await app.request('/api/cards?q=furret&legal=expanded');

    expect((await type.json()).total).toBe(1);
    expect((await legal.json()).total).toBe(1);
  });

  test('devuelve la ficha con variantes y ambos mercados', async () => {
    const response = await app.request('/api/cards/tcgdex%3Aswsh3-136');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.id).toBe('tcgdex:swsh3-136');
    expect(body.printings).toHaveLength(2);
    expect(body.printings[0].variant).toBe('normal');
    expect(body.prices.cardmarket.currency).toBe('EUR');
    expect(body.prices.tcgplayer.currency).toBe('USD');
    expect(body.legal.expanded).toBe(true);
    expect(body.printings[0].refs.length).toBeGreaterThan(0);
  });

  test('expone facetas para los filtros', async () => {
    const response = await app.request('/api/cards/facets');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.rarities).toContain('Uncommon');
    expect(body.variants).toContain('normal');
    expect(body.variants).toContain('reverse');
  });

  test('devuelve el historial de precios guardado', async () => {
    const response = await app.request(
      '/api/cards/tcgdex%3Aswsh3-136/prices?market=cardmarket'
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.quotes.length).toBeGreaterThan(0);
    expect(body.quotes.every((quote) => quote.market === 'cardmarket')).toBe(true);
  });

  test('filtra el historial por variante', async () => {
    const response = await app.request(
      '/api/cards/tcgdex%3Aswsh3-136/prices?market=tcgplayer&variant=reverse'
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.quotes.length).toBeGreaterThan(0);
    expect(body.quotes.every((quote) => quote.variant === 'reverse')).toBe(true);
  });

  test('devuelve el detalle de un set', async () => {
    const response = await app.request('/api/sets/swsh3');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.id).toBe('swsh3');
    expect(body.name).toBe('Oscuridad Incandescente');
  });

  test('lista sets con contadores', async () => {
    const response = await app.request('/api/sets');
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.items[0].id).toBe('swsh3');
    expect(body.items[0].cardsIndexed).toBe(1);
  });

  test('devuelve 404 para una ruta desconocida', async () => {
    const response = await app.request('/api/no-existe');

    expect(response.status).toBe(404);
  });
});
