const BASE = 'https://api.tcgdex.net/v2';
const USER_AGENT = 'pokedex-cartas/0.1 (+local)';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson(path, { retries = 4, timeout = 15000 } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(`${BASE}${path}`, {
        headers: {
          accept: 'application/json',
          'user-agent': USER_AGENT,
        },
        signal: AbortSignal.timeout(timeout),
      });

      if (response.ok) {
        return await response.json();
      }

      const body = await response.text().catch(() => '');
      lastError = new Error(
        `TCGdex ${response.status} en ${path}${body ? `: ${body.slice(0, 180)}` : ''}`
      );

      if (![429, 500, 502, 503, 504].includes(response.status)) {
        throw lastError;
      }
    } catch (error) {
      lastError = error;
      if (error?.name === 'AbortError') {
        lastError = new Error(`TCGdex timeout en ${path}`);
      }
    }

    if (attempt < retries) {
      await sleep(700 * 2 ** attempt + Math.floor(Math.random() * 250));
    }
  }

  throw lastError;
}

export const tcgdex = {
  id: 'tcgdex',

  listSets(language = 'es') {
    return requestJson(`/${language}/sets`);
  },

  getSet(id, language = 'es') {
    return requestJson(`/${language}/sets/${encodeURIComponent(id)}`);
  },

  getCard(id, language = 'es') {
    return requestJson(`/${language}/cards/${encodeURIComponent(id)}`);
  },
};

export { BASE as TCGDEX_BASE };
