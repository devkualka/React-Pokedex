const API_URL = 'https://pokeapi.co/api/v2';

export const POR_PAGINA = 24;

const cachePaginas = new Map();
const cacheDetalles = new Map();
const cacheEspecies = new Map();

const pedirJson = async (url) => {
  const respuesta = await fetch(url);
  if (!respuesta.ok) {
    throw new Error(`PokeAPI respondió ${respuesta.status}`);
  }
  return respuesta.json();
};

// Guarda la promesa en curso: si dos componentes piden lo mismo a la vez,
// comparten una sola consulta a la API.
const conCache = (cache, clave, cargar) => {
  if (cache.has(clave)) {
    return cache.get(clave);
  }

  const promesa = cargar().catch((error) => {
    cache.delete(clave);
    throw error;
  });

  cache.set(clave, promesa);
  return promesa;
};

const extraerId = (url) => Number(url.split('/').filter(Boolean).pop());

export const obtenerPaginaPokemon = (pagina, porPagina = POR_PAGINA) => {
  const offset = (pagina - 1) * porPagina;
  const clave = `${offset}:${porPagina}`;

  return conCache(cachePaginas, clave, async () => {
    const datos = await pedirJson(`${API_URL}/pokemon?offset=${offset}&limit=${porPagina}`);

    return {
      total: datos.count,
      pokemons: datos.results.map(({ name, url }) => ({
        id: extraerId(url),
        name,
      })),
    };
  });
};

export const obtenerDetallePokemon = (id) =>
  conCache(cacheDetalles, id, () => pedirJson(`${API_URL}/pokemon/${id}`));

export const obtenerEspeciePokemon = (id) =>
  conCache(cacheEspecies, id, () => pedirJson(`${API_URL}/pokemon-species/${id}`));

// Los sprites se sirven desde el CDN de PokeAPI: evitamos una consulta por tarjeta.
export const urlSprite = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
