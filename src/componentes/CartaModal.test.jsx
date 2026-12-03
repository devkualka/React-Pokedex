import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CartaModal from './CartaModal';
import {
  obtenerDetalleCarta,
  obtenerHistorialCarta,
} from '../servicio/CartasApi';

vi.mock('../servicio/CartasApi', () => ({
  obtenerDetalleCarta: vi.fn(),
  obtenerHistorialCarta: vi.fn(),
}));

vi.mock('react-apexcharts', () => ({
  default: () => <div data-testid="chart" />,
}));

const ahora = new Date().toISOString();

const preciosNormal = {
  cardmarket: {
    market: 'cardmarket',
    currency: 'EUR',
    trend: 0.13,
    low: 0.02,
    avg7: 0.12,
    avg30: 0.08,
    updatedAt: ahora,
  },
  tcgplayer: {
    market: 'tcgplayer',
    currency: 'USD',
    marketPrice: 0.24,
    lowPrice: 0.02,
    midPrice: 0.25,
    highPrice: 1,
    updatedAt: ahora,
  },
};

const detalle = {
  id: 'tcgdex:swsh3-136',
  name: 'Furret',
  setName: 'Oscuridad Incandescente',
  localId: '136',
  rarity: 'Uncommon',
  category: 'Pokémon',
  types: ['Incolora'],
  hp: 110,
  stage: 'Fase 1',
  illustrator: 'tetsuya koizumi',
  regulationMark: 'D',
  legal: { standard: false, expanded: true },
  image: { high: 'https://example.com/furret.webp', low: null },
  detailSyncedAt: ahora,
  priceStatus: 'fresh',
  attacks: [
    {
      name: 'Robo Pico',
      cost: ['Incolora'],
      damage: '20',
      effect: 'Roba 2 cartas.',
    },
  ],
  abilities: [],
  weaknesses: [{ type: 'Fuego', value: '×2' }],
  retreat: 1,
  rules: [],
  printings: [
    {
      id: 1,
      variant: 'normal',
      label: 'Normal',
      confidence: 'media',
      refs: [{ provider: 'tcgplayer', id: '219333' }],
      prices: preciosNormal,
    },
    {
      id: 2,
      variant: 'reverse',
      label: 'Reversa',
      confidence: 'media',
      refs: [],
      prices: {
        cardmarket: { ...preciosNormal.cardmarket, trend: 0.13 },
        tcgplayer: { ...preciosNormal.tcgplayer, marketPrice: 0.39 },
      },
    },
  ],
};

const resumen = {
  id: 'tcgdex:swsh3-136',
  name: 'Furret',
  setName: 'Oscuridad Incandescente',
  localId: '136',
};

describe('CartaModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    obtenerDetalleCarta.mockResolvedValue(detalle);
    obtenerHistorialCarta.mockResolvedValue({ quotes: [] });
  });

  test('muestra la ficha y permite cambiar variante y mercado', async () => {
    render(<CartaModal cardId={detalle.id} resumen={resumen} onClose={() => {}} />);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByText('0,13 €')).toBeInTheDocument();
    expect(screen.getByText('Tendencia')).toBeInTheDocument();
    expect(screen.getByText('Robo Pico')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reversa/ }));
    fireEvent.click(screen.getByRole('tab', { name: /TCGplayer/ }));

    expect(await screen.findByText('0,39 US$')).toBeInTheDocument();
    expect(obtenerHistorialCarta).toHaveBeenCalledWith(
      detalle.id,
      expect.objectContaining({ market: 'tcgplayer', printingId: 2 }),
      expect.anything()
    );
  });

  test('dibuja el gráfico cuando hay historial suficiente', async () => {
    obtenerHistorialCarta.mockResolvedValue({
      quotes: [
        {
          metric: 'trend',
          market: 'cardmarket',
          value: 0.1,
          sourceUpdatedAt: '2026-11-30T12:00:00.000Z',
        },
        {
          metric: 'trend',
          market: 'cardmarket',
          value: 0.13,
          sourceUpdatedAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    });

    render(<CartaModal cardId={detalle.id} resumen={resumen} onClose={() => {}} />);

    expect(await screen.findByTestId('chart')).toBeInTheDocument();
  });

  test('muestra el aviso de historial en construcción', async () => {
    obtenerHistorialCarta.mockResolvedValue({
      quotes: [
        {
          metric: 'trend',
          market: 'cardmarket',
          value: 0.13,
          sourceUpdatedAt: '2026-12-01T12:00:00.000Z',
        },
      ],
    });

    render(<CartaModal cardId={detalle.id} resumen={resumen} onClose={() => {}} />);

    expect(
      await screen.findByText(/Acumulando historial/)
    ).toBeInTheDocument();
  });

  test('cierra con Escape', async () => {
    const onClose = vi.fn();
    render(<CartaModal cardId={detalle.id} resumen={resumen} onClose={onClose} />);

    await screen.findByRole('dialog');
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('indica cuando una variante no tiene precios', async () => {
    obtenerDetalleCarta.mockResolvedValue({
      ...detalle,
      printings: [
        {
          ...detalle.printings[0],
          prices: { cardmarket: null, tcgplayer: null },
        },
      ],
    });

    render(<CartaModal cardId={detalle.id} resumen={resumen} onClose={() => {}} />);

    expect(
      await screen.findByText(/No hay datos de mercado para esta variante/)
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Cardmarket/ })).toBeDisabled();
    expect(screen.getByRole('tab', { name: /TCGplayer/ })).toBeDisabled();
  });

  test('bloquea el scroll del fondo y lo restaura al desmontar', async () => {
    const { unmount } = render(
      <CartaModal cardId={detalle.id} resumen={resumen} onClose={() => {}} />
    );

    await screen.findByRole('dialog');
    expect(document.body.style.overflow).toBe('hidden');

    unmount();
    await waitFor(() => {
      expect(document.body.style.overflow).toBe('');
    });
  });
});
