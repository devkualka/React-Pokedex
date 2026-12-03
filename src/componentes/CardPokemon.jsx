import { useState, useEffect } from "react"
import '../estilos/cardPokemon.css'
const CardPokemon = ({name, url}) => {
    const [imagen,setImagen] = useState('')

    let BuscandoImagen = async () => {
        let pedido = await fetch(url)
        let respuesta = await pedido.json()
        setImagen(respuesta.sprites.front_default)
    }

    useEffect(()=>{
        BuscandoImagen()
    })
    return(
        <div className="card">
            <h3>{name}</h3>
            <img src={imagen} alt='imagen Pokemon' className='imagPoke' />
        </div>
    )

}
export default CardPokemon