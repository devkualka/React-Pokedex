import { useState, useEffect } from 'react'
import Chart from 'react-apexcharts'

import CargaPokeball from '../imagenes/simple_pokeball.gif'

const PantallaDatos = ({stats, name}) => {
    const [cargar, setCargar] = useState(false)
    const [options] = useState({
        chart: {
            id: 'radar'
        },
        xaxis:{
            categories: ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']
        },
        fill: {
            opacity:1
        }
    })
    const [series, setSeries] = useState([{
        name:'pokemon',
        data: ([0,0,0,0,0,0])
    }])
    useEffect(()=>{
        if(stats === undefined){
            setCargar(true)
        }else{
            setSeries([{
                name: name,
                data: stats.map(s=>s.base_stat)
            }])
            setCargar(false)
        }
    },[stats, name])
    

    if(cargar === true){
        return(
            <div className='pantalla-carga'>
                <img className='foto' src={CargaPokeball} alt='Cargando' />
            </div>
        )
    }
    return (
        <div className="pantalla-datos">
            <Chart type='radar' options={options} series={series} height={500} />
        </div>
    )

}

export default PantallaDatos