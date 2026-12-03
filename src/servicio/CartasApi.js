const API_URL = '/api';

export const POR_PAGINA_CARTAS = 24;

const cacheDetalles = new Map();
const cacheSets = new Map();
const cacheFacetas = new Map();

async function pedirJson(url, signal) {
  const respuesta = await fetch(url, { signal });

  if (!respuesta.ok) {
    let detalle = null;

    try {
      detalle = await respuesta.json();
    } catch {
      detalle = null;
    }

    const error = new Error(detalle?.error ?? `La API respondió ${respuesta.status}`);
    error.status = respuesta.status;
    throw error;
  }

  return respuesta.json();
}

function conCache(cache, clave, cargar) {
  if (cache.has(clave)) return cache.get(clave);

  const promesa = cargar().catch((error) => {
    cache.delete(clave);
    throw error;
  });

  cache.set(clave, promesa);
  return promesa;
}

export function obtenerPaginaCartas(
  {
    q = '',
    set = '',
    rarity = '',
    type = '',
    legal = '',
    variant = '',
    page = 1,
    pageSize = POR_PAGINA_CARTAS,
  } = {},
  signal
) {
  const params = new URLSearchParams();

  if (q.trim()) params.set('q', q.trim());
  if (set) params.set('set', set);
  if (rarity) params.set('rarity', rarity);
  if (type) params.set('type', type);
  if (legal) params.set('legal', legal);
  if (variant) params.set('variant', variant);
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));

  return pedirJson(`${API_URL}/cards?${params.toString()}`, signal);
}

export function obtenerDetalleCarta(id) {
  return conCache(cacheDetalles, id, () =>
    pedirJson(`${API_URL}/cards/${encodeURIComponent(id)}`)
  );
}

export function obtenerSets() {
  return conCache(cacheSets, 'sets', () => pedirJson(`${API_URL}/sets`));
}

export function obtenerFacetas() {
  return conCache(cacheFacetas, 'facetas', () => pedirJson(`${API_URL}/cards/facets`));
}

export function obtenerHistorialCarta(
  id,
  { market = '', variant = '', printingId = '', days = 365 } = {},
  signal
) {
  const params = new URLSearchParams();

  if (market) params.set('market', market);
  if (variant) params.set('variant', variant);
  if (printingId) params.set('printingId', String(printingId));
  params.set('days', String(days));

  return pedirJson(
    `${API_URL}/cards/${encodeURIComponent(id)}/prices?${params.toString()}`,
    signal
  );
}

export function obtenerSalud() {
  return pedirJson(`${API_URL}/health`);
}

export function limpiarCacheCartas() {
  cacheDetalles.clear();
  cacheSets.clear();
  cacheFacetas.clear();
}
