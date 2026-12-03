import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PanelSalud from './PanelSalud';
import { obtenerSalud } from '../servicio/CartasApi';

vi.mock('../servicio/CartasApi', () => ({
  obtenerSalud: vi.fn(),
}));

const salud = {
  cards: 15864,
  sets: 149,
  printings: 400,
  quotes: 2671,
  detailed: 123,
  pendingDetails: 15741,
  staleDetails: 0,
  cardsWithPrices: 95,
  dbSizeBytes: 9191424,
  status: 'ok',
  lastSync: {
    id: 6,
    kind: 'prices',
    status: 'ok',
    finishedAt: new Date().toISOString(),
  },
  recentSyncs: [
    { id: 6, kind: 'prices', status: 'ok', finishedAt: new Date().toISOString() },
    { id: 5, kind: 'catalog', status: 'ok', finishedAt: new Date().toISOString() },
  ],
};

describe('PanelSalud', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('muestra el resumen y los contadores', async () => {
    obtenerSalud.mockResolvedValue(salud);
    render(<PanelSalud />);

    expect(await screen.findByText(/15\.864 cartas/)).toBeInTheDocument();

    const summary = screen.getByText('Estado de los datos').closest('summary');
    fireEvent.click(summary);

    expect(screen.getByText('Cartas indexadas')).toBeInTheDocument();
    expect(screen.getByText('15.864')).toBeInTheDocument();
    expect(screen.getByText('Datos al día')).toBeInTheDocument();
    expect(screen.getByText('8.8 MB')).toBeInTheDocument();
    expect(screen.getAllByText('Catálogo').length).toBeGreaterThan(0);
  });

  test('muestra error y permite reintentar', async () => {
    obtenerSalud.mockRejectedValueOnce(new Error('sin conexión'));
    render(<PanelSalud />);

    expect(await screen.findByText('No disponible')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Estado de los datos').closest('summary'));

    expect(
      screen.getByText('No se pudo consultar el estado de la base de datos.')
    ).toBeInTheDocument();

    obtenerSalud.mockResolvedValueOnce(salud);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('Cartas indexadas')).toBeInTheDocument();
    });
  });
});
