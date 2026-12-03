import { useCallback, useEffect, useRef, useState } from 'react';
import CartaModal from './CartaModal';
import CartaTarjeta from './CartaTarjeta';
import FiltrosCartas from './FiltrosCartas';
import PanelSalud from './PanelSalud';
import {
  POR_PAGINA_CARTAS,
  obtenerDetalleCarta,
  obtenerFacetas,
  obtenerPaginaCartas,
  obtenerSets,
} from '../servicio/CartasApi';
import '../estilos/cartas.css';

const FILTROS_INICIALES = {
  set: '',
  rarity: '',
  type: '',
  legal: '',
  variant: '',
};

const FACETAS_INICIALES = {
  rarities: [],
  types: [],
  variants: [],
};

const Cartas = () => {
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ items: [], total: 0, totalPages: 0 });
  const [cargando, setCargando] = useState(true);
  const [hidratando, setHidratando] = useState(false);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [sets, setSets] = useState([]);
  const [facetas, setFacetas] = useState(FACETAS_INICIALES);
  const [seleccionada, setSeleccionada] = useState(null);

  const seccionRef = useRef(null);
  const tarjetaActiva = useRef(null);

  useEffect(() => {
    let activo = true;

    Promise.all([
      obtenerSets().catch(() => ({ items: [] })),
      obtenerFacetas().catch(() => FACETAS_INICIALES),
    ]).then(([datosSets, datosFacetas]) => {
      if (!activo) return;
      setSets(datosSets.items ?? []);
      setFacetas({
        rarities: datosFacetas.rarities ?? [],
        types: datosFacetas.types ?? [],
        variants: datosFacetas.variants ?? [],
      });
    });

    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusqueda(texto.trim());
      setPagina(1);
    }, 300);

    return () => clearTimeout(temporizador);
  }, [texto]);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(false);
    setHidratando(false);

    obtenerPaginaCartas(
      {
        q: busqueda,
        ...filtros,
        page: pagina,
        pageSize: POR_PAGINA_CARTAS,
      },
      controller.signal
    )
      .then((resultado) => {
        if (controller.signal.aborted) return;

        setDatos(resultado);
        setCargando(false);

        const pendientes = resultado.items.filter((item) => !item.detailSyncedAt);

        if (pendientes.length === 0) return;

        setHidratando(true);
        let cursor = 0;

        const trabajador = async () => {
          while (cursor < pendientes.length) {
            const item = pendientes[cursor];
            cursor += 1;

            if (controller.signal.aborted) return;

            try {
              const detalle = await obtenerDetalleCarta(item.id);
              if (controller.signal.aborted) return;

              setDatos((previo) => ({
                ...previo,
                items: previo.items.map((carta) =>
                  carta.id === item.id ? { ...carta, ...detalle } : carta
                ),
              }));
            } catch {
              // Si una carta falla, el resto de la página sigue funcionando.
              if (controller.signal.aborted) return;

              setDatos((previo) => ({
                ...previo,
                items: previo.items.map((carta) =>
                  carta.id === item.id ? { ...carta, precioNoDisponible: true } : carta
                ),
              }));
            }
          }
        };

        Promise.all([trabajador(), trabajador(), trabajador()]).then(() => {
          if (!controller.signal.aborted) setHidratando(false);
        });
      })
      .catch((fallo) => {
        if (fallo.name === 'AbortError') return;
        setError(true);
        setCargando(false);
        setHidratando(false);
      });

    return () => controller.abort();
  }, [busqueda, filtros, pagina, intento]);

  const totalPaginas = Math.max(1, datos.totalPages || 1);

  const irA = (destino) => {
    if (cargando) return;

    const nuevaPagina = Math.min(Math.max(1, destino), totalPaginas);
    if (nuevaPagina === pagina) return;

    setPagina(nuevaPagina);
    seccionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const abrirModal = useCallback((carta, elemento) => {
    tarjetaActiva.current = elemento;
    setSeleccionada(carta);
  }, []);

  const cerrarModal = useCallback(() => {
    setSeleccionada(null);
    tarjetaActiva.current?.focus?.();
  }, []);

  const cambiarFiltro = (nombre, valor) => {
    setFiltros((previos) => ({ ...previos, [nombre]: valor }));
    setPagina(1);
  };

  const limpiarFiltros = () => {
    setFiltros(FILTROS_INICIALES);
    setPagina(1);
  };

  const limpiarTodo = () => {
    setTexto('');
    setBusqueda('');
    setFiltros(FILTROS_INICIALES);
    setPagina(1);
  };

  return (
    <div className="cartas" ref={seccionRef} aria-busy={cargando}>
      <div className="cartas-cabecera">
        <div>
          <h2>Cartas</h2>
          <p>Precios de referencia de Cardmarket y TCGplayer.</p>
        </div>
        <span aria-live="polite">
          {error
            ? 'Sin conexión'
            : datos.total
              ? `${datos.total} cartas`
              : cargando
                ? 'Buscando…'
                : 'Sin resultados'}
        </span>
      </div>

      <form
        className="cartas-buscador"
        onSubmit={(evento) => {
          evento.preventDefault();
          setBusqueda(texto.trim());
          setPagina(1);
        }}
      >
        <label htmlFor="cartas-buscar">Buscar carta por nombre</label>
        <div className="cartas-buscador-fila">
          <input
            id="cartas-buscar"
            type="search"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder="Pikachu, Charizard, Lugia…"
            autoComplete="off"
          />
          <button type="submit">Buscar</button>
        </div>
      </form>

      <FiltrosCartas
        valores={filtros}
        onCambiar={cambiarFiltro}
        sets={sets}
        facetas={facetas}
        onLimpiar={limpiarFiltros}
      />

      <PanelSalud />

      {hidratando && (
        <p className="cartas-hidratando" aria-live="polite">
          Actualizando precios de esta página…
        </p>
      )}

      {error ? (
        <div className="cartas-estado">
          <p>No se pudo cargar el catálogo de cartas.</p>
          <button type="button" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          {cargando && datos.items.length === 0 && (
            <div className="cartas-grid" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, indice) => (
                <div className="carta-skeleton" key={indice}>
                  <span className="carta-skeleton-imagen" />
                  <span />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          )}

          {datos.items.length > 0 && (
            <div className={`cartas-grid ${cargando ? 'cartas-grid-cargando' : ''}`}>
              {datos.items.map((carta) => (
                <CartaTarjeta key={carta.id} carta={carta} onAbrir={abrirModal} />
              ))}
            </div>
          )}

          {!cargando && !error && datos.items.length === 0 && (
            <div className="cartas-estado">
              <h3>Sin resultados</h3>
              <p>Prueba con otro nombre o elimina los filtros.</p>
              <button type="button" onClick={limpiarTodo}>
                Limpiar búsqueda y filtros
              </button>
            </div>
          )}
        </>
      )}

      {datos.total > 0 && (
        <nav className="cartas-paginacion" aria-label="Paginación de cartas">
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

      {seleccionada && (
        <CartaModal
          cardId={seleccionada.id}
          resumen={seleccionada}
          onClose={cerrarModal}
        />
      )}
    </div>
  );
};

export default Cartas;
