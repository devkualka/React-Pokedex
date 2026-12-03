import { describe, expect, test } from 'bun:test';
import {
  defaultPrinting,
  priceStatus,
  sortPrintings,
  summarizePrices,
} from './pricing.js';

const now = Date.now();
const fresh = new Date(now - 60 * 60 * 1000).toISOString();
const stale = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
const old = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

const normal = { id: 1, variant: 'normal' };
const reverse = { id: 2, variant: 'reverse' };
const holo = { id: 3, variant: 'holo' };

const quotes = [
  { market: 'cardmarket', metric: 'trend', value: 0.13, currency: 'EUR', source_updated_at: fresh },
  { market: 'cardmarket', metric: 'low', value: 0.02, currency: 'EUR', source_updated_at: fresh },
  { market: 'cardmarket', metric: 'avg7', value: 0.12, currency: 'EUR', source_updated_at: fresh },
  { market: 'cardmarket', metric: 'avg30', value: 0.08, currency: 'EUR', source_updated_at: fresh },
  { market: 'tcgplayer', metric: 'normal.marketPrice', value: 0.24, currency: 'USD', source_updated_at: fresh },
  { market: 'tcgplayer', metric: 'normal.lowPrice', value: 0.02, currency: 'USD', source_updated_at: fresh },
  { market: 'tcgplayer', metric: 'normal.midPrice', value: 0.25, currency: 'USD', source_updated_at: fresh },
];

describe('resumen de precios', () => {
  test('elige tendencia, mínimo y agregados de Cardmarket', () => {
    const summary = summarizePrices(normal, quotes);

    expect(summary.cardmarket).toEqual(
      expect.objectContaining({
        market: 'cardmarket',
        currency: 'EUR',
        condition: 'NM',
        trend: 0.13,
        low: 0.02,
        avg7: 0.12,
        avg30: 0.08,
      })
    );
  });

  test('elige el grupo normal de TCGplayer', () => {
    const summary = summarizePrices(normal, quotes);

    expect(summary.tcgplayer).toEqual(
      expect.objectContaining({
        market: 'tcgplayer',
        currency: 'USD',
        marketPrice: 0.24,
        lowPrice: 0.02,
        midPrice: 0.25,
      })
    );
    expect(summary.status).toBe('fresh');
  });

  test('devuelve missing cuando no hay cotizaciones', () => {
    const summary = summarizePrices(normal, []);

    expect(summary.cardmarket).toBeNull();
    expect(summary.tcgplayer).toBeNull();
    expect(summary.status).toBe('missing');
  });
});

describe('estado de frescura', () => {
  test('clasifica fresco, antiguo y viejo', () => {
    expect(priceStatus(fresh)).toBe('fresh');
    expect(priceStatus(stale)).toBe('stale');
    expect(priceStatus(old)).toBe('old');
    expect(priceStatus(null)).toBe('missing');
  });
});

describe('orden y variante por defecto', () => {
  test('ordena normal, holo y reversa', () => {
    expect(sortPrintings([reverse, holo, normal]).map((item) => item.variant)).toEqual([
      'normal',
      'holo',
      'reverse',
    ]);
  });

  test('elige la primera variante con precios', () => {
    const byPrinting = new Map([
      [1, []],
      [3, quotes],
      [2, quotes],
    ]);

    expect(defaultPrinting([normal, holo, reverse], byPrinting)?.variant).toBe('holo');
  });
});
