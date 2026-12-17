import { armarExportacion, armarPaneles, decodificar, detectar } from './formato.js';

export const lector = {
  id: 'cookie-clicker',
  nombre: 'Cookie Clicker',
  paneles: [
    { id: 'resumen', titulo: 'Resumen de la partida', tipo: 'tarjetas' },
    { id: 'edificios', titulo: 'Edificios', tipo: 'barras' },
    { id: 'minijuegos', titulo: 'Minijuegos', tipo: 'tarjetas' },
    { id: 'jardin', titulo: 'Jardín', tipo: 'mosaico' },
    { id: 'bolsa', titulo: 'Bolsa', tipo: 'tabla' },
    { id: 'progreso', titulo: 'Logros y mejoras', tipo: 'progreso' },
    { id: 'prestigio', titulo: 'Prestigio y ascensión', tipo: 'tarjetas' },
    { id: 'promesa', titulo: 'Promesa, Papá Noel y devoradores', tipo: 'tarjetas' },
    { id: 'extras', titulo: 'Investigación, sonido y regalos', tipo: 'tarjetas' },
    { id: 'boveda', titulo: 'Bóveda', tipo: 'lista' },
    { id: 'mods', titulo: 'Mods detectados', tipo: 'lista' },
  ],
  detectar,
  decodificar,
  armarPaneles,
  armarExportacion,
};
