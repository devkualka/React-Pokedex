import { useState, useEffect } from 'react';
import Chart from 'react-apexcharts';

import CargaPokeball from '../imagenes/simple_pokeball.gif';

const PantallaDatos = ({ stats, name }) => {
  const [cargar, setCargar] = useState(false);
  const [options] = useState({
    chart: {
      id: 'radar',
      foreColor: '#f7f3e8',
      toolbar: { show: false },
      background: 'transparent',
    },
    xaxis: {
      categories: ['HP', 'ATK', 'DEF', 'SP. ATK', 'SP. DEF', 'SPD'],
      labels: {
        style: {
          colors: '#f7f3e8',
          fontSize: '11px',
        },
      },
    },
    yaxis: {
      show: false,
      min: 0,
      max: 255,
    },
    fill: {
      opacity: 0.35,
      colors: ['#ffcb05'],
    },
    stroke: {
      colors: ['#ffcb05'],
      width: 2,
    },
    markers: {
      size: 4,
      colors: ['#fffdf7'],
      strokeColors: '#ffcb05',
      strokeWidth: 2,
    },
    grid: {
      borderColor: 'rgba(247, 243, 232, 0.2)',
    },
    plotOptions: {
      radar: {
        polygons: {
          strokeColors: 'rgba(247, 243, 232, 0.25)',
          connectorColors: 'rgba(247, 243, 232, 0.2)',
        },
      },
    },
    tooltip: {
      theme: 'dark',
    },
  });
  const [series, setSeries] = useState([
    {
      name: 'pokemon',
      data: [0, 0, 0, 0, 0, 0],
    },
  ]);

  useEffect(() => {
    if (stats === undefined) {
      setCargar(true);
    } else {
      setSeries([
        {
          name: name,
          data: stats.map((s) => s.base_stat),
        },
      ]);
      setCargar(false);
    }
  }, [stats, name]);

  if (cargar === true) {
    return (
      <div className="pantalla-carga">
        <img className="foto" src={CargaPokeball} alt="Cargando" />
      </div>
    );
  }

  return (
    <div className="pantalla-datos">
      <Chart type="radar" options={options} series={series} height={380} />
    </div>
  );
};

export default PantallaDatos;
