import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FiltrosCartas from './FiltrosCartas';

const sets = [
  { id: 'swsh3', name: 'Oscuridad Incandescente', serieName: 'Espada y Escudo' },
  { id: 'base1', name: 'Edición Básica', serieName: 'Base' },
];

const facetas = {
  rarities: ['Común', 'Rara'],
  types: ['Fuego', 'Planta'],
  variants: ['normal', 'holo'],
};

const valoresVacios = {
  set: '',
  rarity: '',
  type: '',
  legal: '',
  variant: '',
};

describe('FiltrosCartas', () => {
  test('muestra sets agrupados por serie y facetas', () => {
    render(
      <FiltrosCartas
        valores={valoresVacios}
        onCambiar={() => {}}
        sets={sets}
        facetas={facetas}
        onLimpiar={() => {}}
      />
    );

    expect(screen.getByRole('option', { name: 'Oscuridad Incandescente' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Rara' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Planta' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '1.ª edición' })).toBeInTheDocument();
  });

  test('notifica los cambios de filtros', () => {
    const onCambiar = vi.fn();
    render(
      <FiltrosCartas
        valores={valoresVacios}
        onCambiar={onCambiar}
        sets={sets}
        facetas={facetas}
        onLimpiar={() => {}}
      />
    );

    fireEvent.change(screen.getByLabelText('Set'), { target: { value: 'base1' } });
    fireEvent.change(screen.getByLabelText('Rareza'), { target: { value: 'Rara' } });
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'Fuego' } });
    fireEvent.change(screen.getByLabelText('Legalidad'), { target: { value: 'standard' } });
    fireEvent.change(screen.getByLabelText('Variante'), { target: { value: 'reverse' } });

    expect(onCambiar).toHaveBeenNthCalledWith(1, 'set', 'base1');
    expect(onCambiar).toHaveBeenNthCalledWith(2, 'rarity', 'Rara');
    expect(onCambiar).toHaveBeenNthCalledWith(3, 'type', 'Fuego');
    expect(onCambiar).toHaveBeenNthCalledWith(4, 'legal', 'standard');
    expect(onCambiar).toHaveBeenNthCalledWith(5, 'variant', 'reverse');
  });

  test('deshabilita Limpiar sin filtros y lo activa con uno', () => {
    const onLimpiar = vi.fn();
    const { rerender } = render(
      <FiltrosCartas
        valores={valoresVacios}
        onCambiar={() => {}}
        sets={sets}
        facetas={facetas}
        onLimpiar={onLimpiar}
      />
    );

    const boton = screen.getByRole('button', { name: 'Limpiar' });
    expect(boton).toBeDisabled();

    rerender(
      <FiltrosCartas
        valores={{ ...valoresVacios, set: 'base1' }}
        onCambiar={() => {}}
        sets={sets}
        facetas={facetas}
        onLimpiar={onLimpiar}
      />
    );

    expect(boton).toBeEnabled();
    fireEvent.click(boton);
    expect(onLimpiar).toHaveBeenCalledTimes(1);
  });
});
