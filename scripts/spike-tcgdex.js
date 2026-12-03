// Fase 0: validación de TCGdex para el módulo de cartas y precios.
// Uso: bun run scripts/spike-tcgdex.js
//
// Genera:
//   docs/fase-0/validacion.json
//   docs/fase-0/validacion.md
//
// No forma parte del runtime de la aplicación. Es un script de investigación.

import { mkdir, writeFile } from 'node:fs/promises';

const BASE = 'https://api.tcgdex.net/v2';
const OUT_DIR = new URL('../docs/fase-0/', import.meta.url);
const USER_AGENT = 'pokedex-cartas-spike/0.1 (+local)';
const PAUSE_MS = 350;

const TARGETS = [
  { id: 'base1-4', era: 'Vintage', note: 'Holo icónico de la Edición Básica' },
  { id: 'base1-58', era: 'Vintage', note: 'Común vintage muy buscada' },
  { id: 'base2-4', era: 'Vintage', note: 'Holo de Jungla' },
  { id: 'base3-4', era: 'Vintage', note: 'Holo de Fósil' },
  { id: 'swsh3-136', era: 'Espada y Escudo', note: 'Carta con normal y reverse' },
  { id: 'swsh12-138', era: 'Espada y Escudo', note: 'Lugia V' },
  { id: 'sv03-125', era: 'Escarlata y Púrpura', note: 'Charizard ex double rare' },
  { id: 'sv03-186', era: 'Escarlata y Púrpura', note: 'Entrenador / carta de apoyo' },
  { id: 'sv03-223', era: 'Escarlata y Púrpura', note: 'Charizard ex ilustración especial' },
  { id: 'sv08-238', era: 'Escarlata y Púrpura', note: 'Pikachu ex ilustración especial' },
  { id: 'svp-001', era: 'Promo', note: 'Promo de Escarlata y Púrpura' },
  { id: 'sve-001', era: 'Energía', note: 'Energía básica, posible caso sin precio' },
  { id: 'me02.5-057', era: 'Megaevolución', note: 'Set nuevo de 2026' },
];

const stats = {
  requests: 0,
  errors: 0,
  statuses: {},
  cacheControl: null,
  rateLimitHeaders: null,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, options = {}) {
  const started = performance.now();
  stats.requests += 1;

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT,
        ...(options.headers ?? {}),
      },
    });

    const elapsed = performance.now() - started;
    stats.statuses[response.status] = (stats.statuses[response.status] ?? 0) + 1;

    if (!response.ok) stats.errors += 1;

    if (!stats.cacheControl) {
      stats.cacheControl = response.headers.get('cache-control');
    }

    for (const [key, value] of response.headers.entries()) {
      if (key.startsWith('x-ratelimit') || key === 'retry-after') {
        stats.rateLimitHeaders ??= {};
        stats.rateLimitHeaders[key] = value;
      }
    }

    return { response, elapsed };
  } catch (error) {
    stats.errors += 1;
    return { error, elapsed: performance.now() - started };
  }
}

async function getJson(url) {
  let lastError;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { response, elapsed, error } = await request(url);

    if (error) {
      lastError = error;
      await sleep(1200 * (attempt + 1));
      continue;
    }

    const body = await response.text();
    let json;

    try {
      json = JSON.parse(body);
    } catch {
      json = null;
    }

    if (response.ok) {
      return { json, elapsed };
    }

    lastError = new Error(`HTTP ${response.status} en ${url}: ${body.slice(0, 180)}`);

    if (![429, 500, 502, 503, 504].includes(response.status)) {
      throw lastError;
    }

    await sleep(1200 * (attempt + 1));
  }

  throw lastError;
}

function numericMetrics(source) {
  if (!source) return {};

  return Object.fromEntries(
    Object.entries(source).filter(([, value]) => typeof value === 'number')
  );
}

function summarizeCardmarket(pricing) {
  if (!pricing) return null;

  return {
    idProduct: pricing.idProduct ?? null,
    unit: pricing.unit ?? null,
    updated: pricing.updated ?? null,
    metrics: numericMetrics(pricing),
  };
}

