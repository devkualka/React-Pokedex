import { obtenerDetallePokemon } from './PokeApi';

// Se mantiene por compatibilidad: todas las consultas comparten la caché.
const getPokemon = (id) => obtenerDetallePokemon(id);

export default getPokemon;
