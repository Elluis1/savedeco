// Archivos binarios. El camino de texto no se entera: un lector suma
// detectarBinario y decodificarBinario si el save no es un string.

import { listarLectores } from './registro.js';

export const MENSAJE_BINARIO = 'No reconocí este archivo como una partida. Terraria entra como .plr o .wld. Los exports de Cookie Clicker y de Kittens Game se pegan o se suben como texto.';
const MENSAJE_INESPERADO = 'No pude leer este archivo. La página sigue en pie.';
const CONFIANZA_MINIMA = 0.5;

export async function decodificarBinario(entrada) {
  let elegido = null;
  let confianza = 0;
  for (const lector of listarLectores()) {
    if (typeof lector.detectarBinario !== 'function') continue;
    let valor = 0;
    try {
      valor = Number(await lector.detectarBinario(entrada));
    } catch {
      valor = 0;
    }
    if (!Number.isFinite(valor) || valor < 0) valor = 0;
    if (valor > confianza) {
      confianza = valor;
      elegido = lector;
    }
  }

  if (!elegido || confianza < CONFIANZA_MINIMA) {
    return { ok: false, error: MENSAJE_BINARIO, advertencias: [] };
  }

  try {
    const resultado = await elegido.decodificarBinario(entrada);
    if (!resultado || typeof resultado !== 'object') {
      return { ok: false, error: MENSAJE_INESPERADO, advertencias: [] };
    }
    if (resultado.ok === false) {
      return {
        ok: false,
        error: resultado.error || MENSAJE_INESPERADO,
        advertencias: resultado.advertencias || [],
        juego: elegido.id,
      };
    }
    return { ...resultado, juego: resultado.juego || elegido.id, confianza };
  } catch {
    return { ok: false, error: MENSAJE_INESPERADO, advertencias: [], juego: elegido.id };
  }
}
