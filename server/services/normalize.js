const VARIANT_LABELS = {
  normal: 'Normal',
  reverse: 'Reversa',
  holo: 'Holo',
  firstEdition: '1.ª edición',
  other: 'Otra',
};

const VARIANT_ALIASES = {
  normal: 'normal',
  basico: 'normal',
  basic: 'normal',
  comun: 'normal',
  common: 'normal',
  reverse: 'reverse',
  reversa: 'reverse',
  'reverse-holofoil': 'reverse',
  'reverse-holo': 'reverse',
  holo: 'holo',
  holofoil: 'holo',
  holografica: 'holo',
  'primera-edicion': 'firstEdition',
  'first-edition': 'firstEdition',
  firstedition: 'firstEdition',
};

const TCG_GROUP_BY_VARIANT = {
  normal: ['normal', 'non-holo'],
  reverse: ['reverse-holofoil', 'reverse-holo', 'reverse'],
  holo: ['holofoil', 'holo'],
  firstEdition: ['holofoil', 'holo', 'normal'],
};

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function canonicalCardId(id) {
  return String(id).startsWith('tcgdex:') ? String(id) : `tcgdex:${id}`;
}

export function normalizeVariant(type) {
  const key = normalizeText(type).replace(/\s+/g, '-');
  return VARIANT_ALIASES[key] ?? 'other';
}

function normalizeSize(size) {
  const value = String(size ?? '').trim();
  const key = normalizeText(value);
  return key === 'estandar' || key === 'standard' ? '' : value;
}

function normalizeStamp(stamp) {
  if (Array.isArray(stamp)) {
    return stamp.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof stamp === 'string') {
    return stamp.trim() ? [stamp.trim()] : [];
  }

  return [];
}

function buildLabel({ variant, subtype, stamp, size }) {
  const parts = [VARIANT_LABELS[variant] ?? VARIANT_LABELS.other];

  if (subtype) parts.push(subtype);
  if (stamp.length > 0) parts.push(stamp.join(', '));
  if (size) parts.push(size);

  return parts.join(' · ');
}

function safeJson(value) {
  if (value == null) return null;
  return JSON.stringify(value);
}

export function normalizeSet(raw) {
  const { cards, ...setData } = raw ?? {};

  return {
    id: raw?.id ?? null,
    serieId: raw?.serie?.id ?? null,
    serieName: raw?.serie?.name ?? null,
    name: raw?.name ?? raw?.id ?? '',
    releaseDate: raw?.releaseDate ?? null,
    cardCountOfficial: raw?.cardCount?.official ?? null,
    cardCountTotal: raw?.cardCount?.total ?? null,
    logo: raw?.logo ?? null,
    symbol: raw?.symbol ?? null,
    legalStandard: raw?.legal?.standard ? 1 : 0,
    legalExpanded: raw?.legal?.expanded ? 1 : 0,
    rawJson: safeJson(setData),
  };
}

export function normalizeCardSummary(raw, { setId = null } = {}) {
  const imageBase = raw?.image ?? null;

  return {
    id: canonicalCardId(raw?.id),
    setId: raw?.set?.id ?? setId,
    localId: String(raw?.localId ?? ''),
    name: raw?.name ?? '',
    imageBase,
    imageLow: imageBase ? `${imageBase}/low.webp` : null,
    imageHigh: imageBase ? `${imageBase}/high.webp` : null,
    imageLang: imageBase ? 'es' : null,
    updatedAt: raw?.updated ?? null,
  };
}

export function normalizeCardDetail(raw, { language = 'es', fallbackImage = null } = {}) {
  const imageBase = raw?.image ?? fallbackImage?.base ?? null;
  const imageLang = raw?.image ? language : fallbackImage?.base ? fallbackImage.language : null;
  const id = canonicalCardId(raw?.id);

  const card = {
    id,
    setId: raw?.set?.id ?? null,
    localId: String(raw?.localId ?? ''),
    name: raw?.name ?? '',
    category: raw?.category ?? null,
    rarity: raw?.rarity ?? null,
    types: safeJson(raw?.types ?? []),
    hp: raw?.hp ?? null,
    stage: raw?.stage ?? null,
    dexId: safeJson(Array.isArray(raw?.dexId) ? raw.dexId : raw?.dexId != null ? [raw.dexId] : []),
    regulationMark: raw?.regulationMark ?? null,
    illustrator: raw?.illustrator ?? null,
    legalStandard: raw?.legal?.standard ? 1 : 0,
    legalExpanded: raw?.legal?.expanded ? 1 : 0,
    imageBase,
    imageLow: imageBase ? `${imageBase}/low.webp` : null,
    imageHigh: imageBase ? `${imageBase}/high.webp` : null,
    imageLang,
    rawJson: safeJson(raw),
    updatedAt: raw?.updated ?? new Date().toISOString(),
  };

  const printings = normalizePrintings(raw, id, language);

  return { card, printings };
}

