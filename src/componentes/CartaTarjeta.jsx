import { useEffect, useState } from 'react';
import {
  estadoPrecio,
  etiquetaVarianteCorta,
  formatearMoneda,
  tiempoRelativo,
} from './cartaFormato';

const CartaTarjeta = ({ carta, onAbrir }) => {
  const [imagenRota, setImagenRota] = useState(false);
  const [intentosImagen, setIntentosImagen] = useState(0);
  const estado = estadoPrecio(carta.priceStatus);
  const baseImagen = carta.image?.low;
  const imagen =
    !imagenRota && baseImagen
      ? `${baseImagen}${intentosImagen ? `?retry=${intentosImagen}` : ''}`
      : null;

  useEffect(() => {
    setImagenRota(false);
    setIntentosImagen(0);
  }, [baseImagen]);

  const variantes = [
    ...new Set(
      (carta.printings ?? [])
        .map((printing) => etiquetaVarianteCorta(printing.variant))
        .filter(Boolean)
    ),
  ];
  const precioCardmarket = carta.prices?.cardmarket?.trend;
  const precioTcgplayer = carta.prices?.tcgplayer?.marketPrice;
  const sinPrecio = precioCardmarket == null && precioTcgplayer == null;
  const actualizado =
    carta.prices?.updatedAt ?? carta.prices?.cardmarket?.updatedAt ?? carta.prices?.tcgplayer?.updatedAt;

  return (
    <button
      type="button"
      className="carta-card"
      aria-haspopup="dialog"
      title={`Ver ficha de ${carta.name}`}
      onClick={(evento) => onAbrir(carta, evento.currentTarget)}
    >
      <div className="carta-card-imagen">
        {imagen ? (
          <img
            src={imagen}
            alt={`Carta ${carta.name}`}
            loading="lazy"
            onError={() => {
              if (intentosImagen < 2) {
                setIntentosImagen((valor) => valor + 1);
              } else {
                setImagenRota(true);
              }
            }}
          />
        ) : (
          <span className="carta-card-sin-imagen" aria-hidden="true">
            <span className="carta-card-pokeball" />
            <span>Sin imagen</span>
          </span>
        )}

        <span className="carta-card-numero">#{carta.localId}</span>
        <span
          className={`carta-card-estado ${estado.clase}`}
          title={`${estado.etiqueta}${actualizado ? ` · ${tiempoRelativo(actualizado)}` : ''}`}
          aria-label={`${estado.etiqueta}${actualizado ? `, ${tiempoRelativo(actualizado)}` : ''}`}
        />
      </div>

      <div className="carta-card-info">
        <span className="carta-card-set">{carta.setName ?? 'Set desconocido'}</span>
        <h3>{carta.name}</h3>

        <div className="carta-card-meta">
          <span>{carta.rarity ?? 'Rareza desconocida'}</span>
          {carta.category && <span>{carta.category}</span>}
        </div>

        {variantes.length > 0 && (
          <div className="carta-card-variantes">
            {variantes.slice(0, 3).map((variante) => (
              <span key={variante}>{variante}</span>
            ))}
            {variantes.length > 3 && <span>+{variantes.length - 3}</span>}
          </div>
        )}

        <div className="carta-card-precios">
          {precioCardmarket != null && (
            <div>
              <span className="carta-precio-mercado">Cardmarket</span>
              <strong>{formatearMoneda(precioCardmarket, 'EUR')}</strong>
            </div>
          )}

          {precioTcgplayer != null && (
            <div>
              <span className="carta-precio-mercado">TCGplayer</span>
              <strong>{formatearMoneda(precioTcgplayer, 'USD')}</strong>
            </div>
          )}

          {sinPrecio && (
            <span className="carta-card-sin-precio">
              {carta.detailSyncedAt || carta.precioNoDisponible
                ? 'Sin precio de mercado'
                : 'Cargando precio…'}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export default CartaTarjeta;
