import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { obtenerDetalleCarta } from '../servicio/CartasApi';
import {
  estadoDesdeFecha,
  formatearFecha,
  formatearMoneda,
  tiempoRelativo,
} from './cartaFormato';
import '../estilos/cartaModal.css';

const DatoPrecio = ({ etiqueta, valor, moneda }) => (
  <div className="carta-precio-dato">
    <span>{etiqueta}</span>
    <strong>{formatearMoneda(valor, moneda)}</strong>
  </div>
);

const claseTipo = (tipo = '') =>
  tipo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');

const CartaModal = ({ cardId, resumen, onClose }) => {
  const [detalle, setDetalle] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [varianteId, setVarianteId] = useState(null);
  const [mercado, setMercado] = useState('cardmarket');
  const [imagenRota, setImagenRota] = useState(false);

  const modalRef = useRef(null);
  const cerrarRef = useRef(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(false);
    setDetalle(null);
    setImagenRota(false);

    obtenerDetalleCarta(cardId)
      .then((datos) => {
        if (!activo) return;

        setDetalle(datos);

        const conPrecio =
          datos.printings?.find(
            (printing) => printing.prices?.cardmarket || printing.prices?.tcgplayer
          ) ?? datos.printings?.[0];

        setVarianteId(conPrecio?.id ?? null);
        setMercado(
          conPrecio?.prices?.cardmarket
            ? 'cardmarket'
            : conPrecio?.prices?.tcgplayer
              ? 'tcgplayer'
              : 'cardmarket'
        );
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
  }, [cardId]);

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
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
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

  const carta = detalle ?? resumen;

  if (!carta) return null;

  const printing =
    detalle?.printings?.find((item) => item.id === varianteId) ?? detalle?.printings?.[0];
  const precios = printing?.prices?.[mercado];
  const tieneCardmarket = Boolean(printing?.prices?.cardmarket);
  const tieneTcgplayer = Boolean(printing?.prices?.tcgplayer);
  const estado = estadoDesdeFecha(precios?.updatedAt);
  const imagen = !imagenRota ? detalle?.image?.high ?? detalle?.image?.low : null;
  const tcgplayerRef = printing?.refs?.find((ref) => ref.provider === 'tcgplayer');
  const urlCardmarket = `https://www.cardmarket.com/es/Pokemon/Products/Search?searchString=${encodeURIComponent(
    `${carta.name} ${carta.localId}`
  )}`;
  const urlTcgplayer = tcgplayerRef
    ? `https://www.tcgplayer.com/product/${tcgplayerRef.id}`
    : null;

  const cambiarVariante = (id) => {
    const siguiente = detalle.printings.find((item) => item.id === id);
    setVarianteId(id);

    if (siguiente && !siguiente.prices?.[mercado]) {
      if (siguiente.prices?.cardmarket) setMercado('cardmarket');
      else if (siguiente.prices?.tcgplayer) setMercado('tcgplayer');
    }
  };

  return createPortal(
    <div className="carta-modal-fondo" onMouseDown={onClose}>
      <div
        ref={modalRef}
        className="carta-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="carta-modal-titulo"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <button
          ref={cerrarRef}
          type="button"
          className="carta-modal-cerrar"
          onClick={onClose}
          aria-label="Cerrar ficha de la carta"
        >
          ×
        </button>

        <header className="carta-modal-cabecera">
          <span className="carta-modal-set">
            {carta.setName ?? 'Set desconocido'} · #{carta.localId}
          </span>
          <h2 id="carta-modal-titulo">{carta.name}</h2>
          <div className="carta-modal-chips">
            {carta.rarity && <span>{carta.rarity}</span>}
            {carta.category && <span>{carta.category}</span>}
            {carta.types?.map((tipo) => (
              <span key={tipo} className={`carta-tipo carta-tipo-${claseTipo(tipo)}`}>
                {tipo}
              </span>
            ))}
            {carta.legal?.standard && <span className="carta-legal">Standard</span>}
            {carta.legal?.expanded && <span className="carta-legal">Expanded</span>}
          </div>
        </header>

        {cargando && !detalle && (
          <div className="carta-modal-estado">
            <span className="carta-modal-spinner" aria-hidden="true" />
            <p>Cargando precios y datos de la carta…</p>
          </div>
        )}

        {error && (
          <div className="carta-modal-estado">
            <p>No se pudieron cargar los datos de {carta.name}.</p>
            <button type="button" className="carta-modal-boton" onClick={onClose}>
              Cerrar
            </button>
          </div>
        )}

        {detalle && !cargando && !error && (
          <div className="carta-modal-cuerpo">
            <div className="carta-modal-columna carta-modal-columna-imagen">
              <div className="carta-modal-imagen">
                {imagen ? (
                  <img
                    src={imagen}
                    alt={`Carta ${detalle.name}`}
                    onError={(evento) => {
                      const alternativa = detalle.image?.low;
                      if (alternativa && evento.currentTarget.src !== alternativa) {
                        evento.currentTarget.src = alternativa;
                        return;
                      }
                      setImagenRota(true);
                    }}
                  />
                ) : (
                  <div className="carta-modal-sin-imagen">
                    <span className="carta-modal-pokeball" aria-hidden="true" />
                    <p>Imagen no disponible</p>
                    <small>{detalle.setName}</small>
                  </div>
                )}
              </div>

              <dl className="carta-modal-datos">
                <div>
                  <dt>Set</dt>
                  <dd>{detalle.setName}</dd>
                </div>
                <div>
                  <dt>Número</dt>
                  <dd>{detalle.localId}</dd>
                </div>
                {detalle.illustrator && (
                  <div>
                    <dt>Ilustrador</dt>
                    <dd>{detalle.illustrator}</dd>
                  </div>
                )}
                {detalle.regulationMark && (
                  <div>
                    <dt>Regulación</dt>
                    <dd>{detalle.regulationMark}</dd>
                  </div>
                )}
                {detalle.hp != null && (
                  <div>
                    <dt>PS</dt>
                    <dd>{detalle.hp}</dd>
                  </div>
                )}
                {detalle.stage && (
                  <div>
                    <dt>Etapa</dt>
                    <dd>{detalle.stage}</dd>
                  </div>
                )}
                {detalle.evolveFrom && (
                  <div>
                    <dt>Evoluciona de</dt>
                    <dd>{detalle.evolveFrom}</dd>
                  </div>
                )}
                {detalle.trainerType && (
                  <div>
                    <dt>Tipo</dt>
                    <dd>{detalle.trainerType}</dd>
                  </div>
                )}
              </dl>

              {detalle.weaknesses?.length > 0 && (
                <div className="carta-modal-debilidades">
                  <span>Debilidad</span>
                  {detalle.weaknesses.map((debilidad) => (
                    <strong key={debilidad.type}>
                      {debilidad.type} {debilidad.value}
                    </strong>
                  ))}
                </div>
              )}

              {detalle.retreat != null && (
                <div className="carta-modal-retirada">
                  <span>Retirada</span>
                  <strong>{detalle.retreat}</strong>
                </div>
              )}
            </div>

            <div className="carta-modal-columna carta-modal-columna-info">
              <section className="carta-precios-panel" aria-label="Precios de mercado">
                <div className="carta-precios-cabecera">
                  <h3>Precios de mercado</h3>
                  <span className={`carta-estado ${estado.clase}`}>{estado.etiqueta}</span>
                </div>

                <div className="carta-mercados" role="tablist" aria-label="Mercado">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mercado === 'cardmarket'}
                    className={mercado === 'cardmarket' ? 'activo' : ''}
                    onClick={() => setMercado('cardmarket')}
                    disabled={!tieneCardmarket}
                  >
                    Cardmarket <small>EUR</small>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mercado === 'tcgplayer'}
                    className={mercado === 'tcgplayer' ? 'activo' : ''}
                    onClick={() => setMercado('tcgplayer')}
                    disabled={!tieneTcgplayer}
                  >
                    TCGplayer <small>USD</small>
                  </button>
                </div>

                {detalle.printings.length > 1 && (
                  <div className="carta-variantes-selector">
                    <span>Variante</span>
                    <div>
                      {detalle.printings.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={item.id === varianteId ? 'activo' : ''}
                          onClick={() => cambiarVariante(item.id)}
                          title={`Confianza del mapeo: ${item.confidence}`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {precios ? (
                  <>
                    <div className="carta-precios-grid">
                      {mercado === 'cardmarket' ? (
                        <>
                          <DatoPrecio
                            etiqueta="Tendencia"
                            valor={precios.trend}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Mínimo"
                            valor={precios.low}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Media 7 días"
                            valor={precios.avg7}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Media 30 días"
                            valor={precios.avg30}
                            moneda={precios.currency}
                          />
                        </>
                      ) : (
                        <>
                          <DatoPrecio
                            etiqueta="Mercado"
                            valor={precios.marketPrice}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Mínimo"
                            valor={precios.lowPrice}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Medio"
                            valor={precios.midPrice}
                            moneda={precios.currency}
                          />
                          <DatoPrecio
                            etiqueta="Máximo"
                            valor={precios.highPrice}
                            moneda={precios.currency}
                          />
                        </>
                      )}
                    </div>

                    <p className="carta-precios-nota">
                      Referencia de mercado · Condición NM ·{' '}
                      {tiempoRelativo(precios.updatedAt)} ({formatearFecha(precios.updatedAt)})
                    </p>
                  </>
                ) : (
                  <p className="carta-sin-precios">
                    No hay datos de mercado para esta variante en {mercado === 'cardmarket' ? 'Cardmarket' : 'TCGplayer'}.
                  </p>
                )}

                <div className="carta-mercado-enlaces">
                  <a href={urlCardmarket} target="_blank" rel="noreferrer noopener">
                    Buscar en Cardmarket
                  </a>
                  {urlTcgplayer && (
                    <a href={urlTcgplayer} target="_blank" rel="noreferrer noopener">
                      Ver en TCGplayer
                    </a>
                  )}
                </div>

                <p className="carta-precios-aviso">
                  Precio de referencia, no tasación. La confianza del mapeo de la variante es{' '}
                  <strong>{printing?.confidence ?? 'desconocida'}</strong>.
                </p>
              </section>

              {detalle.effect && (
                <section className="carta-modal-seccion">
                  <h3>Efecto</h3>
                  <p>{detalle.effect}</p>
                </section>
              )}

              {detalle.rules?.length > 0 && (
                <section className="carta-modal-seccion">
                  <h3>Reglas</h3>
                  <ul>
                    {detalle.rules.map((regla, indice) => (
                      <li key={`${regla}-${indice}`}>{regla}</li>
                    ))}
                  </ul>
                </section>
              )}

              {detalle.abilities?.length > 0 && (
                <section className="carta-modal-seccion">
                  <h3>Habilidades</h3>
                  <ul className="carta-modal-habilidades">
                    {detalle.abilities.map((habilidad, indice) => (
                      <li
                        key={`${habilidad.name ?? habilidad.type ?? 'habilidad'}-${indice}`}
                      >
                        <strong>{habilidad.name ?? habilidad.type ?? 'Habilidad'}</strong>
                        {habilidad.type && habilidad.name && <span>{habilidad.type}</span>}
                        {habilidad.effect && <p>{habilidad.effect}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {detalle.attacks?.length > 0 && (
                <section className="carta-modal-seccion">
                  <h3>Ataques</h3>
                  <ul className="carta-modal-ataques">
                    {detalle.attacks.map((ataque, indice) => (
                      <li key={`${ataque.name ?? 'ataque'}-${indice}`}>
                        <div className="carta-ataque-cabecera">
                          <span className="carta-ataque-coste">
                            {(ataque.cost ?? []).map((coste, indiceCoste) => (
                              <span
                                key={`${coste}-${indiceCoste}`}
                                className={`carta-tipo carta-tipo-${claseTipo(coste)}`}
                              >
                                {coste}
                              </span>
                            ))}
                          </span>
                          <strong>{ataque.name ?? 'Ataque'}</strong>
                          {ataque.damage && <b>{ataque.damage}</b>}
                        </div>
                        {ataque.effect && <p>{ataque.effect}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default CartaModal;