function selectTcgGroup(tcgplayer, variant) {
  if (!tcgplayer) return null;

  const preferred = TCG_GROUP_BY_VARIANT[variant] ?? [];
  const candidates = [...preferred, ...Object.keys(tcgplayer)];

  for (const key of candidates) {
    const group = tcgplayer[key];
    if (group && typeof group === 'object' && !Array.isArray(group)) {
      const hasMetric = Object.entries(group).some(
        ([metric, value]) => metric !== 'productId' && typeof value === 'number'
      );
      if (hasMetric) return { key, group };
    }
  }

  return null;
}

function normalizeQuotes(pricing, variant, fallbackUpdatedAt) {
  if (!pricing) return [];

  const quotes = [];
  const seen = new Set();

  const push = (market, currency, metric, value, updatedAt) => {
    if (!Number.isFinite(value)) return;

    const key = `${market}:${metric}`;
    if (seen.has(key)) return;
    seen.add(key);

    quotes.push({
      market,
      currency,
      metric,
      value,
      sourceUpdatedAt: updatedAt ?? fallbackUpdatedAt ?? new Date().toISOString(),
    });
  };

  const cardmarket = pricing.cardmarket;
  if (cardmarket) {
    const updatedAt = cardmarket.updated ?? fallbackUpdatedAt;
    const currency = cardmarket.unit ?? 'EUR';

    for (const [metric, value] of Object.entries(cardmarket)) {
      if (['updated', 'unit', 'idProduct'].includes(metric)) continue;
      if (typeof value === 'number') push('cardmarket', currency, metric, value, updatedAt);
    }
  }

  const tcgplayer = pricing.tcgplayer;
  if (tcgplayer) {
    const updatedAt = tcgplayer.updated ?? fallbackUpdatedAt;
    const currency = tcgplayer.unit ?? 'USD';
    const selected = selectTcgGroup(tcgplayer, variant);

    if (selected) {
      for (const [metric, value] of Object.entries(selected.group)) {
        if (metric === 'productId') continue;
        if (typeof value === 'number') {
          push('tcgplayer', currency, `${selected.key}.${metric}`, value, updatedAt);
        }
      }
    }
  }

  return quotes;
}

