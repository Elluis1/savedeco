// Qué bytes hay que pedir. Un .wld se lee por rangos: la cabecera, los cofres,
// los carteles, los NPCs, las casas, el bestiario y, si entra, un pedazo del pie.
// Los bloques no se piden.

import { Cursor } from './cursor.js';
import {
  MENSAJE_CABECERA_GRANDE,
  MENSAJE_CORTO,
  MENSAJE_MAPA,
  MENSAJE_MOD,
  MENSAJE_NO_MUNDO,
  MENSAJE_NO_PERSONAJE,
  MENSAJE_PLR_GRANDE,
  MENSAJE_PUNTEROS,
  MENSAJE_SECCIONES,
  MENSAJE_VACIO,
  mensajeViejo,
} from './mensajes.js';
import { TOPE_PLR } from './cifrado.js';
import { TOPE_BESTIARIO, TOPE_CARTELES, TOPE_CASAS, TOPE_COFRES, TOPE_NPCS } from './secciones.js';
import { RELEASE_MAX, RELEASE_MINIMO, esReleasePlausible } from './versiones.js';

export const MUESTRA = 4096;
export const TOPE_CABECERA = 1024 * 1024;
export const TOPE_PIE = 4096;
export const TOPE_SECCIONES = 64;

function rangoDe(punteros, indice, peso, tope) {
  if (!Array.isArray(punteros) || indice < 0 || indice >= punteros.length) return null;
  const desde = punteros[indice];
  const hasta = indice + 1 < punteros.length ? punteros[indice + 1] : peso;
  if (!Number.isInteger(desde) || !Number.isInteger(hasta)) return null;
  if (desde < 0 || hasta < desde || hasta > peso) return null;
  const bytes = hasta - desde;
  if (bytes > tope) return { omitido: true, desde, hasta, bytes };
  return { desde, hasta, bytes };
}

export function clasificar(nombre) {
  const base = String(nombre || '').split(/[/\\]/).pop() || '';
  const lower = base.toLowerCase();
  const bak = lower.endsWith('.bak');
  const sin = bak ? lower.slice(0, -4) : lower;
  const punto = sin.lastIndexOf('.');
  const ext = punto >= 0 ? sin.slice(punto + 1) : '';
  return { ext, bak, base };
}

export function pareceMundo(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return false;
  const release = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(0, true);
  if (release < 140 || release > RELEASE_MAX) return false;
  let magic = '';
  for (let i = 4; i < 11; i += 1) magic += String.fromCharCode(bytes[i]);
  return (magic === 'relogic' || magic === 'xindong') && bytes[11] === 2;
}

export function planPorNombre(nombre, tamano) {
  const clase = clasificar(nombre);
  const peso = Number(tamano) || 0;
  if (clase.ext === 'tplr' || clase.ext === 'twld') return { modo: 'error', error: MENSAJE_MOD };
  if (clase.ext === 'map') return { modo: 'error', error: MENSAJE_MAPA };
  if (clase.ext === 'plr') {
    if (peso <= 0) return { modo: 'error', error: MENSAJE_VACIO };
    if (peso > TOPE_PLR) return { modo: 'error', error: MENSAJE_PLR_GRANDE };
    if (peso % 16 !== 0) return { modo: 'error', error: MENSAJE_NO_PERSONAJE };
    return { modo: 'personaje', hasta: peso };
  }
  if (clase.ext === 'wld') {
    if (peso <= 0) return { modo: 'error', error: MENSAJE_VACIO };
    return { modo: 'mundo', muestra: Math.min(peso, MUESTRA) };
  }
  if (clase.bak && clase.ext === '') {
    if (peso <= 0) return { modo: 'error', error: MENSAJE_VACIO };
    return { modo: 'olfatear', muestra: Math.min(peso, MUESTRA) };
  }
  return { modo: 'texto' };
}

function releaseDe(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return null;
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(0, true);
}

