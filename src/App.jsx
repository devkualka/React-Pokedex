import { useState } from 'react';
import Pokedex from './componentes/Pokedex';
import ListaPokemon from './componentes/ListaPokemon';
import './App.css';

const VISTAS = [
  { id: 'pokedex', etiqueta: 'Pokédex' },
  { id: 'lista', etiqueta: 'Lista Pokémon' },
];

function App() {
  const [vista, setVista] = useState('pokedex');
  const [listaMontada, setListaMontada] = useState(false);

  const cambiarVista = (id) => {
    if (id === 'lista') {
      setListaMontada(true);
    }
    setVista(id);
  };

  return (
    <div className="App">
      <header className="app-header">
        <div className="marca">
          <span className="pokeball" aria-hidden="true">
            <span className="pokeball-centro" />
          </span>
          <div>
            <h1>Pokédex</h1>
            <p>Explora y descubre Pokémon</p>
          </div>
        </div>

        <nav className="tabs" aria-label="Secciones de la aplicación">
          {VISTAS.map(({ id, etiqueta }) => (
            <button
              key={id}
              type="button"
              className={`tab ${vista === id ? 'activo' : ''}`}
              aria-current={vista === id ? 'page' : undefined}
              onClick={() => cambiarVista(id)}
            >
              {etiqueta}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {vista === 'pokedex' && <Pokedex />}

        {listaMontada && (
          <div className={vista === 'lista' ? undefined : 'vista-oculta'}>
            <ListaPokemon />
          </div>
        )}
      </main>

      <footer className="app-footer">
        Datos obtenidos de PokéAPI · Hecho con React y Vite
      </footer>
    </div>
  );
}

export default App;
