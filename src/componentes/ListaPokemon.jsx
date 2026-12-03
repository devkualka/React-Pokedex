import { useState, useEffect } from 'react';
import CardPokemon from './CardPokemon';
import '../estilos/listaPokemon.css';

const ListaPokemon = () => {
  const [cargar, setCargar] = useState(true);
  const [lista, setLista] = useState([]);

  const getPokemon = async () => {
    const pedido = await fetch('https://pokeapi.co/api/v2/pokemon/?limit=40');
    const respuesta = await pedido.json();
    setLista(respuesta.results);
    setCargar(false);
  };

  useEffect(() => {
    if (cargar === true) {
      getPokemon();
    }
  });

  return (
    <div className="lista">
      <div className="lista-cabecera">
        <h2>Lista de Pokémon</h2>
        <span>{cargar ? 'Cargando…' : `${lista.length} Pokémon`}</span>
      </div>

      {cargar ? (
        <p className="estado">Cargando Pokémon…</p>
      ) : (
        <div className="lista-grid">
          {lista.map((poke) => (
            <CardPokemon name={poke.name} url={poke.url} key={poke.name} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ListaPokemon;
