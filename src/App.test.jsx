import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

vi.mock('./componentes/Pokedex', () => ({
  default: () => <div>Pokédex mock</div>,
}));

vi.mock('./componentes/ListaPokemon', () => ({
  default: () => <div>Lista mock</div>,
}));

vi.mock('./componentes/Cartas', () => ({
  default: () => <div>Cartas mock</div>,
}));

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dataset.theme = 'light';
  });

  test('navega entre las tres pestañas', async () => {
    render(<App />);

    expect(screen.getByText('Pokédex mock')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cartas' }));
    expect(await screen.findByText('Cartas mock')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lista Pokémon' }));
    expect(await screen.findByText('Lista mock')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pokédex' }));
    expect(screen.getByText('Pokédex mock')).toBeInTheDocument();
  });

  test('alterna y persiste el tema', async () => {
    render(<App />);

    const botonOscuro = screen.getByRole('button', { name: 'Activar tema oscuro' });
    fireEvent.click(botonOscuro);

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
    });
    expect(window.localStorage.getItem('pokedex-tema')).toBe('oscuro');

    fireEvent.click(screen.getByRole('button', { name: 'Activar tema claro' }));

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light');
    });
    expect(window.localStorage.getItem('pokedex-tema')).toBe('claro');
  });
});
