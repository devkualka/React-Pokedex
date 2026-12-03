import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CartaTarjeta from './CartaTarjeta';

const cartaBase = {
  id: 'tcgdex:swsh3-136',
  name: 'Furret',
  setName: 'Oscuridad Incandescente',
  localId: '136',
  rarity: 'Uncommon',
  category: 'Pokémon',
  image: { low: 'https://example.com/furret.webp' },
  detailSyncedAt: new Date().toISOString(),
  priceStatus: 'fresh',
  printings: [
    { variant: 'normal', label: 'Normal' },
    { variant: 'reverse', label: 'Reversa' },
    { variant: 'normal', label: 'Normal' },
  ],
  prices: {
    cardmarket: { trend: 0.13, currency: 'EUR', updatedAt: new Date().toISOString() },
    tcgplayer: { marketPrice: 0.24, currency: 'USD', updatedAt: new Date().toISOString() },
  },
};

describe('CartaTarjeta', () => {
  test('muestra nombre, variantes y precios de ambos mercados', () => {
    render(<CartaTarjeta carta={cartaBase} onAbrir={() => {}} />);

    expect(screen.getByText('Furret')).toBeInTheDocument();
    expect(screen.getByText('Oscuridad Incandescente')).toBeInTheDocument();
    expect(screen.getByText('0,13 €')).toBeInTheDocument();
    expect(screen.getByText('0,24 US$')).toBeInTheDocument();
    expect(screen.getAllByText('Normal')).toHaveLength(1);
    expect(screen.getAllByText('Reversa')).toHaveLength(1);
  });

  test('abre la ficha al pulsar la tarjeta', () => {
    const onAbrir = vi.fn();
    render(<CartaTarjeta carta={cartaBase} onAbrir={onAbrir} />);

    const boton = screen.getByRole('button', { name: /Furret/ });
    fireEvent.click(boton);

    expect(onAbrir).toHaveBeenCalledTimes(1);
    expect(onAbrir).toHaveBeenCalledWith(cartaBase, boton);
  });

  test('muestra placeholder cuando no hay imagen', () => {
    render(
      <CartaTarjeta
        carta={{ ...cartaBase, image: null }}
        onAbrir={() => {}}
      />
    );

    expect(screen.getByText('Sin imagen')).toBeInTheDocument();
  });

  test('distingue precio pendiente de carta sin precio', () => {
    const { rerender } = render(
      <CartaTarjeta
        carta={{ ...cartaBase, prices: null, detailSyncedAt: null }}
        onAbrir={() => {}}
      />
    );

    expect(screen.getByText('Cargando precio…')).toBeInTheDocument();

    rerender(
      <CartaTarjeta
        carta={{ ...cartaBase, prices: null }}
        onAbrir={() => {}}
      />
    );

    expect(screen.getByText('Sin precio de mercado')).toBeInTheDocument();
  });
});
