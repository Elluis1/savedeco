import { clasificar, pareceMundo, planDesdeMuestra, planPorNombre } from './archivo.js';
import { TOPE_PLR, descifrarPlr } from './cifrado.js';
import {
  MENSAJE_INESPERADO,
  MENSAJE_MAPA,
  MENSAJE_MOD,
  MENSAJE_NO_MUNDO,
  MENSAJE_NO_PERSONAJE,
} from './mensajes.js';
import { leerMundo } from './mundo.js';
import { armarExportacion, armarPaneles } from './paneles.js';
import { leerPersonaje } from './personaje.js';

const AVISO_BAK = 'Es una copia anterior (.bak). El formato es el mismo.';

function envolver(leido, extra) {
  if (!leido?.ok) {
    return {
      ok: false,
      error: leido?.error || MENSAJE_INESPERADO,
      advertencias: [...extra, ...(leido?.advertencias || [])],
    };
  }
  return {
    ok: true,
    juego: 'terraria',
    nombreJuego: 'Terraria',
    version: leido.datos?.version || 'Terraria',
    advertencias: [...extra, ...(leido.advertencias || [])],
    datos: leido.datos,
    paneles: armarPaneles(leido.datos),
  };
}

export function detectar() {
  return 0;
}

export function decodificar() {
  return {
    ok: false,
    error: 'Terraria se lee subiendo el archivo .plr o .wld. Pegar el texto no alcanza.',
    advertencias: [],
  };
}

export function planArchivo(nombre, tamano, muestra) {
  const base = planPorNombre(nombre, tamano);
  if (!(muestra instanceof Uint8Array)) return base;
  if (base.modo === 'olfatear') {
    if (!pareceMundo(muestra)) {
      if (tamano % 16 === 0 && tamano > 0 && tamano <= TOPE_PLR) return { modo: 'personaje', hasta: tamano };
      return { modo: 'error', error: 'No reconocí este .bak como personaje ni como mundo.' };
    }
    return planDesdeMuestra(nombre, tamano, muestra);
  }
  if (base.modo === 'mundo') return planDesdeMuestra(nombre, tamano, muestra);
  if (base.modo === 'texto' && pareceMundo(muestra)) return planDesdeMuestra(nombre, tamano, muestra);
  return base;
}

export function detectarBinario(entrada) {
  const clase = clasificar(entrada?.nombre);
  if (clase.ext === 'tplr' || clase.ext === 'twld' || clase.ext === 'map') return 1;
  if (clase.ext === 'plr' || clase.ext === 'wld') return 0.95;
  if (pareceMundo(entrada?.bytes)) return 0.9;
  if (clase.bak && clase.ext === '') return 0.7;
  return 0;
}

export async function decodificarBinario(entrada) {
  const clase = clasificar(entrada?.nombre);
  const bytes = entrada?.bytes instanceof Uint8Array ? entrada.bytes : new Uint8Array();
  const tamano = Number.isFinite(entrada?.tamano) ? entrada.tamano : bytes.length;
  const extra = clase.bak ? [AVISO_BAK] : [];
  if (clase.ext === 'tplr' || clase.ext === 'twld') {
    return { ok: false, error: MENSAJE_MOD, advertencias: extra };
  }
  if (clase.ext === 'map') {
    return { ok: false, error: MENSAJE_MAPA, advertencias: extra };
  }

  try {
    if (clase.ext === 'wld' || pareceMundo(bytes)) {
      return envolver(leerMundo(bytes, tamano, entrada?.pie, entrada?.rangos, entrada?.omitidos), extra);
    }
    if (clase.ext === 'plr' || (clase.bak && clase.ext === '')) {
      const abierto = await descifrarPlr(bytes);
      if (!abierto.ok) return { ok: false, error: abierto.error || MENSAJE_NO_PERSONAJE, advertencias: extra };
      return envolver(leerPersonaje(abierto.plano), extra);
    }
    return { ok: false, error: MENSAJE_NO_MUNDO, advertencias: [] };
  } catch {
    return { ok: false, error: MENSAJE_INESPERADO, advertencias: extra };
  }
}

export const lector = {
  id: 'terraria',
  nombre: 'Terraria',
  paneles: [
    { id: 'resumen', titulo: 'Resumen', tipo: 'tarjetas' },
    { id: 'equipo', titulo: 'Equipo', tipo: 'tabla' },
    { id: 'mochila', titulo: 'Mochila', tipo: 'tabla' },
    { id: 'baules', titulo: 'Baúles', tipo: 'tabla' },
    { id: 'lugar', titulo: 'Dónde aparece', tipo: 'tabla' },
    { id: 'hitos', titulo: 'Hitos', tipo: 'tarjetas' },
    { id: 'jefes', titulo: 'Jefes y eventos', tipo: 'tabla' },
    { id: 'cofres', titulo: 'Cofres', tipo: 'tabla' },
    { id: 'carteles', titulo: 'Carteles', tipo: 'tabla' },
    { id: 'npcs', titulo: 'NPCs del mundo', tipo: 'tabla' },
    { id: 'casas', titulo: 'Casas', tipo: 'tabla' },
    { id: 'bestiario', titulo: 'Bestiario', tipo: 'tabla' },
    { id: 'secciones', titulo: 'Secciones', tipo: 'tabla' },
  ],
  detectar,
  decodificar,
  detectarBinario,
  decodificarBinario,
  planArchivo,
  armarPaneles,
  armarExportacion,
};