function summarizeTcgplayer(pricing) {
  if (!pricing) return null;

  const groups = {};

  for (const [key, value] of Object.entries(pricing)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const metrics = numericMetrics(value);
      if (Object.keys(metrics).length > 0) {
        groups[key] = {
          productId: value.productId ?? null,
          metrics,
        };
      }
    }
  }

  return {
    unit: pricing.unit ?? null,
    updated: pricing.updated ?? null,
    groups,
  };
}

function stripUpdated(value) {
  if (Array.isArray(value)) return value.map(stripUpdated);
  if (!value || typeof value !== 'object') return value;

  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === 'updated') continue;
    result[key] = stripUpdated(child);
  }
  return result;
}

function idSignature(card) {
  return {
    cardmarket: card.pricing?.cardmarket?.idProduct ?? null,
    tcgplayer: card.pricing?.tcgplayer?.normal?.productId ?? null,
    detailed: (card.variants_detailed ?? []).map((variant) => ({
      cardmarket: variant.thirdParty?.cardmarket ?? null,
      tcgplayer: variant.thirdParty?.tcgplayer ?? null,
    })),
  };
}

function extractCard(raw) {
  const detailed = (raw.variants_detailed ?? []).map((variant) => ({
    type: variant.type ?? null,
    subtype: variant.subtype ?? null,
    stamp: variant.stamp ?? [],
    size: variant.size ?? null,
    variantId: variant.variantId ?? null,
    cardmarketId: variant.thirdParty?.cardmarket ?? null,
    tcgplayerId: variant.thirdParty?.tcgplayer ?? null,
    hasPricing: Boolean(variant.pricing),
    cardmarket: summarizeCardmarket(variant.pricing?.cardmarket),
    tcgplayer: summarizeTcgplayer(variant.pricing?.tcgplayer),
  }));

  return {
    id: raw.id,
    name: raw.name,
    setId: raw.set?.id ?? null,
    setName: raw.set?.name ?? null,
    localId: raw.localId ?? null,
    rarity: raw.rarity ?? null,
    category: raw.category ?? null,
    types: raw.types ?? [],
    hp: raw.hp ?? null,
    dexId: raw.dexId ?? [],
    variants: raw.variants ?? null,
    variantsDetailed: detailed,
    hasPricing: Boolean(raw.pricing),
    pricing: {
      cardmarket: summarizeCardmarket(raw.pricing?.cardmarket),
      tcgplayer: summarizeTcgplayer(raw.pricing?.tcgplayer),
    },
    imageBase: raw.image ?? null,
    updated: raw.updated ?? null,
  };
}

async function checkImage(url) {
  let last = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { response, elapsed, error } = await request(url, { method: 'HEAD' });

    if (error) {
      last = { ok: false, url, error: String(error), elapsed };
      await sleep(400 * (attempt + 1));
      continue;
    }

    if (response.ok) {
      return {
        ok: true,
        url,
        status: response.status,
        contentType: response.headers.get('content-type'),
        contentLength: response.headers.get('content-length'),
        elapsed,
      };
    }

    last = {
      ok: false,
      url,
      status: response.status,
      contentType: response.headers.get('content-type'),
      contentLength: response.headers.get('content-length'),
      elapsed,
    };

    if ([403, 405, 503].includes(response.status)) {
      const fallback = await request(url, { headers: { range: 'bytes=0-0' } });
      if (fallback.response?.ok) {
        return {
          ok: true,
          url,
          status: fallback.response.status,
          contentType: fallback.response.headers.get('content-type'),
          contentLength: fallback.response.headers.get('content-length'),
          elapsed: fallback.elapsed,
        };
      }
    }

    if (response.status === 503) {
      const fallback = await request(url);
      if (fallback.response?.ok) {
        return {
          ok: true,
          url,
          status: fallback.response.status,
          contentType: fallback.response.headers.get('content-type'),
          contentLength: fallback.response.headers.get('content-length'),
          elapsed: fallback.elapsed,
        };
      }
    }

    if (![429, 503].includes(response.status)) break;

    await sleep(900 * (attempt + 1));
  }

  return last;
}

