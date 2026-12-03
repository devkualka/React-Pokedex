import { useState, useEffect } from 'react'
import CardPokemon from './CardPokemon'
import '../estilos/listaPokemon.css'
const ListaPokemon = () => {
    const [cargar, setCargar] = useState(true)
    const [lista, setLista] = useState([])

    const getPokemon = async() =>{
        let pedido = await fetch('https://pokeapi.co/api/v2/pokemon/?limit=40')
        let respuesta = await pedido.json()
        setLista(respuesta.results)
        setCargar(false)
    }
    useEffect(()=>{
        if(cargar===true){
            getPokemon()
        }
    })

    return (
        <div className="lista">
            <h2>Lista de Pokemones</h2>
            <ul>
                {
                    cargar ? (
                        <li>Cargando</li>
                    ) : (
                        lista.map(poke => (
                            <CardPokemon name={poke.name} url={poke.url} key={poke.name}/>
                        ))
                    )
                }
            </ul>
        </div>
    )
}

export default ListaPokemon