// Cabecera de archivo del .wld, hasta los punteros. No lee los bloques.
export function leerPrologoMundo(bytes, tamano) {
  const peso = Number.isFinite(tamano) ? tamano : bytes.length;
  const release = releaseDe(bytes);
  if (!esReleasePlausible(release)) return { error: MENSAJE_NO_MUNDO };
  const c = new Cursor(bytes);
  c.i32();
  let magic = '';
  let tipo = 0;
  let revision = 0;
  let favorito = 0n;
  if (release >= 140) {
    magic = c.ascii(7);
    tipo = c.u8();
    revision = c.u32();
    favorito = c.u64();
    if (c.corte) return { error: MENSAJE_CORTO };
    if (magic !== 'relogic' && magic !== 'xindong') return { error: MENSAJE_NO_MUNDO };
    if (tipo !== 2) return { error: MENSAJE_NO_MUNDO };
  }
  if (release < RELEASE_MINIMO) {
    return { release, viejo: true, error: mensajeViejo(release), magic, tipo };
  }
  const secciones = c.i16();
  if (c.corte) return { error: MENSAJE_CORTO };
  if (secciones < 2 || secciones > TOPE_SECCIONES) return { error: MENSAJE_SECCIONES };
  const punteros = [];
  for (let i = 0; i < secciones; i += 1) punteros.push(c.i32());
  if (c.corte) return { error: MENSAJE_CORTO };
  const finPunteros = c.i;
  for (let i = 0; i < punteros.length; i += 1) {
    if (punteros[i] < 0 || punteros[i] > peso) return { error: MENSAJE_PUNTEROS };
    if (i > 0 && punteros[i] < punteros[i - 1]) return { error: MENSAJE_PUNTEROS };
  }
  if (punteros[0] < finPunteros) return { error: MENSAJE_PUNTEROS };
  return {
    release,
    magic,
    tipo,
    revision,
    favorito,
    punteros,
    finPunteros,
    chino: magic === 'xindong',
  };
}

export function planDesdeMuestra(nombre, tamano, muestra) {
  const peso = Number(tamano) || 0;
  const prologo = leerPrologoMundo(muestra, peso);
  if (prologo.viejo) {
    return { modo: 'mundo', hasta: Math.min(peso, Math.max(muestra?.length || 0, 32)), pie: null };
  }
  if (prologo.error) return { modo: 'error', error: prologo.error };
  const tiles = prologo.punteros[1];
  if (tiles > TOPE_CABECERA) return { modo: 'error', error: MENSAJE_CABECERA_GRANDE };
  let pie = null;
  const rangos = {};
  const omitidos = [];
  if (prologo.punteros.length >= 11) {
    const desde = prologo.punteros[10];
    if (desde < peso) pie = { desde, hasta: Math.min(peso, desde + TOPE_PIE) };
    const cofres = rangoDe(prologo.punteros, 2, peso, TOPE_COFRES);
    const carteles = rangoDe(prologo.punteros, 3, peso, TOPE_CARTELES);
    const npcs = rangoDe(prologo.punteros, 4, peso, TOPE_NPCS);
    const casas = rangoDe(prologo.punteros, 7, peso, TOPE_CASAS);
    const bestiario = rangoDe(prologo.punteros, 8, peso, TOPE_BESTIARIO);
    if (cofres?.omitido) omitidos.push('cofres');
    else if (cofres) rangos.cofres = cofres;
    if (carteles?.omitido) omitidos.push('carteles');
    else if (carteles) rangos.carteles = carteles;
    if (npcs?.omitido) omitidos.push('npcs');
    else if (npcs) rangos.npcs = npcs;
    if (casas?.omitido) omitidos.push('casas');
    else if (casas) rangos.casas = casas;
    if (bestiario?.omitido) omitidos.push('bestiario');
    else if (bestiario) rangos.bestiario = bestiario;
  }
  return {
    modo: 'mundo',
    hasta: tiles,
    pie,
    rangos,
    omitidos,
    secciones: prologo.punteros.length,
  };
}
