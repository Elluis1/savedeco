import { armarExportacion, armarPaneles, decodificar, detectar } from './formato.js';

export const lector = {
  id: 'kittens-game',
  nombre: 'Kittens Game',
  paneles: [
    { id: 'resumen', titulo: 'Resumen', tipo: 'tarjetas' },
    { id: 'recursos', titulo: 'Recursos', tipo: 'tabla' },
    { id: 'edificios', titulo: 'Edificios', tipo: 'tabla' },
    { id: 'aldea', titulo: 'Aldea', tipo: 'tarjetas' },
    { id: 'ciencia', titulo: 'Ciencia y taller', tipo: 'progreso' },
    { id: 'religion', titulo: 'Religión', tipo: 'tarjetas' },
    { id: 'religion-mejoras', titulo: 'Ziggurat, religión y pactos', tipo: 'tabla' },
    { id: 'espacio', titulo: 'Espacio', tipo: 'tabla' },
    { id: 'tiempo', titulo: 'Tiempo', tipo: 'tarjetas' },
    { id: 'desafios', titulo: 'Desafíos', tipo: 'lista' },
    { id: 'prestigio', titulo: 'Prestigio', tipo: 'progreso' },
    { id: 'logros', titulo: 'Logros', tipo: 'progreso' },
    { id: 'diplomacia', titulo: 'Diplomacia', tipo: 'tabla' },
    { id: 'estadisticas', titulo: 'Estadísticas', tipo: 'tabla' },
  ],
  detectar,
  decodificar,
  armarPaneles,
  armarExportacion,
};
