import { useCallback, useEffect, useRef, useState } from 'react';
import CardPokemon from './CardPokemon';
import PokemonModal from './PokemonModal';
import { obtenerPaginaPokemon, POR_PAGINA } from '../servicio/PokeApi';
import '../estilos/listaPokemon.css';

const ListaPokemon = () => {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ total: 0, pokemons: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [seleccionado, setSeleccionado] = useState(null);

  const listaRef = useRef(null);
  const tarjetaActiva = useRef(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(false);

    obtenerPaginaPokemon(pagina, POR_PAGINA)
      .then((resultado) => {
        if (!activo) return;
        setDatos(resultado);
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
  }, [pagina, intento]);

  const totalPaginas = Math.max(1, Math.ceil(datos.total / POR_PAGINA));

  const irA = (destino) => {
    if (cargando) return;
    const nuevaPagina = Math.min(Math.max(1, destino), totalPaginas);
    if (nuevaPagina === pagina) return;

    setPagina(nuevaPagina);
    listaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const abrirModal = useCallback((pokemon, elemento) => {
    tarjetaActiva.current = elemento;
    setSeleccionado(pokemon);
  }, []);

  const cerrarModal = useCallback(() => {
    setSeleccionado(null);
    tarjetaActiva.current?.focus?.();
  }, []);

  return (
    <div className="lista" ref={listaRef} aria-busy={cargando}>
      <div className="lista-cabecera">
        <h2>Lista de Pokémon</h2>
        <span>
          {error ? 'Sin conexión' : datos.total ? `${datos.total} Pokémon` : 'Cargando…'}
        </span>
      </div>

      {error ? (
        <div className="estado">
          <p>No se pudo cargar la lista. Revisa tu conexión e inténtalo de nuevo.</p>
          <button type="button" className="estado-boton" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {cargando && datos.pokemons.length === 0 && (
            <p className="estado">Cargando Pokémon…</p>
          )}

          {datos.pokemons.length > 0 && (
            <div className={`lista-grid ${cargando ? 'lista-grid-cargando' : ''}`}>
              {datos.pokemons.map((poke) => (
                <CardPokemon key={poke.id} pokemon={poke} onAbrir={abrirModal} />
              ))}
            </div>
          )}
        </>
      )}

      {datos.total > 0 && (
        <nav className="paginacion" aria-label="Paginación de Pokémon">
          <button
            type="button"
            onClick={() => irA(1)}
            disabled={pagina === 1 || cargando}
            aria-label="«« Primera página"
          >
            <span aria-hidden="true">««</span>
          </button>
          <button
            type="button"
            onClick={() => irA(pagina - 1)}
            disabled={pagina === 1 || cargando}
          >
            Anterior
          </button>
          <span aria-live="polite">
            Página {pagina} de {totalPaginas}
          </span>
          <button
            type="button"
            onClick={() => irA(pagina + 1)}
            disabled={pagina === totalPaginas || cargando}
          >
            Siguiente
          </button>
          <button
            type="button"
            onClick={() => irA(totalPaginas)}
            disabled={pagina === totalPaginas || cargando}
            aria-label="»» Última página"
          >
            <span aria-hidden="true">»»</span>
          </button>
        </nav>
      )}

      {seleccionado && (
        <PokemonModal pokemon={seleccionado} onClose={cerrarModal} />
      )}
    </div>
  );
};

export default ListaPokemon;
