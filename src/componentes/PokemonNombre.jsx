const PokemonNombre = ({pokemon, cargar}) => {
    if(cargar === false){
        return(
            <h2>{pokemon.name}</h2>
        )
    }
}
export default PokemonNombre