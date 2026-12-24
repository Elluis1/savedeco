// Cofres (sección 2) y bestiario (sección 8). El orden es el de LoadChestData
// y Bestiary.Load en TEdit, contrastado con TerraFirma y terra-wld. Los bloques
// no entran: cada sección se pide por el puntero.

import { Cursor } from './cursor.js';

export const MAX_COFRES = 8_000;
export const MAX_RANURAS = 200;
export const RANURAS_VIEJAS = 40;
export const RELEASE_RANURAS = 294;
export const MAX_BESTIARIO = 4_000;
export const TOPE_COFRES = 8 * 1024 * 1024;
export const TOPE_BESTIARIO = 2 * 1024 * 1024;

function acotar(c, n, maximo) {
  if (!Number.isInteger(n) || n < 0 || n > maximo) {
    c.fallar('desmedido');
    return false;
  }
  return true;
}

function ranura(c) {
  const cantidad = c.i16();
  if (c.corte) return null;
  // TerraFirma y el juego: si la pila no es 0, siguen el id y el prefijo.
  // Un negativo también los trae. TEdit solo mira el mayor que cero.
  if (cantidad === 0) return { vacio: true, cantidad: 0 };
  const id = c.i32();
  const prefijo = c.u8();
  if (c.corte) return null;
  return { vacio: false, id, cantidad, prefijo };
}

export function leerCofres(bytes, release) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, cofres: null, avisos: ['La sección de cofres no está en lo que se pidió.'] };
  }
  if (bytes.length > TOPE_COFRES) {
    return { ok: false, cofres: null, avisos: ['La sección de cofres es demasiado grande para leerla en esta máquina.'] };
  }

  const c = new Cursor(bytes);
  const cantidad = c.i16();
  if (c.corte) {
    return { ok: false, cofres: null, avisos: ['La sección de cofres está cortada.'] };
  }
  if (!acotar(c, cantidad, MAX_COFRES)) {
    return { ok: false, cofres: null, avisos: [`El mundo dice ${cantidad} cofres. El tope de la 1.4 es ${MAX_COFRES}: no los leo.`] };
  }

  let ranurasFijas = RANURAS_VIEJAS;
  if (release < RELEASE_RANURAS) {
    ranurasFijas = c.i16();
    if (c.corte) {
      return { ok: false, cofres: null, avisos: ['La sección de cofres está cortada.'] };
    }
    if (!acotar(c, ranurasFijas, MAX_RANURAS)) {
      return { ok: false, cofres: null, avisos: [`Cada cofre dice ${ranurasFijas} ranuras. No las leo, para no trabar la página.`] };
    }
    if (ranurasFijas !== RANURAS_VIEJAS) {
      avisos.push(`Antes del release ${RELEASE_RANURAS} el cofre suele tener ${RANURAS_VIEJAS} ranuras. Este archivo dice ${ranurasFijas}.`);
    }
  }

  const cofres = [];
  let pilaNegativa = null;
  for (let i = 0; i < cantidad; i += 1) {
    const x = c.i32();
    const y = c.i32();
    const nombre = c.texto();
    if (c.corte) {
      avisos.push('La sección de cofres se corta a mitad de un cofre. Lo de antes sí.');
      return { ok: cofres.length > 0, cofres, avisos };
    }
    let ranuras = ranurasFijas;
    if (release >= RELEASE_RANURAS) {
      ranuras = c.i32();
      if (c.corte) {
        avisos.push('La sección de cofres se corta a mitad de un cofre. Lo de antes sí.');
        return { ok: cofres.length > 0, cofres, avisos };
      }
      if (!acotar(c, ranuras, MAX_RANURAS)) {
        avisos.push(`Un cofre dice ${ranuras} ranuras. No leo ese ni los que siguen.`);
        return { ok: cofres.length > 0, cofres, avisos };
      }
    }
    const items = [];
    for (let slot = 0; slot < ranuras; slot += 1) {
      const item = ranura(c);
      if (!item) {
        avisos.push('La sección de cofres se corta a mitad de una ranura. Lo de antes sí.');
        return { ok: cofres.length > 0, cofres, avisos };
      }
      if (!item.vacio) {
        if (item.cantidad < 0 && pilaNegativa == null) pilaNegativa = item.cantidad;
        items.push({ ranura: slot, id: item.id, cantidad: item.cantidad, prefijo: item.prefijo });
      }
    }
    cofres.push({ x, y, nombre, ranuras, items });
  }

  if (pilaNegativa != null) {
    avisos.push(`Un cofre trae una pila negativa (${pilaNegativa}). La muestro tal cual.`);
  }
  if (c.i < bytes.length) {
    avisos.push(`Quedaron ${bytes.length - c.i} bytes de cofres sin leer. No los interpretamos.`);
  }
  return { ok: true, cofres, avisos };
}

