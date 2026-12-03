import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  limpiarCacheCartas,
  obtenerDetalleCarta,
  obtenerHistorialCarta,
  obtenerPaginaCartas,
  obtenerSalud,
} from './CartasApi';

const respuesta = (datos, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => datos,
});

describe('CartasApi', () => {
  let fetchMock;

  beforeEach(() => {
    limpiarCacheCartas();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('construye la búsqueda con filtros y paginación', async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [], total: 0 }));

    await obtenerPaginaCartas({
      q: 'furret',
      set: 'swsh3',
      rarity: 'Uncommon',
      type: 'Incolora',
      legal: 'expanded',
      variant: 'reverse',
      page: 2,
      pageSize: 24,
    });

    const url = fetchMock.mock.calls[0][0];

    expect(url).toContain('/api/cards?');
    expect(url).toContain('q=furret');
    expect(url).toContain('set=swsh3');
    expect(url).toContain('rarity=Uncommon');
    expect(url).toContain('type=Incolora');
    expect(url).toContain('legal=expanded');
    expect(url).toContain('variant=reverse');
    expect(url).toContain('page=2');
    expect(url).toContain('pageSize=24');
  });

  test('cachea el detalle de una carta', async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 'tcgdex:swsh3-136' }));

    const primera = await obtenerDetalleCarta('tcgdex:swsh3-136');
    const segunda = await obtenerDetalleCarta('tcgdex:swsh3-136');

    expect(primera).toBe(segunda);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/api/cards/tcgdex%3Aswsh3-136'
    );
  });

  test('construye el historial con mercado y variante', async () => {
    fetchMock.mockResolvedValue(respuesta({ quotes: [] }));

    await obtenerHistorialCarta('tcgdex:swsh3-136', {
      market: 'tcgplayer',
      printingId: 2,
      days: 30,
    });

    const url = fetchMock.mock.calls[0][0];
    expect(url).toContain('/prices?');
    expect(url).toContain('market=tcgplayer');
    expect(url).toContain('printingId=2');
    expect(url).toContain('days=30');
  });

  test('consulta el estado de salud', async () => {
    fetchMock.mockResolvedValue(respuesta({ status: 'ok' }));

    await obtenerSalud();

    expect(fetchMock).toHaveBeenCalledWith('/api/health', { signal: undefined });
  });

  test('propaga errores de la API', async () => {
    fetchMock.mockResolvedValue(respuesta({ error: 'Carta no encontrada' }, false, 404));

    await expect(obtenerDetalleCarta('no-existe')).rejects.toThrow(
      'Carta no encontrada'
    );
  });
});
