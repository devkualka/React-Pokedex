import { createContext } from "react";

export const PokemonType = {
    name:'',
    url:'',
    id:0,
    manejoPokemon: (name,url,id) => {
        this.name = name
        this.url = url
        this.id = id
    },
    manejoId: (id) => {this.id = id} 
}

export const PokeContext = createContext(
    PokemonType
)