function listaNombres(c, maximo) {
  const n = c.i32();
  if (c.corte) return null;
  if (!acotar(c, n, maximo)) return null;
  const salida = [];
  for (let i = 0; i < n; i += 1) {
    salida.push(c.texto());
    if (c.corte) return null;
  }
  return salida;
}

export function leerBestiario(bytes) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, bestiario: null, avisos: ['La sección del bestiario no está en lo que se pidió.'] };
  }
  if (bytes.length > TOPE_BESTIARIO) {
    return { ok: false, bestiario: null, avisos: ['La sección del bestiario es demasiado grande para leerla en esta máquina.'] };
  }

  const c = new Cursor(bytes);
  const nMuertes = c.i32();
  if (c.corte) {
    return { ok: false, bestiario: null, avisos: ['La sección del bestiario está cortada.'] };
  }
  if (!acotar(c, nMuertes, MAX_BESTIARIO)) {
    return { ok: false, bestiario: null, avisos: [`El bestiario dice ${nMuertes} conteos de muerte. No los leo.`] };
  }
  const muertes = [];
  let conteoNegativo = null;
  for (let i = 0; i < nMuertes; i += 1) {
    const nombre = c.texto();
    const cantidad = c.i32();
    if (c.corte) {
      return { ok: false, bestiario: null, avisos: ['La sección del bestiario se corta en los conteos de muerte.'] };
    }
    if (cantidad < 0 && conteoNegativo == null) conteoNegativo = nombre || 'un NPC';
    muertes.push({ nombre, cantidad });
  }
  if (conteoNegativo != null) {
    avisos.push(`El bestiario trae un conteo negativo para ${conteoNegativo}. Lo muestro tal cual.`);
  }

  const vistos = listaNombres(c, MAX_BESTIARIO);
  if (vistos == null) {
    return { ok: false, bestiario: null, avisos: ['La sección del bestiario se corta en los vistos, o la lista es demasiado grande.'] };
  }
  const hablados = listaNombres(c, MAX_BESTIARIO);
  if (hablados == null) {
    return { ok: false, bestiario: null, avisos: ['La sección del bestiario se corta en los hablados, o la lista es demasiado grande.'] };
  }
  if (c.i < bytes.length) {
    avisos.push(`Quedaron ${bytes.length - c.i} bytes de bestiario sin leer. No los interpretamos.`);
  }
  return {
    ok: true,
    bestiario: { muertes, vistos, hablados },
    avisos,
  };
}

export function filasBestiario(bestiario) {
  if (!bestiario) return [];
  const mapa = new Map();
  const tomar = (nombre) => {
    const clave = nombre || '';
    if (!mapa.has(clave)) mapa.set(clave, { nombre: clave, muertes: 0, visto: false, hablado: false });
    return mapa.get(clave);
  };
  for (const fila of bestiario.muertes || []) {
    const actual = tomar(fila.nombre);
    actual.muertes = fila.cantidad;
  }
  for (const nombre of bestiario.vistos || []) tomar(nombre).visto = true;
  for (const nombre of bestiario.hablados || []) tomar(nombre).hablado = true;
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));
}
