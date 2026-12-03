import { describe, expect, test } from 'vitest';
import {
  estadoDesdeFecha,
  estadoPrecio,
  etiquetaVarianteCorta,
  formatearMoneda,
  tiempoRelativo,
} from './cartaFormato';

describe('formato de cartas', () => {
  test('formatea monedas y valores vacíos', () => {
    expect(formatearMoneda(1.5, 'EUR')).toContain('1,50');
    expect(formatearMoneda(2, 'USD')).toContain('2,00');
    expect(formatearMoneda(null, 'EUR')).toBe('—');
  });

  test('calcula tiempo relativo', () => {
    const haceDosHoras = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const haceUnDia = new Date(Date.now() - 25 * 3_600_000).toISOString();

    expect(tiempoRelativo(haceDosHoras)).toBe('hace 2 h');
    expect(tiempoRelativo(haceUnDia)).toBe('hace 1 día');
    expect(tiempoRelativo(null)).toBe('sin fecha');
  });

  test('clasifica frescura por fecha', () => {
    expect(estadoDesdeFecha(new Date().toISOString()).clase).toBe('fresco');
    expect(
      estadoDesdeFecha(new Date(Date.now() - 3 * 86_400_000).toISOString()).clase
    ).toBe('antiguo');
    expect(
      estadoDesdeFecha(new Date(Date.now() - 10 * 86_400_000).toISOString()).clase
    ).toBe('viejo');
    expect(estadoDesdeFecha(null).clase).toBe('sin-precio');
  });

  test('etiqueta estados y variantes', () => {
    expect(estadoPrecio('fresh').etiqueta).toBe('Actualizado');
    expect(estadoPrecio('missing').clase).toBe('sin-precio');
    expect(etiquetaVarianteCorta('normal')).toBe('Normal');
    expect(etiquetaVarianteCorta('reverse')).toBe('Reversa');
    expect(etiquetaVarianteCorta('firstEdition')).toBe('1.ª ed.');
  });
});
