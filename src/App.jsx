import { useEffect, useState } from 'react';
import Pokedex from './componentes/Pokedex';
import ListaPokemon from './componentes/ListaPokemon';
import Cartas from './componentes/Cartas';
import './App.css';

const VISTAS = [
  { id: 'pokedex', etiqueta: 'Pokédex' },
  { id: 'lista', etiqueta: 'Lista Pokémon' },
  { id: 'cartas', etiqueta: 'Cartas' },
];

const CLAVE_TEMA = 'pokedex-tema';

const leerTemaInicial = () => {
  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    if (guardado === 'claro' || guardado === 'oscuro') {
      return guardado;
    }
  } catch {
    // localStorage puede estar bloqueado; seguimos con la preferencia del sistema.
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
};

const IconoLuna = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

const IconoSol = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

function App() {
  const [vista, setVista] = useState('pokedex');
  const [listaMontada, setListaMontada] = useState(false);
  const [cartasMontada, setCartasMontada] = useState(false);
  const [tema, setTema] = useState(leerTemaInicial);

  const oscuro = tema === 'oscuro';

  useEffect(() => {
    document.documentElement.dataset.theme = oscuro ? 'dark' : 'light';

    const metaColor = document.querySelector('meta[name="theme-color"]');
    if (metaColor) {
      metaColor.setAttribute('content', oscuro ? '#0e1016' : '#e3350d');
    }
  }, [oscuro]);

  // Si nunca se eligió un tema manualmente, seguimos los cambios del sistema.
  useEffect(() => {
    const consulta = window.matchMedia('(prefers-color-scheme: dark)');
    const alCambiar = (evento) => {
      try {
        if (window.localStorage.getItem(CLAVE_TEMA)) return;
      } catch {
        return;
      }
      setTema(evento.matches ? 'oscuro' : 'claro');
    };

    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);

  const cambiarVista = (id) => {
    if (id === 'lista') {
      setListaMontada(true);
    }
    if (id === 'cartas') {
      setCartasMontada(true);
    }
    setVista(id);
  };

  const alternarTema = () => {
    const siguiente = oscuro ? 'claro' : 'oscuro';
    try {
      window.localStorage.setItem(CLAVE_TEMA, siguiente);
    } catch {
      // Sin persistencia: el tema funciona igual durante la sesión.
    }
    setTema(siguiente);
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

        <div className="header-acciones">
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

          <button
            type="button"
            className="tema-boton"
            onClick={alternarTema}
            aria-label={oscuro ? 'Activar tema claro' : 'Activar tema oscuro'}
            title={oscuro ? 'Activar tema claro' : 'Activar tema oscuro'}
          >
            {oscuro ? <IconoSol /> : <IconoLuna />}
          </button>
        </div>
      </header>

      <main className="app-main">
        {vista === 'pokedex' && <Pokedex />}

        {listaMontada && (
          <div className={vista === 'lista' ? undefined : 'vista-oculta'}>
            <ListaPokemon />
          </div>
        )}

        {cartasMontada && (
          <div className={vista === 'cartas' ? undefined : 'vista-oculta'}>
            <Cartas />
          </div>
        )}
      </main>

      <footer className="app-footer">
        Datos de PokéAPI y TCGdex · Hecho con React y Vite
      </footer>
    </div>
  );
}

export default App;
