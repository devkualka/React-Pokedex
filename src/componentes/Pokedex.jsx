import { useState, useEffect } from 'react';
import { obtenerDetallePokemon } from '../servicio/PokeApi';
import PokedexPantalla from './PokedexPantalla';
import PokemonNombre from './PokemonNombre';
import PokemonHabilidad from './PokemonHabilidad';
import PantallaDatos from './PokedexDatos';
import '../estilos/pokedex.css';

const Pokedex = () => {
  const [cargar, setCargar] = useState(true);
  const [error, setError] = useState(false);
  const [pokemon, setPokemon] = useState({});
  const [nombre, setNombre] = useState('');
  const [pokemonID, setPokemonID] = useState(() => Math.floor(Math.random() * 899 + 1));

  const handleForm = (evt) => {
    evt.preventDefault();
    const consulta = nombre.trim().toLowerCase();
    if (!consulta) return;

    setCargar(true);
    obtenerDetallePokemon(consulta)
      .then((res) => {
        setPokemon(res);
        setError(false);
        setCargar(false);
      })
      .catch(() => {
        setError(true);
        setCargar(false);
      });
  };

  const buscarA = (e) => {
    setNombre(e.target.value);
  };

  const buscar = () => {
    const id = Math.floor(Math.random() * 899 + 1);
    setPokemonID(id);
    setCargar(true);
    obtenerDetallePokemon(id)
      .then((resultado) => {
        setPokemon(resultado);
        setError(false);
        setCargar(false);
      })
      .catch(() => {
        setError(true);
        setCargar(false);
      });
  };

  const subir = () => {
    if (pokemonID === 898) {
      return;
    }
    setPokemonID(pokemonID + 1);
  };

  const bajar = () => {
    if (pokemonID === 1) {
      return;
    }
    setPokemonID(pokemonID - 1);
  };

  const izq = () => {
    if (pokemonID >= 890) {
      setPokemonID(898);
    } else {
      setPokemonID(pokemonID + 10);
    }
  };

  const der = () => {
    if (pokemonID <= 10) {
      setPokemonID(1);
    } else {
      setPokemonID(pokemonID - 10);
    }
  };

  useEffect(() => {
    setCargar(true);
    obtenerDetallePokemon(pokemonID)
      .then((resultado) => {
        setPokemon(resultado);
        setError(false);
        setCargar(false);
      })
      .catch(() => {
        setError(true);
        setCargar(false);
      });
  }, [pokemonID]);

  return (
    <div className="pokedex-page">
      <div className="pokedex-contenedor">
        <section className="pokedex-izquierda">
          <div className="cabecera">
            <div className="luz grande celeste" />
            <div className="luces">
              <div className="luz chica rojo" />
              <div className="luz chica amarillo" />
              <div className="luz chica marron" />
            </div>
          </div>

          <div className="display">
            <PokedexPantalla pokemon={pokemon} cargar={cargar} error={error} />
          </div>

          <div className="pokedex-info">
            <div className="input">
              <PokemonNombre pokemon={pokemon} cargar={cargar} />
            </div>
            <div className="descripcion">
              <ul className="habilidades">
                {cargar ? (
                  <li className="cargando-stats">Cargando estadísticas…</li>
                ) : (
                  pokemon.stats.map((item) => (
                    <PokemonHabilidad key={item.stat.name} item={item} />
                  ))
                )}
              </ul>
              <strong>Pokemon ID: {pokemon.id ?? '—'}</strong>
            </div>
          </div>

          <div className="pokedex-controles">
            <div className="boton-aleatorio">
              <button
                type="button"
                className="boton-busqueda"
                onClick={buscar}
                aria-label="Mostrar un Pokémon aleatorio"
              />
              <div className="luces-largas">
                <span className="luz larga naranja" />
                <span className="luz larga azul" />
              </div>
            </div>

            <div className="dpad" role="group" aria-label="Navegación de Pokémon">
              <button
                type="button"
                className="dpad-btn arriba"
                onClick={subir}
                aria-label="Pokémon anterior"
              >
                ▲
              </button>
              <button
                type="button"
                className="dpad-btn izq"
                onClick={izq}
                aria-label="Retroceder diez posiciones"
              >
                ◀
              </button>
              <span className="dpad-centro" aria-hidden="true" />
              <button
                type="button"
                className="dpad-btn der"
                onClick={der}
                aria-label="Avanzar diez posiciones"
              >
                ▶
              </button>
              <button
                type="button"
                className="dpad-btn abajo"
                onClick={bajar}
                aria-label="Pokémon siguiente"
              >
                ▼
              </button>
            </div>
          </div>
        </section>

        <section className="pokedex-derecha">
          <div className="estadisticas">
            <PantallaDatos stats={pokemon.stats} name={pokemon.name} />
          </div>

          <form onSubmit={handleForm} className="paraBuscar">
            <label className="buscador-label">
              Buscar Pokémon
              <input
                type="text"
                onChange={buscarA}
                className="buscadorNombre"
                placeholder="Ej. pikachu"
                aria-label="Nombre del Pokémon"
              />
            </label>
            <button type="submit">Buscar</button>
          </form>
        </section>
      </div>
    </div>
  );
};

export default Pokedex;
