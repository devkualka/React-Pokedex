const VARIANT_ORDER = {
  normal: 0,
  holo: 1,
  reverse: 2,
  firstEdition: 3,
  other: 4,
};

const TCG_PREFIX = {
  normal: ['normal.', 'non-holo.'],
  reverse: ['reverse-holofoil.', 'reverse-holo.', 'reverse.'],
  holo: ['holofoil.', 'holo.'],
  firstEdition: ['holofoil.', 'holo.', 'normal.'],
};

function metricQuote(metrics, names) {
  for (const name of names) {
    if (metrics[name]) return metrics[name];
  }
  return null;
}

function latestTimestamp(quotes) {
  return quotes.map((quote) => quote.source_updated_at).filter(Boolean).sort().at(-1) ?? null;
}

export function summarizePrices(printing, quotes) {
  if (!printing) return null;

  const metrics = Object.fromEntries(quotes.map((quote) => [quote.metric, quote]));
  const cardmarketQuotes = quotes.filter((quote) => quote.market === 'cardmarket');
  const tcgplayerQuotes = quotes.filter((quote) => quote.market === 'tcgplayer');

  const cardmarketTrend = metricQuote(metrics, ['trend', 'avg', 'trend-holo', 'avg-holo']);
  const cardmarketLow = metricQuote(metrics, ['low', 'low-holo']);
  const cardmarketAvg7 = metricQuote(metrics, ['avg7', 'avg7-holo']);
  const cardmarketAvg30 = metricQuote(metrics, ['avg30', 'avg30-holo']);

  const cardmarket =
    cardmarketTrend || cardmarketLow
      ? {
          market: 'cardmarket',
          currency: cardmarketTrend?.currency ?? cardmarketLow?.currency ?? 'EUR',
          condition: 'NM',
          trend: cardmarketTrend?.value ?? null,
          low: cardmarketLow?.value ?? null,
          avg7: cardmarketAvg7?.value ?? null,
          avg30: cardmarketAvg30?.value ?? null,
          updatedAt: latestTimestamp(cardmarketQuotes),
        }
      : null;

  const preferredPrefixes = TCG_PREFIX[printing.variant] ?? [];
  let tcgMarket = null;

  for (const prefix of preferredPrefixes) {
    const quote = metrics[`${prefix}marketPrice`];
    if (quote) {
      tcgMarket = quote;
      break;
    }
  }

  if (!tcgMarket) {
    tcgMarket = tcgplayerQuotes.find((quote) => quote.metric.endsWith('.marketPrice')) ?? null;
  }

  const tcgPrefix = tcgMarket?.metric.slice(0, -'.marketPrice'.length) ?? null;

  const tcgplayer = tcgMarket
    ? {
        market: 'tcgplayer',
        currency: tcgMarket.currency ?? 'USD',
        condition: 'NM',
        marketPrice: tcgMarket.value ?? null,
        lowPrice: tcgPrefix ? metrics[`${tcgPrefix}.lowPrice`]?.value ?? null : null,
        midPrice: tcgPrefix ? metrics[`${tcgPrefix}.midPrice`]?.value ?? null : null,
        highPrice: tcgPrefix ? metrics[`${tcgPrefix}.highPrice`]?.value ?? null : null,
        updatedAt: latestTimestamp(tcgplayerQuotes),
      }
    : null;

  const updatedAt = [cardmarket?.updatedAt, tcgplayer?.updatedAt]
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;

  return {
    cardmarket,
    tcgplayer,
    updatedAt,
    status: priceStatus(updatedAt),
  };
}

export function priceStatus(updatedAt) {
  if (!updatedAt) return 'missing';

  const ageMs = Date.now() - new Date(updatedAt).getTime();
  const hours = ageMs / 3_600_000;

  if (hours < 24) return 'fresh';
  if (hours < 24 * 7) return 'stale';
  return 'old';
}

export function sortPrintings(printings) {
  return [...printings].sort((a, b) => {
    const orderA = VARIANT_ORDER[a.variant] ?? 9;
    const orderB = VARIANT_ORDER[b.variant] ?? 9;
    if (orderA !== orderB) return orderA - orderB;
    return a.id - b.id;
  });
}

export function defaultPrinting(printings, quotesByPrinting) {
  if (printings.length === 0) return null;

  const sorted = sortPrintings(printings);
  const withPrices = sorted.find((printing) => (quotesByPrinting.get(printing.id) ?? []).length > 0);

  return withPrices ?? sorted[0];
}
