import { useState, useEffect } from 'react';
import '../estilos/cardPokemon.css';

const CardPokemon = ({ name, url }) => {
  const [imagen, setImagen] = useState('');
  const id = url.split('/').filter(Boolean).pop();

  const buscandoImagen = async () => {
    const pedido = await fetch(url);
    const respuesta = await pedido.json();
    setImagen(respuesta.sprites.front_default);
  };

  useEffect(() => {
    buscandoImagen();
  }, [url]);

  return (
    <article className="card">
      <span className="card-id">#{String(id).padStart(3, '0')}</span>
      <h3>{name}</h3>
      <div className="card-imagen">
        {imagen ? (
          <img src={imagen} alt={`Sprite de ${name}`} className="imagPoke" loading="lazy" />
        ) : (
          <span className="card-placeholder" aria-hidden="true" />
        )}
      </div>
    </article>
  );
};

export default CardPokemon;
