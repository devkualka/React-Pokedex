import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  obtenerDetallePokemon,
  obtenerEspeciePokemon,
  urlSprite,
} from '../servicio/PokeApi';
import '../estilos/modalPokemon.css';

const TIPOS = {
  normal: 'Normal',
  fire: 'Fuego',
  water: 'Agua',
  electric: 'Eléctrico',
  grass: 'Planta',
  ice: 'Hielo',
  fighting: 'Lucha',
  poison: 'Veneno',
  ground: 'Tierra',
  flying: 'Volador',
  psychic: 'Psíquico',
  bug: 'Bicho',
  rock: 'Roca',
  ghost: 'Fantasma',
  dragon: 'Dragón',
  dark: 'Siniestro',
  steel: 'Acero',
  fairy: 'Hada',
};

const HABITATS = {
  cave: 'Cueva',
  forest: 'Bosque',
  grassland: 'Pradera',
  mountain: 'Montaña',
  rare: 'Raro',
  'rough-terrain': 'Terreno abrupto',
  sea: 'Mar',
  urban: 'Urbano',
  'waters-edge': 'Orilla del agua',
};

const ESTADISTICAS = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defensa',
  'special-attack': 'At. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidad',
};

const formatear = (texto = '') =>
  texto.replace(/-/g, ' ').replace(/\b\w/g, (letra) => letra.toUpperCase());

const PokemonModal = ({ pokemon, onClose }) => {
  const [detalle, setDetalle] = useState(null);
  const [especie, setEspecie] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const modalRef = useRef(null);
  const cerrarRef = useRef(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(false);
    setDetalle(null);
    setEspecie(null);

    Promise.all([
      obtenerDetallePokemon(pokemon.id),
      obtenerEspeciePokemon(pokemon.id).catch(() => null),
    ])
      .then(([datos, datosEspecie]) => {
        if (!activo) return;
        setDetalle(datos);
        setEspecie(datosEspecie);
        setCargando(false);
      })
      .catch(() => {
        if (!activo) return;
        setError(true);
        setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [pokemon.id]);

  useEffect(() => {
    const overflowPrevio = document.body.style.overflow;
    const paddingPrevio = document.body.style.paddingRight;
    const anchoScroll = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (anchoScroll > 0) {
      document.body.style.paddingRight = `${anchoScroll}px`;
    }

    const alTeclear = (evento) => {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        onClose();
        return;
      }

      if (evento.key !== 'Tab') return;

      const enfocables = modalRef.current?.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!enfocables?.length) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener('keydown', alTeclear);
    cerrarRef.current?.focus();

    return () => {
      document.body.style.overflow = overflowPrevio;
      document.body.style.paddingRight = paddingPrevio;
      document.removeEventListener('keydown', alTeclear);
    };
  }, [onClose]);

  const entrada = especie?.flavor_text_entries?.find((item) => item.language.name === 'es')
    ?? especie?.flavor_text_entries?.find((item) => item.language.name === 'en');
  const descripcion = entrada?.flavor_text?.replace(/\s+/g, ' ').trim();
  const imagen = detalle?.sprites?.other?.['official-artwork']?.front_default
    ?? detalle?.sprites?.front_default
    ?? urlSprite(pokemon.id);

  return createPortal(
    <div className="modal-fondo" onMouseDown={onClose}>
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <button
          ref={cerrarRef}
          type="button"
          className="modal-cerrar"
          onClick={onClose}
          aria-label="Cerrar datos del Pokémon"
        >
          ×
        </button>

        {cargando && (
          <div className="modal-estado">
            <span className="modal-spinner" aria-hidden="true" />
            <p>Cargando datos…</p>
          </div>
        )}

        {error && (
          <div className="modal-estado">
            <p>No se pudieron cargar los datos de {formatear(pokemon.name)}.</p>
            <button type="button" className="modal-boton" onClick={onClose}>
              Cerrar
            </button>
          </div>
        )}

        {detalle && !cargando && !error && (
          <>
            <header className="modal-cabecera">
              <span className="modal-id">#{String(detalle.id).padStart(3, '0')}</span>
              <h2 id="modal-titulo">{formatear(detalle.name)}</h2>
              <div className="modal-tipos">
                {detalle.types.map(({ type }) => (
                  <span key={type.name} className={`tipo tipo-${type.name}`}>
                    {TIPOS[type.name] ?? formatear(type.name)}
                  </span>
                ))}
              </div>
            </header>

            <div className="modal-cuerpo">
              <div className="modal-imagen">
                <img
                  src={imagen}
                  alt={`Imagen de ${formatear(detalle.name)}`}
                  onError={(evento) => {
                    if (evento.currentTarget.dataset.fallback) return;
                    evento.currentTarget.dataset.fallback = '1';
                    evento.currentTarget.src = urlSprite(detalle.id);
                  }}
                />
              </div>

              <div className="modal-info">
                {descripcion && <p className="modal-descripcion">{descripcion}</p>}

                <dl className="modal-datos">
                  <div>
                    <dt>Altura</dt>
                    <dd>{(detalle.height / 10).toFixed(1)} m</dd>
                  </div>
                  <div>
                    <dt>Peso</dt>
                    <dd>{(detalle.weight / 10).toFixed(1)} kg</dd>
                  </div>
                  <div>
                    <dt>Hábitat</dt>
                    <dd>{HABITATS[especie?.habitat?.name] ?? formatear(especie?.habitat?.name ?? 'Desconocido')}</dd>
                  </div>
                  <div>
                    <dt>Generación</dt>
                    <dd>
                      {especie?.generation?.name
                        ? especie.generation.name.replace('generation-', 'Gen ').toUpperCase()
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <h3>Habilidades</h3>
                <ul className="modal-habilidades">
                  {detalle.abilities.map(({ ability, is_hidden }) => (
                    <li key={ability.name}>
                      {formatear(ability.name)}
                      {is_hidden && <span className="oculta">oculta</span>}
                    </li>
                  ))}
                </ul>

                <h3>Estadísticas base</h3>
                <ul className="modal-stats">
                  {detalle.stats.map(({ base_stat, stat }) => (
                    <li key={stat.name}>
                      <span className="stat-etiqueta">
                        {ESTADISTICAS[stat.name] ?? formatear(stat.name)}
                      </span>
                      <span className="stat-barra">
                        <span
                          className="stat-relleno"
                          style={{ width: `${Math.min(100, (base_stat / 255) * 100)}%` }}
                        />
                      </span>
                      <span className="stat-valor">{base_stat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default PokemonModal;
