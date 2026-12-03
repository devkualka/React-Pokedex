import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Cartas from './Cartas';
import {
  obtenerDetalleCarta,
  obtenerFacetas,
  obtenerPaginaCartas,
  obtenerSalud,
  obtenerSets,
} from '../servicio/CartasApi';

vi.mock('../servicio/CartasApi', () => ({
  POR_PAGINA_CARTAS: 24,
  obtenerPaginaCartas: vi.fn(),
  obtenerDetalleCarta: vi.fn(),
  obtenerSets: vi.fn(),
  obtenerFacetas: vi.fn(),
  obtenerSalud: vi.fn(),
}));

vi.mock('react-apexcharts', () => ({
  default: () => null,
}));

const resumen = {
  id: 'tcgdex:swsh3-136',
  name: 'Furret',
  setId: 'swsh3',
  setName: 'Oscuridad Incandescente',
  localId: '136',
  rarity: 'Uncommon',
  category: 'Pokémon',
  image: { low: null },
  detailSyncedAt: null,
  priceStatus: 'missing',
  prices: null,
  printings: [],
};

const detalle = {
  ...resumen,
  detailSyncedAt: new Date().toISOString(),
  priceStatus: 'fresh',
  printings: [{ id: 1, variant: 'normal', label: 'Normal' }],
  prices: {
    cardmarket: { trend: 0.13, currency: 'EUR', updatedAt: new Date().toISOString() },
    tcgplayer: { marketPrice: 0.24, currency: 'USD', updatedAt: new Date().toISOString() },
  },
};

const salud = {
  cards: 1,
  sets: 1,
  printings: 2,
  quotes: 10,
  detailed: 1,
  pendingDetails: 0,
  staleDetails: 0,
  cardsWithPrices: 1,
  dbSizeBytes: 1024,
  status: 'empty',
  lastSync: null,
  recentSyncs: [],
};

function configurarApi({ items = [resumen], total = 1 } = {}) {
  obtenerPaginaCartas.mockResolvedValue({
    items,
    total,
    page: 1,
    pageSize: 24,
    totalPages: Math.ceil(total / 24),
  });
  obtenerDetalleCarta.mockResolvedValue(detalle);
  obtenerSets.mockResolvedValue({
    items: [{ id: 'swsh3', name: 'Oscuridad Incandescente', serieName: 'Espada y Escudo' }],
  });
  obtenerFacetas.mockResolvedValue({
    rarities: ['Uncommon'],
    types: ['Incolora'],
    variants: ['normal', 'reverse'],
  });
  obtenerSalud.mockResolvedValue(salud);
}

describe('Cartas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configurarApi();
  });

  test('carga la página y hidrata los precios de las tarjetas', async () => {
    render(<Cartas />);

    expect(await screen.findByText('Furret')).toBeInTheDocument();
    expect(screen.getByText('1 cartas')).toBeInTheDocument();
    expect(await screen.findByText('0,13 €')).toBeInTheDocument();
    expect(obtenerDetalleCarta).toHaveBeenCalledWith(resumen.id);
  });

  test('busca con debounce y reinicia la página', async () => {
    render(<Cartas />);
    await screen.findByText('Furret');

    fireEvent.change(screen.getByLabelText('Buscar carta por nombre'), {
      target: { value: 'pikachu' },
    });

    await waitFor(
      () => {
        expect(obtenerPaginaCartas).toHaveBeenLastCalledWith(
          expect.objectContaining({ q: 'pikachu', page: 1 }),
          expect.anything()
        );
      },
      { timeout: 1500 }
    );
  });

  test('aplica filtros y reinicia la página', async () => {
    render(<Cartas />);
    await screen.findByText('Furret');

    fireEvent.change(screen.getByLabelText('Set'), {
      target: { value: 'swsh3' },
    });

    await waitFor(() => {
      expect(obtenerPaginaCartas).toHaveBeenLastCalledWith(
        expect.objectContaining({ set: 'swsh3', page: 1 }),
        expect.anything()
      );
    });
  });

  test('navega a la siguiente página', async () => {
    configurarApi({ total: 48 });
    render(<Cartas />);
    await screen.findByText('Furret');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => {
      expect(obtenerPaginaCartas).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything()
      );
    });
  });

  test('muestra estado vacío', async () => {
    configurarApi({ items: [], total: 0 });
    render(<Cartas />);

    expect(await screen.findAllByText('Sin resultados')).not.toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'Limpiar búsqueda y filtros' })
    ).toBeInTheDocument();
  });

  test('muestra error y permite reintentar', async () => {
    obtenerPaginaCartas.mockRejectedValueOnce(new Error('sin conexión'));
    render(<Cartas />);

    expect(
      await screen.findByText('No se pudo cargar el catálogo de cartas.')
    ).toBeInTheDocument();

    configurarApi();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('Furret')).toBeInTheDocument();
    });
  });
});
