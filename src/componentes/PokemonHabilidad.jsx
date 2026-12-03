const PokemonHabilidad = ({item}) => {
    
    return(
        <li className="pokemon-habilidades">
            <span className="stat-name"><b>{item.stat.name}: </b></span>
            <span>{item.base_stat}</span>
        </li>    
    )
}
export default PokemonHabilidad