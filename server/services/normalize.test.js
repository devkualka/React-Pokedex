import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  normalizeCardDetail,
  normalizeSet,
  normalizeVariant,
} from './normalize.js';

function fixture(name) {
  return JSON.parse(
    readFileSync(new URL(`../providers/__fixtures__/${name}`, import.meta.url), 'utf8')
  );
}

const furret = fixture('furret-es.json');
const charizard = fixture('charizard-base1-es.json');
const energy = fixture('energy-es.json');
const trainer = fixture('trainer-es.json');
const lugia = fixture('lugia-es.json');

describe('normalizeSet', () => {
  test('normaliza contadores, serie y legalidad sin guardar las cartas', () => {
    const set = normalizeSet({
      id: 'sv03',
      name: 'Llamas Obsidianas',
      releaseDate: '2023-08-11',
      serie: { id: 'sv', name: 'Escarlata y Púrpura' },
      cardCount: { official: 197, total: 230 },
      legal: { standard: false, expanded: true },
      cards: [{ id: 'sv03-001' }],
    });

    expect(set.id).toBe('sv03');
    expect(set.serieName).toBe('Escarlata y Púrpura');
    expect(set.cardCountOfficial).toBe(197);
    expect(set.legalExpanded).toBe(1);
    expect(set.rawJson).not.toContain('sv03-001');
  });
});

describe('normalizeVariant', () => {
  test('traduce las etiquetas de TCGdex a un enum estable', () => {
    expect(normalizeVariant('básico')).toBe('normal');
    expect(normalizeVariant('reversa')).toBe('reverse');
    expect(normalizeVariant('holo')).toBe('holo');
    expect(normalizeVariant('reverse-holofoil')).toBe('reverse');
    expect(normalizeVariant(undefined)).toBe('other');
  });
});

describe('normalizeCardDetail', () => {
  test('separa normal y reverse y conserva precios de ambos mercados', () => {
    const result = normalizeCardDetail(furret);
    const byVariant = Object.fromEntries(
      result.printings.map((printing) => [printing.variant, printing])
    );

    expect(result.card.id).toBe('tcgdex:swsh3-136');
    expect(result.printings).toHaveLength(2);
    expect(byVariant.normal.label).toBe('Normal');
    expect(byVariant.reverse.label).toBe('Reversa');

    const normalCardmarket = byVariant.normal.quotes.find(
      (quote) => quote.market === 'cardmarket' && quote.metric === 'trend'
    );
    const normalTcgplayer = byVariant.normal.quotes.find(
      (quote) => quote.market === 'tcgplayer' && quote.metric === 'normal.marketPrice'
    );

    expect(normalCardmarket.value).toBeGreaterThan(0);
    expect(normalTcgplayer.value).toBeGreaterThan(0);
    expect(byVariant.normal.confidence).toBe('media');
  });

  test('conserva subtipo, sello y tamaño de las variantes vintage', () => {
    const result = normalizeCardDetail(charizard);

    const firstEdition = result.printings.find(
      (printing) => printing.stamp.includes('1ra Edición')
    );
    const shadowless = result.printings.find(
      (printing) => printing.subtype === 'sin sombra' && printing.stamp.length === 0
    );
    const unlimited = result.printings.find(
      (printing) => printing.subtype === 'ilimitado'
    );
    const copyright = result.printings.find((printing) =>
      printing.subtype.includes('Copyright')
    );

    expect(firstEdition).toBeTruthy();
    expect(firstEdition.variant).toBe('holo');
    expect(firstEdition.label).toContain('sin sombra');
    expect(shadowless).toBeTruthy();
    expect(firstEdition.stamp.join('|')).not.toBe(shadowless.stamp.join('|'));
    expect(unlimited).toBeTruthy();
    expect(copyright.quotes).toHaveLength(0);
    expect(copyright.confidence).toBe('baja');
  });

  test('usa la imagen inglesa como fallback y deja null si no existe', () => {
    const withFallback = normalizeCardDetail(charizard, {
      fallbackImage: { base: 'https://assets.tcgdex.net/en/base/base1/4', language: 'en' },
    });
    const withoutImage = normalizeCardDetail(energy);

    expect(withFallback.card.imageLow).toContain('/en/base/base1/4/low.webp');
    expect(withFallback.card.imageLang).toBe('en');
    expect(withoutImage.card.imageBase).toBeNull();
    expect(withoutImage.card.imageLow).toBeNull();
  });

  test('normaliza entrenadores sin tipos ni dexId', () => {
    const result = normalizeCardDetail(trainer);

    expect(result.card.category).toBe('Entrenador');
    expect(JSON.parse(result.card.types)).toEqual([]);
    expect(JSON.parse(result.card.dexId)).toEqual([]);
    expect(result.printings.length).toBeGreaterThan(0);
  });

  test('normaliza una carta con una sola variante holo', () => {
    const result = normalizeCardDetail(lugia);

    expect(result.printings).toHaveLength(1);
    expect(result.printings[0].variant).toBe('holo');
    expect(
      result.printings[0].quotes.some((quote) => quote.metric === 'holofoil.marketPrice')
    ).toBe(true);
  });
});