export function normalizePrintings(raw, cardId, language = 'es') {
  const detailed = Array.isArray(raw?.variants_detailed) ? raw.variants_detailed : [];
  const entries = new Map();

  const addEntry = (entry) => {
    const key = [
      entry.variant,
      entry.subtype,
      entry.stamp.join('|'),
      entry.size,
    ].join('::');

    const previous = entries.get(key);

    if (!previous) {
      entries.set(key, entry);
      return;
    }

    // Si una variante aparece duplicada, conservar la que tenga precios.
    if (!previous.hasPricing && entry.hasPricing) {
      entries.set(key, { ...previous, ...entry, refs: mergeRefs(previous.refs, entry.refs) });
    } else {
      previous.refs = mergeRefs(previous.refs, entry.refs);
    }
  };

  for (const variant of detailed) {
    const normalizedVariant = normalizeVariant(variant?.type);
    const subtype = String(variant?.subtype ?? '').trim();
    const stamp = normalizeStamp(variant?.stamp);
    const size = normalizeSize(variant?.size);
    const pricing = variant?.pricing ?? null;
    const cardmarketId = variant?.thirdParty?.cardmarket ?? null;
    const tcgplayerId = variant?.thirdParty?.tcgplayer ?? null;

    addEntry({
      cardId,
      language,
      variant: normalizedVariant,
      subtype,
      stamp,
      size,
      label: buildLabel({
        variant: normalizedVariant,
        subtype,
        stamp,
        size,
      }),
      priceBasis: 'market_default',
      hasPricing: Boolean(pricing),
      cardmarketId: cardmarketId != null ? String(cardmarketId) : null,
      tcgplayerId: tcgplayerId != null ? String(tcgplayerId) : null,
      refs: buildRefs(cardmarketId, tcgplayerId),
      quotes: normalizeQuotes(pricing, normalizedVariant, raw?.updated),
      rawJson: safeJson(variant),
    });
  }

  if (entries.size === 0) {
    const variants = raw?.variants ?? {};
    const fallback = [];

    if (variants.normal) fallback.push({ variant: 'normal', stamp: [] });
    if (variants.reverse) fallback.push({ variant: 'reverse', stamp: [] });
    if (variants.holo) fallback.push({ variant: 'holo', stamp: [] });
    if (fallback.length === 0 && variants.firstEdition) {
      fallback.push({ variant: 'holo', stamp: ['1ra Edición'] });
    }

    for (const item of fallback) {
      const stamp = item.stamp;
      const pricing = raw?.pricing ?? null;
      const cardmarketId = raw?.pricing?.cardmarket?.idProduct ?? null;
      const tcgGroup = selectTcgGroup(raw?.pricing?.tcgplayer, item.variant);
      const tcgplayerId = tcgGroup?.group?.productId ?? null;

      addEntry({
        cardId,
        language,
        variant: item.variant,
        subtype: '',
        stamp,
        size: '',
        label: buildLabel({ variant: item.variant, subtype: '', stamp, size: '' }),
        priceBasis: 'market_default',
        hasPricing: Boolean(pricing),
        cardmarketId: cardmarketId != null ? String(cardmarketId) : null,
        tcgplayerId: tcgplayerId != null ? String(tcgplayerId) : null,
        refs: buildRefs(cardmarketId, tcgplayerId),
        quotes: normalizeQuotes(pricing, item.variant, raw?.updated),
        rawJson: null,
      });
    }
  }

  const cardmarketFrequency = frequency(
    [...entries.values()].map((entry) => entry.cardmarketId).filter(Boolean)
  );
  const tcgplayerFrequency = frequency(
    [...entries.values()].map((entry) => entry.tcgplayerId).filter(Boolean)
  );

  return [...entries.values()].map((entry) => {
    let confidence = 'baja';

    if (entry.hasPricing) {
      const cardmarketUnique =
        !entry.cardmarketId || cardmarketFrequency.get(entry.cardmarketId) === 1;
      const tcgplayerUnique =
        !entry.tcgplayerId || tcgplayerFrequency.get(entry.tcgplayerId) === 1;

      confidence =
        entry.cardmarketId && entry.tcgplayerId && cardmarketUnique && tcgplayerUnique
          ? 'alta'
          : 'media';
    }

    return {
      ...entry,
      confidence,
      refs: entry.refs.map((ref) => ({ ...ref, confidence })),
    };
  });
}

function buildRefs(cardmarketId, tcgplayerId) {
  const refs = [];

  if (cardmarketId != null) {
    refs.push({
      provider: 'cardmarket',
      providerId: String(cardmarketId),
      confidence: 'media',
    });
  }

  if (tcgplayerId != null) {
    refs.push({
      provider: 'tcgplayer',
      providerId: String(tcgplayerId),
      confidence: 'media',
    });
  }

  return refs;
}

function mergeRefs(previous, next) {
  const merged = new Map();

  for (const ref of [...(previous ?? []), ...(next ?? [])]) {
    merged.set(`${ref.provider}:${ref.providerId}`, ref);
  }

  return [...merged.values()];
}

function frequency(values) {
  const counts = new Map();

  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return counts;
}

export function summarizeCard(card, printings, latestQuotes) {
  return {
    ...card,
    types: parseJson(card.types, []),
    dexId: parseJson(card.dexId, []),
    printings: printings.map((printing) => ({
      ...printing,
      quotes: latestQuotes.filter((quote) => quote.printing_id === printing.id),
    })),
  };
}

export function parseJson(value, fallback) {
  if (value == null) return fallback;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}
