let getPokemon = async (id) => {
    let poke = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`)
    let respuesta = await poke.json()
    if (poke.status === 200) {
        return respuesta
    } else if (poke.status === 404) {
        return('Error de petición')
    }
}

export default getPokemon