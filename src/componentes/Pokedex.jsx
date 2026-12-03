import { useState, useEffect } from 'react';
import getPokemon from '../servicio/GetPokemon';
import PokedexPantalla from './PokedexPantalla'
import PokemonNombre from './PokemonNombre';
import PokemonHabilidad from './PokemonHabilidad';
import PantallaDatos from './PokedexDatos';
import '../estilos/pokedex.css'
const Pokedex = () => {
  const [cargar, setCargar] = useState(true)
  const [error, setError] = useState(false)
  const [pokemon, setPokemon] = useState({})
  const [nombre,setNombre] = useState('')
  let randomID = Math.floor(Math.random()*899 + 1)
  const [pokemonID, setPokemonID] = useState(randomID)
  
  let handleForm = evt => {
    evt.preventDefault()
    getPokemon(nombre)
    .then(res=>setPokemon(res))
    .catch(err=>console.log(err))
  }
  let buscarA = e => {
    setNombre(e.target.value)
  }
  let buscar = () => {
    
    let id = Math.floor(Math.random()*899+1)
    setPokemonID(id)
    getPokemon(pokemonID)
    .then(resultado=>{
      setPokemon(resultado)
      setError(false)
      setCargar(false)
    })
  }
  let subir = () => {
    if(pokemonID===898){
      return
    }else{
      setPokemonID(pokemonID + 1)
      getPokemon(pokemonID)
    }
  }
  let bajar = () => {
    if(pokemonID===1){
      return
    }else{
      setPokemonID(pokemonID - 1)
      getPokemon(pokemonID)
    }
  }
  let izq = () => {
    if(pokemonID >= 890){
      setPokemonID(898)
      getPokemon(pokemonID)
    }else{
      setPokemonID(pokemonID + 10)
      getPokemon(pokemonID)
    }
  }
  let der = () => {
    if(pokemonID <= 10){
      setPokemonID(1)
      getPokemon(pokemonID)
    }else{
      setPokemonID(pokemonID - 10)
      getPokemon(pokemonID)
    }
  }
  

  useEffect(()=>{
    setCargar(true)
    getPokemon(pokemonID)
    .then(resultado=>{
      setPokemon(resultado)
      setError(false)
      setCargar(false)
    })
  },[pokemonID])

    
    return (
      <div className="pokedex-contenedor">
        <div className="panatalla-izquierda">
          <div className="cabecera">
            <div className="luz grande celeste"></div>
            <div className="luz chica rojo"></div>
            <div className="luz chica amarillo"></div>
            <div className="luz chica marron"></div>
          </div>
          <div className="display">
            <PokedexPantalla 
            pokemon={pokemon} 
            cargar={cargar}
            error={error}
            />
          </div>

          <div className="boton-aleatorio">
            <button className='boton-busqueda' onClick={buscar}></button>
            <div className="luz larga naranja"></div>
            <div className="luz larga azul"></div>
          </div>
          <div className="buscador">
            <div className='letras'>
              <div className="input">
                <PokemonNombre 
                pokemon={pokemon}
                cargar={cargar}
                />
              </div>
              <div className="descripcion">
                <ul className='habilidades'>
                  {
                    cargar ? (
                      'cargando'
                    ) : (
                      pokemon.stats.map(item=>(
                        <PokemonHabilidad 
                          key={item.stat.name} 
                          item={item}
                        />))
                    )
                  }

                </ul>
                <strong>Pokemon ID : {pokemon.id}</strong>
              </div>
            </div>
            <div className="boton-flechas">
              <div className="comando">
                <div className='arriba-abajo'>
                  <div className='flecha arriba' onClick={subir}></div>
                  <div className='flecha abajo' onClick={bajar}></div>
                </div>
                <div className='der-izq'>
                  <div className='flecha der' onClick={der}></div>
                  <div className='flecha izq' onClick={izq}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="pantalla-derecha">
          <div className="estadisticas">
            <PantallaDatos stats={pokemon.stats} name={pokemon.name}/>
          </div>
          <form onSubmit={handleForm} className='paraBuscar'>
            <label>
              <input type='text' onChange={buscarA} className='buscadorNombre'></input>
            </label>
            <button>Buscar</button>
          </form>
        </div>
      </div>
    );
}
export default Pokedex