function formatMoney(value, currency) {
  if (value == null || Number.isNaN(value)) return '—';

  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function variantList(card) {
  const labels = [];

  if (card.variants?.normal) labels.push('normal');
  if (card.variants?.reverse) labels.push('reverse');
  if (card.variants?.holo) labels.push('holo');
  if (card.variants?.firstEdition) labels.push('1.ª ed.');

  if (labels.length === 0) {
    for (const variant of card.variantsDetailed) {
      if (variant.type && !labels.includes(variant.type)) labels.push(variant.type);
    }
  }

  return labels.join(', ') || '—';
}

function uniqueIds(values) {
  return [...new Set(values.filter((value) => value != null))];
}

function cardmarketSample(card) {
  const direct = card.pricing?.cardmarket?.metrics ?? {};
  return (
    direct.trend ??
    direct['trend-holo'] ??
    direct.avg ??
    direct['avg-holo'] ??
    null
  );
}

function tcgplayerSample(card) {
  const groups = card.pricing?.tcgplayer?.groups ?? {};

  for (const key of ['normal', 'reverse-holofoil', 'holofoil', 'reverse']) {
    const value = groups[key]?.metrics?.marketPrice;
    if (value != null) return value;
  }

  for (const group of Object.values(groups)) {
    if (group.metrics?.marketPrice != null) return group.metrics.marketPrice;
  }

  return null;
}

function latestUpdate(card) {
  const dates = [
    card.pricing?.cardmarket?.updated,
    card.pricing?.tcgplayer?.updated,
  ].filter(Boolean);

  if (dates.length === 0) return null;

  return dates.sort().at(-1);
}

function hoursSince(iso) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.round((ms / 3_600_000) * 10) / 10;
}

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index];
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  console.log('Fase 0: validación de TCGdex');
  console.log(`Cartas objetivo: ${TARGETS.length}`);

  const sets = await getJson(`${BASE}/es/sets`);
  console.log(`Sets disponibles: ${sets.json.length}`);

  const results = [];

  for (const target of TARGETS) {
    await sleep(PAUSE_MS);
    console.log(`- ${target.id} ...`);

    try {
      const es = await getJson(`${BASE}/es/cards/${target.id}`);
      await sleep(PAUSE_MS);
      const en = await getJson(`${BASE}/en/cards/${target.id}`);

      const esCard = extractCard(es.json);
      const enCard = extractCard(en.json);

      const esIds = JSON.stringify(idSignature(es.json));
      const enIds = JSON.stringify(idSignature(en.json));
      const esPricing = JSON.stringify(stripUpdated(es.json.pricing ?? null));
      const enPricing = JSON.stringify(stripUpdated(en.json.pricing ?? null));
      const esDetailedPricing = JSON.stringify(
        stripUpdated(
          esCard.variantsDetailed.map((variant) => ({
            cardmarket: variant.cardmarket,
            tcgplayer: variant.tcgplayer,
          }))
        )
      );
      const enDetailedPricing = JSON.stringify(
        stripUpdated(
          enCard.variantsDetailed.map((variant) => ({
            cardmarket: variant.cardmarket,
            tcgplayer: variant.tcgplayer,
          }))
        )
      );

      const imageBase = esCard.imageBase ?? enCard.imageBase;
      const imageLanguage = esCard.imageBase ? 'es' : enCard.imageBase ? 'en' : null;
      const low = imageBase
        ? await checkImage(`${imageBase}/low.webp`)
        : { ok: false, status: 'sin-imagen', url: null };
      await sleep(PAUSE_MS);
      const high = imageBase
        ? await checkImage(`${imageBase}/high.webp`)
        : { ok: false, status: 'sin-imagen', url: null };

      const cardmarketIds = uniqueIds(
        esCard.variantsDetailed.map((variant) => variant.cardmarketId)
      );
      const tcgplayerIds = uniqueIds(
        esCard.variantsDetailed.map((variant) => variant.tcgplayerId)
      );
      const cardmarketRows = esCard.variantsDetailed.filter(
        (variant) => variant.cardmarketId != null
      );
      const tcgplayerRows = esCard.variantsDetailed.filter(
        (variant) => variant.tcgplayerId != null
      );
      const detailedWithPricing = esCard.variantsDetailed.filter(
        (variant) => variant.hasPricing
      ).length;

      results.push({
        target,
        ok: true,
        es: esCard,
        en: {
          name: enCard.name,
          hasPricing: enCard.hasPricing,
          pricing: enCard.pricing,
          variantsDetailed: enCard.variantsDetailed,
          imageBase: enCard.imageBase,
        },
        comparison: {
          sameIds: esIds === enIds,
          sameValues: esPricing === enPricing,
          sameDetailedValues: esDetailedPricing === enDetailedPricing,
          esIds: JSON.parse(esIds),
          enIds: JSON.parse(enIds),
        },
        variantAudit: {
          cardmarketIds,
          tcgplayerIds,
          sharedCardmarketId: cardmarketIds.length < cardmarketRows.length,
          sharedTcgplayerId: tcgplayerIds.length < tcgplayerRows.length,
          detailedCount: esCard.variantsDetailed.length,
          detailedWithPricing,
        },
        images: { base: imageBase, language: imageLanguage, low, high },
        latency: {
          es: Math.round(es.elapsed),
          en: Math.round(en.elapsed),
        },
      });
    } catch (error) {
      results.push({
        target,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Tanda de latencia: 30 peticiones secuenciales con pausa.
  const batchUrls = [
    `${BASE}/es/sets`,
    `${BASE}/es/sets/base1`,
    `${BASE}/es/sets/swsh12`,
    `${BASE}/es/sets/sv03`,
    `${BASE}/es/cards/base1-4`,
    `${BASE}/es/cards/swsh3-136`,
    `${BASE}/es/cards/sv03-125`,
    `${BASE}/es/cards/sv08-238`,
    `${BASE}/en/cards/base1-4`,
    `${BASE}/en/cards/sv03-125`,
  ];

  const batch = [];

  for (let index = 0; index < 15; index += 1) {
    const url = batchUrls[index % batchUrls.length];
    let response;
    let elapsed = 0;
    let error = null;
    let attempts = 0;

    while (attempts < 3) {
      attempts += 1;
      ({ response, elapsed, error } = await request(url));

      if (response?.status !== 503) break;
      await sleep(1800 * attempts);
    }

    batch.push({
      url,
      status: response?.status ?? null,
      elapsed: Math.round(elapsed),
      attempts,
      error: error ? String(error) : null,
    });

    await sleep(350);
  }

  const successfulBatch = batch.filter((item) => item.status === 200);
  const latencies = successfulBatch.map((item) => item.elapsed);
  const latency = {
    count: successfulBatch.length,
    attempts: batch.length,
    min: Math.min(...latencies),
    avg: Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length),
    median: percentile(latencies, 50),
    p95: percentile(latencies, 95),
    max: Math.max(...latencies),
    errors: batch.filter((item) => item.status !== 200).length,
    recovered503: batch.filter((item) => item.attempts > 1 && item.status === 200).length,
  };

  const report = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    setsAvailable: sets.json.length,
    targets: TARGETS.length,
    results,
    batch: {
      latency,
      statuses: batch.reduce((acc, item) => {
        const key = String(item.status ?? 'error');
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {}),
    },
    globalStats: stats,
  };

  const jsonUrl = new URL('validacion.json', OUT_DIR);
  await writeFile(jsonUrl, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  const withPricing = results.filter((item) => item.ok && item.es.hasPricing);
  const sameIds = results.filter((item) => item.ok && item.comparison.sameIds);
  const sameValues = results.filter((item) => item.ok && item.comparison.sameValues);
  const sameDetailedValues = results.filter(
    (item) => item.ok && item.comparison.sameDetailedValues
  );
  const sharedCardmarket = results.filter(
    (item) => item.ok && item.variantAudit.sharedCardmarketId
  );
  const sharedTcgplayer = results.filter(
    (item) => item.ok && item.variantAudit.sharedTcgplayerId
  );
  const withImage = results.filter((item) => item.ok && item.images.language);
  const withoutImage = results.filter((item) => item.ok && !item.images.language);
  const imageFallback = results.filter(
    (item) => item.ok && item.images.language === 'en'
  );
  const imageLowOk = results.filter((item) => item.ok && item.images.low?.ok);
  const imageHighOk = results.filter((item) => item.ok && item.images.high?.ok);
  const detailedVariants = results
    .filter((item) => item.ok)
    .flatMap((item) => item.es.variantsDetailed.map((variant) => ({ ...variant, card: item.es })));
  const detailedWithPricing = detailedVariants.filter((variant) => variant.hasPricing).length;

  const lines = [];
  lines.push('# Fase 0 — Validación de TCGdex');
  lines.push('');
  lines.push(`Generado: ${report.generatedAt}`);
  lines.push(`Endpoint base: \`${BASE}\``);
  lines.push(`Sets disponibles: **${report.setsAvailable}**`);
  lines.push(`Cartas analizadas: **${results.length}**`);
  lines.push('');
  lines.push('## Tabla de cartas');
  lines.push('');
  lines.push('| Carta | Set | Era | Variantes | Cardmarket | TCGplayer | Actualizado | Imagen |');
  lines.push('|---|---|---|---|---|---|---|---|');

  for (const item of results) {
    if (!item.ok) {
      lines.push(
        `| \`${item.target.id}\` | — | ${item.target.era} | — | — | — | — | ERROR: ${item.error} |`
      );
      continue;
    }

    const card = item.es;
    const cmIds = item.variantAudit.cardmarketIds;
    const tcgIds = item.variantAudit.tcgplayerIds;
    const cmLabel = cmIds.length > 0 ? cmIds.join(', ') : '—';
    const tcgLabel = tcgIds.length > 0 ? tcgIds.join(', ') : '—';
    const updated = latestUpdate(card);
    const imageOk = item.images.low?.ok && item.images.high?.ok;
    const imageLabel = !item.images.language
      ? 'sin imagen'
      : imageOk
        ? item.images.language === 'en'
          ? 'OK (en)'
          : 'OK'
        : `low: ${item.images.low?.status ?? '—'} / high: ${item.images.high?.status ?? '—'}`;

    lines.push(
      `| **${card.name}** \`${card.id}\` | ${card.setName ?? '—'} | ${item.target.era} | ${variantList(card)} | ${formatMoney(cardmarketSample(card), 'EUR')} (${cmLabel}) | ${formatMoney(tcgplayerSample(card), 'USD')} (${tcgLabel}) | ${updated ? `${hoursSince(updated)} h` : '—'} | ${imageLabel} |`
    );
  }

  lines.push('');
  lines.push('## Variantes detalladas (vintage y energía)');
  lines.push('');
  lines.push('| Carta | Tipo | Subtipo | Sello | Tamaño | Cardmarket | TCGplayer | ¿Precio? |');
  lines.push('|---|---|---|---|---|---|---|---|');

  for (const item of results) {
    if (!item.ok) continue;
    if (item.target.era !== 'Vintage' && item.target.era !== 'Energía') continue;

    for (const variant of item.es.variantsDetailed) {
      lines.push(
        `| \`${item.es.id}\` | ${variant.type ?? '—'} | ${variant.subtype ?? '—'} | ${variant.stamp?.join(', ') || '—'} | ${variant.size ?? '—'} | ${variant.cardmarketId ?? '—'} | ${variant.tcgplayerId ?? '—'} | ${variant.hasPricing ? 'sí' : 'no'} |`
      );
    }
  }

  lines.push('');
  lines.push('## Hallazgos');
  lines.push('');
  lines.push(
    `- Cartas con bloque \`pricing\`: **${withPricing.length}/${results.length}**.`
  );
  lines.push(
    `- Mismos IDs de mercado en ES y EN: **${sameIds.length}/${results.length}** cartas.`
  );
  lines.push(
    `- Mismos valores de precio en ES y EN (ignorando \`updated\`): **${sameValues.length}/${results.length}** cartas.`
  );
  lines.push(
    `- Mismos valores por variante detallada en ES y EN: **${sameDetailedValues.length}/${results.length}** cartas.`
  );
  lines.push(
    `- Cardmarket comparte \`idProduct\` entre variantes: **${sharedCardmarket.length}** cartas.`
  );
  lines.push(
    `- TCGplayer comparte \`productId\` entre variantes: **${sharedTcgplayer.length}** cartas.`
  );
  lines.push(
    `- Variantes detalladas totales: **${detailedVariants.length}**; con bloque de precio: **${detailedWithPricing}**.`
  );
  lines.push(
    `- Cartas con imagen: **${withImage.length}/${results.length}**; sin imagen: **${withoutImage.length}**.`
  );
  lines.push(
    `- Imágenes tomadas del catálogo inglés por falta de imagen en español: **${imageFallback.length}**.`
  );
  lines.push(
    `- Imágenes \`low\`: **${imageLowOk.length}/${results.length}** OK. Imágenes \`high\`: **${imageHighOk.length}/${results.length}** OK.`
  );
  lines.push('');
  lines.push('### Casos sin precio o con incidencias');
  lines.push('');

  const missing = results.filter((item) => !item.ok || !item.es.hasPricing);
  if (missing.length === 0) {
    lines.push('- Ninguno.');
  } else {
    for (const item of missing) {
      lines.push(
        `- \`${item.target.id}\` (${item.target.era}): ${item.ok ? 'sin bloque de precios' : item.error}`
      );
    }
  }

  lines.push('');
  lines.push('### Cartas sin imagen');
  lines.push('');

  if (withoutImage.length === 0) {
    lines.push('- Ninguna.');
  } else {
    for (const item of withoutImage) {
      lines.push(
        `- \`${item.es.id}\` **${item.es.name}** (${item.target.era}): no hay imagen disponible en ningún idioma.`
      );
    }
  }

  lines.push('');
  lines.push('### Latencia');
  lines.push('');
  lines.push(`- Peticiones exitosas medidas: ${latency.count} de ${latency.attempts} intentos`);
  lines.push(`- Mínima: ${latency.min} ms`);
  lines.push(`- Media: ${latency.avg} ms`);
  lines.push(`- Mediana: ${latency.median} ms`);
  lines.push(`- P95: ${latency.p95} ms`);
  lines.push(`- Máxima: ${latency.max} ms`);
  lines.push(`- Fallos finales en la tanda: ${latency.errors}`);
  lines.push(
    `- Respuestas 503 recuperadas con reintentos en la tanda: ${latency.recovered503}`
  );
  lines.push(
    `- Respuestas 503 totales durante el spike: ${stats.statuses[503] ?? 0}`
  );
  lines.push(
    `- \`Cache-Control\`: ${stats.cacheControl ?? 'no presente'}`
  );
  lines.push(
    `- Cabeceras de rate limit: ${stats.rateLimitHeaders ? JSON.stringify(stats.rateLimitHeaders) : 'no presentes'}`
  );
  lines.push('');
  lines.push('## Decisiones para la v1');
  lines.push('');
  lines.push(
    '- **Base del precio:** `market_default`. Los precios se muestran como referencia de mercado, no como precio específico de una carta en español.'
  );
  lines.push(
    '- **Identidad de variante:** no basta con normal/reverse/holo. En vintage hay que guardar `subtype`, `stamp` y `size` (por ejemplo, sin sombra + 1.ª edición).'
  );
  lines.push(
    '- **Métrica principal:** Cardmarket `trend` en EUR; TCGplayer `marketPrice` en USD.'
  );
  lines.push(
    '- **Condición base:** Near Mint (NM). Se indicará en la ficha.'
  );
  lines.push(
    '- **IDs de mercado:** el `idProduct` de Cardmarket es a nivel de carta/producto; la variante se deduce de las métricas. En TCGplayer, el `productId` puede ser de grupo y el precio específico vive dentro de `normal`, `reverse-holofoil` u `holofoil`.'
  );
  lines.push(
    '- **Variantes:** se mostrarán por separado. Si una variante no tiene precio propio, se indicará “sin datos” en lugar de reutilizar el precio de otra.'
  );
  lines.push(
    '- **Monedas:** no se convierten en v1. Cada mercado muestra su moneda nativa.'
  );
  lines.push(
    '- **Historial:** se construye con observaciones propias; los agregados 1/7/30 días son referencias, no una serie diaria.'
  );
  lines.push(
    '- **Imágenes:** si falta la imagen en español, se usa la imagen inglesa del mismo ID. Si no existe en ningún idioma, se usa un placeholder.'
  );
  lines.push('');
  lines.push('## Próximo paso');
  lines.push('');
  lines.push('Escribir el ADR con estas conclusiones y pasar a la Fase 1.');
  lines.push('');

  const mdUrl = new URL('validacion.md', OUT_DIR);
  await writeFile(mdUrl, `${lines.join('\n')}\n`, 'utf8');

  console.log('');
  console.log(`JSON: ${jsonUrl.pathname}`);
  console.log(`Markdown: ${mdUrl.pathname}`);
  console.log(`Con pricing: ${withPricing.length}/${results.length}`);
  console.log(`Mismos IDs ES/EN: ${sameIds.length}/${results.length}`);
  console.log(`Latencia media: ${latency.avg} ms, P95: ${latency.p95} ms`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
