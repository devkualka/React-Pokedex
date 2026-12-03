import { useState } from 'react';
import { urlSprite } from '../servicio/PokeApi';
import '../estilos/cardPokemon.css';

const CardPokemon = ({ pokemon, onAbrir }) => {
  const [errorImagen, setErrorImagen] = useState(false);
  const { id, name } = pokemon;

  return (
    <button
      type="button"
      className="card"
      onClick={(evento) => onAbrir(pokemon, evento.currentTarget)}
      aria-haspopup="dialog"
      title={`Ver ficha de ${name}`}
    >
      <span className="card-id">#{String(id).padStart(3, '0')}</span>
      <span className="card-nombre">{name}</span>
      <span className="card-imagen">
        {errorImagen ? (
          <span className="card-placeholder" aria-hidden="true" />
        ) : (
          <img
            src={urlSprite(id)}
            alt={`Sprite de ${name}`}
            className="imagPoke"
            loading="lazy"
            decoding="async"
            onError={() => setErrorImagen(true)}
          />
        )}
      </span>
    </button>
  );
};

export default CardPokemon;
