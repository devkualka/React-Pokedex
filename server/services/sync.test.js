import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createDatabase } from '../db/index.js';
import { getCardRow, searchCards } from './catalog.js';
import {
  ensureCardDetail,
  syncCardDetail,
  syncCatalog,
  syncPrices,
} from './sync.js';

function fixture(name) {
  return JSON.parse(
    readFileSync(new URL(`../providers/__fixtures__/${name}`, import.meta.url), 'utf8')
  );
}

const furret = fixture('furret-es.json');
const rawSet = {
  id: 'swsh3',
  name: 'Oscuridad Incandescente',
  releaseDate: '2020-08-14',
  serie: { id: 'swsh', name: 'Espada y Escudo' },
  cardCount: { official: 1, total: 1 },
  legal: { standard: false, expanded: true },
  cards: [
    {
      id: 'swsh3-136',
      localId: '136',
      name: 'Furret',
      image: 'https://assets.tcgdex.net/es/swsh/swsh3/136',
    },
  ],
};

const provider = {
  listSets: async () => [
    {
      id: 'swsh3',
      name: 'Oscuridad Incandescente',
      serie: { id: 'swsh', name: 'Espada y Escudo' },
    },
  ],
  getSet: async () => rawSet,
  getCard: async (id, language) => ({
    ...furret,
    image: language === 'en' ? undefined : furret.image,
  }),
};

let db;

beforeAll(() => {
  db = createDatabase(':memory:');
});

afterAll(() => {
  db.close();
});

describe('sincronización de catálogo', () => {
  test('importa un set y sus cartas', async () => {
    const stats = await syncCatalog({ db, provider, pauseMs: 0 });

    expect(stats.setsSynced).toBe(1);
    expect(stats.cardsSynced).toBe(1);
    expect(stats.errors).toHaveLength(0);
    expect(searchCards(db, { q: 'furret' }).total).toBe(1);
  });

  test('en modo onlyNew omite los sets ya conocidos', async () => {
    const stats = await syncCatalog({ db, provider, pauseMs: 0, onlyNew: true });

    expect(stats.setsSynced).toBe(0);
    expect(stats.setsKnown).toBe(1);
    expect(stats.cardsSynced).toBe(0);
  });
});

describe('sincronización de detalle y precios', () => {
  test('normaliza y guarda la ficha completa', async () => {
    const normalized = await syncCardDetail('tcgdex:swsh3-136', {
      db,
      provider,
    });
    const row = getCardRow(db, 'tcgdex:swsh3-136');

    expect(normalized.printings).toHaveLength(2);
    expect(row.detail_synced_at).toBeTruthy();
    expect(row.name).toBe('Furret');
  });

  test('actualiza precios y compacta sin duplicar', async () => {
    const before = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;
    const stats = await syncPrices({
      db,
      provider,
      cardIds: ['tcgdex:swsh3-136'],
      pauseMs: 0,
    });
    const after = db.query('SELECT COUNT(*) AS count FROM price_quotes').get().count;

    expect(stats.synced).toBe(1);
    expect(stats.errors).toHaveLength(0);
    expect(after).toBe(before);
  });

  test('conserva la copia local si el proveedor falla', async () => {
    const failingProvider = {
      ...provider,
      getCard: async () => {
        throw new Error('503 del proveedor');
      },
    };

    const row = await ensureCardDetail('tcgdex:swsh3-136', {
      db,
      provider: failingProvider,
      maxAgeHours: 0,
      force: true,
    });

    expect(row.id).toBe('tcgdex:swsh3-136');
    expect(row.name).toBe('Furret');
  });
});
