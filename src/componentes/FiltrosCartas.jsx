import { useMemo } from 'react';

const ETIQUETAS_VARIANTE = {
  normal: 'Normal',
  reverse: 'Reversa',
  holo: 'Holo',
  firstEdition: '1.ª edición',
  other: 'Otra',
};

const FiltrosCartas = ({ valores, onCambiar, sets, facetas, onLimpiar }) => {
  const grupos = useMemo(() => {
    const mapa = new Map();

    for (const set of sets) {
      const serie = set.serieName ?? 'Otras series';
      const lista = mapa.get(serie) ?? [];
      lista.push(set);
      mapa.set(serie, lista);
    }

    return [...mapa.entries()];
  }, [sets]);

  const variantes = useMemo(() => {
    const base = ['normal', 'reverse', 'holo', 'firstEdition'];
    const extras = (facetas.variants ?? []).filter((variante) => !base.includes(variante));
    return [...base, ...extras];
  }, [facetas.variants]);

  const hayFiltros =
    Boolean(valores.set) ||
    Boolean(valores.rarity) ||
    Boolean(valores.type) ||
    Boolean(valores.legal) ||
    Boolean(valores.variant);

  const cambiar = (nombre) => (evento) => {
    onCambiar(nombre, evento.target.value);
  };

  return (
    <section className="cartas-filtros" aria-label="Filtros de cartas">
      <div className="cartas-filtros-cabecera">
        <h3>Filtros</h3>
        <button
          type="button"
          className="cartas-limpiar"
          onClick={onLimpiar}
          disabled={!hayFiltros}
        >
          Limpiar
        </button>
      </div>

      <div className="cartas-filtros-grid">
        <label>
          <span>Set</span>
          <select value={valores.set} onChange={cambiar('set')}>
            <option value="">Todos los sets</option>
            {grupos.map(([serie, lista]) => (
              <optgroup key={serie} label={serie}>
                {lista.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label>
          <span>Rareza</span>
          <select value={valores.rarity} onChange={cambiar('rarity')}>
            <option value="">Todas</option>
            {(facetas.rarities ?? []).map((rareza) => (
              <option key={rareza} value={rareza}>
                {rareza}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Tipo</span>
          <select value={valores.type} onChange={cambiar('type')}>
            <option value="">Todos</option>
            {(facetas.types ?? []).map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Legalidad</span>
          <select value={valores.legal} onChange={cambiar('legal')}>
            <option value="">Todas</option>
            <option value="standard">Standard</option>
            <option value="expanded">Expanded</option>
          </select>
        </label>

        <label>
          <span>Variante</span>
          <select value={valores.variant} onChange={cambiar('variant')}>
            <option value="">Todas</option>
            {variantes.map((variante) => (
              <option key={variante} value={variante}>
                {ETIQUETAS_VARIANTE[variante] ?? variante}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
};

export default FiltrosCartas;
