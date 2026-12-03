import '../estilos/pantalla.css'
import CargaPokeball from '../imagenes/simple_pokeball.gif'
import ErrorEnCarga from '../imagenes/bHYzTz.gif'
const PokedexPantalla = ({pokemon, cargar, error}) => {
    if(cargar === true){
        return(
            <div className='pantalla-carga'>
                <img className='foto' src={CargaPokeball} alt='Cargando' />
            </div>
        )

    }else if(error === true){
        return(
            <div className='pantalla-carga'>
                <img className='foto' src={ErrorEnCarga} alt='Cargando' />
            </div>
        )
    }else{
        return(
            <div className="pantalla">
                <img className="foto" src={pokemon.sprites.front_default} alt="imagenPoke" />
            </div>
        )
    }
}
export default PokedexPantalla