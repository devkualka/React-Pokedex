export const formatearMoneda = (valor, moneda = 'EUR') => {
  if (valor == null || Number.isNaN(Number(valor))) return '—';

  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: moneda,
    maximumFractionDigits: 2,
  }).format(Number(valor));
};

export const formatearFecha = (iso) => {
  if (!iso) return '—';

  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '—';

  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(fecha);
};

export const tiempoRelativo = (iso) => {
  if (!iso) return 'sin fecha';

  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return 'sin fecha';

  const horas = Math.max(0, Math.round((Date.now() - fecha.getTime()) / 3_600_000));

  if (horas < 1) return 'hace menos de 1 h';
  if (horas < 24) return `hace ${horas} h`;

  const dias = Math.round(horas / 24);
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
};

export const estadoPrecio = (estado) => {
  switch (estado) {
    case 'fresh':
      return { etiqueta: 'Actualizado', clase: 'fresco' };
    case 'stale':
      return { etiqueta: 'Puede estar desactualizado', clase: 'antiguo' };
    case 'old':
      return { etiqueta: 'Sin datos recientes', clase: 'viejo' };
    default:
      return { etiqueta: 'Sin precio', clase: 'sin-precio' };
  }
};

export const estadoDesdeFecha = (iso) => {
  if (!iso) return estadoPrecio('missing');

  const horas = (Date.now() - new Date(iso).getTime()) / 3_600_000;

  if (horas < 24) return estadoPrecio('fresh');
  if (horas < 24 * 7) return estadoPrecio('stale');
  return estadoPrecio('old');
};

export const etiquetaMercado = (mercado) =>
  mercado === 'cardmarket' ? 'Cardmarket' : 'TCGplayer';

export const etiquetaVarianteCorta = (variante) =>
  ({
    normal: 'Normal',
    reverse: 'Reversa',
    holo: 'Holo',
    firstEdition: '1.ª ed.',
    other: 'Otra',
  })[variante] ?? variante;

export const monedaMercado = (mercado) =>
  mercado === 'cardmarket' ? 'EUR' : 'USD';
