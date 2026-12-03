import { useEffect, useState } from 'react';
import { obtenerSalud } from '../servicio/CartasApi';
import { formatearFecha, tiempoRelativo } from './cartaFormato';

const formatearNumero = (valor) =>
  new Intl.NumberFormat('es-ES').format(Number(valor) || 0);

const formatearBytes = (bytes) => {
  if (bytes == null) return '—';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const estadoSync = (status) => {
  switch (status) {
    case 'ok':
      return { etiqueta: 'Datos al día', clase: 'ok' };
    case 'partial':
      return { etiqueta: 'Sync parcial', clase: 'parcial' };
    case 'error':
      return { etiqueta: 'Última sync con error', clase: 'error' };
    case 'running':
      return { etiqueta: 'Sync en curso', clase: 'parcial' };
    default:
      return { etiqueta: 'Sin sincronizaciones', clase: 'vacio' };
  }
};

const textoStatus = (status) =>
  ({
    ok: 'correcta',
    partial: 'parcial',
    error: 'error',
    running: 'en curso',
  })[status] ?? status;

const PanelSalud = () => {
  const [salud, setSalud] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(false);

    obtenerSalud()
      .then((datos) => {
        if (!activo) return;
        setSalud(datos);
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
  }, [intento]);

  const estado = estadoSync(salud?.lastSync?.status);
  const ultima = salud?.lastSync;

  return (
    <details className="cartas-salud">
      <summary>
        <span className={`cartas-salud-punto ${estado.clase}`} aria-hidden="true" />
        <strong>Estado de los datos</strong>
        <span className="cartas-salud-resumen">
          {cargando
            ? 'Consultando…'
            : error
              ? 'No disponible'
              : `${formatearNumero(salud?.cards)} cartas · ${
                  ultima
                    ? ultima.finishedAt
                      ? `última sync ${tiempoRelativo(ultima.finishedAt)}`
                      : 'sync en curso'
                    : 'sin sync'
                }`}
        </span>
        <span className="cartas-salud-flecha" aria-hidden="true">
          ▾
        </span>
      </summary>

      <div className="cartas-salud-cuerpo">
        {error && (
          <div className="cartas-salud-error">
            <p>No se pudo consultar el estado de la base de datos.</p>
            <button type="button" onClick={() => setIntento((n) => n + 1)}>
              Reintentar
            </button>
          </div>
        )}

        {!error && salud && (
          <>
            <div className="cartas-salud-grid">
              <div>
                <span>Cartas indexadas</span>
                <strong>{formatearNumero(salud.cards)}</strong>
              </div>
              <div>
                <span>Sets</span>
                <strong>{formatearNumero(salud.sets)}</strong>
              </div>
              <div>
                <span>Fichas detalladas</span>
                <strong>{formatearNumero(salud.detailed)}</strong>
              </div>
              <div>
                <span>Con precios</span>
                <strong>{formatearNumero(salud.cardsWithPrices)}</strong>
              </div>
              <div>
                <span>Pendientes de ficha</span>
                <strong>{formatearNumero(salud.pendingDetails)}</strong>
              </div>
              <div>
                <span>Fichas con más de 7 días</span>
                <strong>{formatearNumero(salud.staleDetails)}</strong>
              </div>
              <div>
                <span>Cotizaciones guardadas</span>
                <strong>{formatearNumero(salud.quotes)}</strong>
              </div>
              <div>
                <span>Base de datos</span>
                <strong>{formatearBytes(salud.dbSizeBytes)}</strong>
              </div>
            </div>

            <div className="cartas-salud-sync">
              <span className={`cartas-salud-estado ${estado.clase}`}>
                {estado.etiqueta}
              </span>
              <p>
                {ultima
                  ? `${ultima.kind === 'catalog' ? 'Catálogo' : 'Precios'} · ${
                      ultima.finishedAt
                        ? formatearFecha(ultima.finishedAt)
                        : 'en curso'
                    }`
                  : 'Todavía no se ha ejecutado ninguna sincronización.'}
              </p>
              {ultima?.error && <small>{ultima.error}</small>}
              <button type="button" onClick={() => setIntento((n) => n + 1)}>
                Actualizar
              </button>
            </div>

            {salud.recentSyncs?.length > 0 && (
              <div className="cartas-salud-historial">
                <h4>Últimas sincronizaciones</h4>
                <ul>
                  {salud.recentSyncs.map((sync) => (
                    <li key={sync.id}>
                      <span className={`cartas-salud-punto ${estadoSync(sync.status).clase}`} />
                      <strong>{sync.kind === 'catalog' ? 'Catálogo' : 'Precios'}</strong>
                      <span>{textoStatus(sync.status)}</span>
                      <time dateTime={sync.finishedAt ?? sync.startedAt}>
                        {sync.finishedAt
                          ? tiempoRelativo(sync.finishedAt)
                          : 'en curso'}
                      </time>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="cartas-salud-nota">
              El historial de precios se guarda en SQLite. Para crear una copia manual:
              <code>bun run db:backup</code>.
            </p>
          </>
        )}
      </div>
    </details>
  );
};

export default PanelSalud;
