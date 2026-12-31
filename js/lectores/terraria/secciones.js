// Cofres (sección 2), carteles (3), NPCs (4), casas (7) y bestiario (8).
// El orden es el de TEdit (World.FileV2.cs), contrastado con TerraFirma y
// terra-wld. Los bloques no entran: cada sección se pide por el puntero.

import { Cursor } from './cursor.js';

export const MAX_COFRES = 8_000;
export const MAX_RANURAS = 200;
export const RANURAS_VIEJAS = 40;
export const RELEASE_RANURAS = 294;
export const MAX_BESTIARIO = 4_000;
export const TOPE_COFRES = 8 * 1024 * 1024;
export const TOPE_BESTIARIO = 2 * 1024 * 1024;
export const MAX_CARTELES_VIEJOS = 1_000;
export const MAX_CARTELES = 32_000;
export const RELEASE_CARTELES = 315;
export const TOPE_CARTELES = 8 * 1024 * 1024;
export const MAX_TEXTO_CARTEL = 2_000;
export const MAX_NPCS = 200;
export const MAX_SHIMMER = 697;
export const RELEASE_SHIMMER = 268;
export const RELEASE_VARIACION = 213;
export const RELEASE_DESPAWN = 315;
export const TOPE_NPCS = 2 * 1024 * 1024;
export const MAX_CASAS = 697;
export const TOPE_CASAS = 256 * 1024;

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

function topeCarteles(release) {
  return release >= RELEASE_CARTELES ? MAX_CARTELES : MAX_CARTELES_VIEJOS;
}

export function leerCarteles(bytes, release) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, carteles: null, avisos: ['La sección de carteles no está en lo que se pidió.'] };
  }
  if (bytes.length > TOPE_CARTELES) {
    return { ok: false, carteles: null, avisos: ['La sección de carteles es demasiado grande para leerla en esta máquina.'] };
  }

  const c = new Cursor(bytes);
  const cantidad = c.i16();
  if (c.corte) {
    return { ok: false, carteles: null, avisos: ['La sección de carteles está cortada.'] };
  }
  const tope = topeCarteles(release);
  if (!acotar(c, cantidad, tope)) {
    return { ok: false, carteles: null, avisos: [`El mundo dice ${cantidad} carteles. El tope de este release es ${tope}: no los leo.`] };
  }

  const carteles = [];
  let textoLargo = false;
  for (let i = 0; i < cantidad; i += 1) {
    const texto = c.texto();
    const x = c.i32();
    const y = c.i32();
    if (c.corte) {
      avisos.push('La sección de carteles se corta a mitad de un cartel. Lo de antes sí.');
      return { ok: carteles.length > 0, carteles, avisos };
    }
    let visible = texto;
    if (texto.length > MAX_TEXTO_CARTEL) {
      visible = texto.slice(0, MAX_TEXTO_CARTEL);
      textoLargo = true;
    }
    carteles.push({ texto: visible, x, y, recortado: texto.length > MAX_TEXTO_CARTEL });
  }
  if (textoLargo) {
    avisos.push(`Un cartel trae más de ${MAX_TEXTO_CARTEL} caracteres. Muestro el principio.`);
  }
  if (c.i < bytes.length) {
    avisos.push(`Quedaron ${bytes.length - c.i} bytes de carteles sin leer. No los interpretamos.`);
  }
  return { ok: true, carteles, avisos };
}

function leerNpcPueblo(c, release) {
  const id = c.i32();
  const nombre = c.texto();
  const x = c.f32();
  const y = c.f32();
  const sinCasa = c.bool();
  const casaX = c.i32();
  const casaY = c.i32();
  if (c.corte) return null;
  let variacion = null;
  if (release >= RELEASE_VARIACION) {
    const bits = c.u8();
    if (c.corte) return null;
    // TEdit lee un BitsByte y, si el bit 0 está prendido, el Int32. TerraFirma
    // lo llama Bool. Un byte que no es 0 ni 1 sigue el bit 0, como TEdit.
    if ((bits & 1) === 1) {
      variacion = c.i32();
      if (c.corte) return null;
    }
  }
  let despawn = null;
  if (release >= RELEASE_DESPAWN) {
    despawn = c.bool();
    if (c.corte) return null;
  }
  return { id, nombre, x, y, sinCasa, casaX, casaY, variacion, despawn };
}

function leerNpcSuelto(c) {
  const id = c.i32();
  const x = c.f32();
  const y = c.f32();
  if (c.corte) return null;
  return { id, x, y };
}

export function leerNpcs(bytes, release) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, npcs: null, avisos: ['La sección de NPCs no está en lo que se pidió.'] };
  }
  if (bytes.length > TOPE_NPCS) {
    return { ok: false, npcs: null, avisos: ['La sección de NPCs es demasiado grande para leerla en esta máquina.'] };
  }

  const c = new Cursor(bytes);
  const shimmer = [];
  if (release >= RELEASE_SHIMMER) {
    const n = c.i32();
    if (c.corte) {
      return { ok: false, npcs: null, avisos: ['La sección de NPCs está cortada.'] };
    }
    if (!acotar(c, n, MAX_SHIMMER)) {
      return { ok: false, npcs: null, avisos: [`La lista de NPCs con shimmer dice ${n}. No la leo.`] };
    }
    for (let i = 0; i < n; i += 1) {
      shimmer.push(c.i32());
      if (c.corte) {
        return { ok: false, npcs: null, avisos: ['La sección de NPCs se corta en la lista de shimmer.'] };
      }
    }
  }

  const pueblo = [];
  let activo = c.bool();
  if (c.corte) {
    return { ok: false, npcs: null, avisos: ['La sección de NPCs está cortada.'] };
  }
  while (activo) {
    if (pueblo.length >= MAX_NPCS) {
      avisos.push(`Hay más de ${MAX_NPCS} NPCs de pueblo. No leo ese ni los que siguen.`);
      return { ok: pueblo.length > 0, npcs: { pueblo, sueltos: [], shimmer }, avisos };
    }
    const npc = leerNpcPueblo(c, release);
    if (!npc) {
      avisos.push('La sección de NPCs se corta a mitad de un NPC de pueblo. Lo de antes sí.');
      return { ok: pueblo.length > 0, npcs: { pueblo, sueltos: [], shimmer }, avisos };
    }
    pueblo.push(npc);
    activo = c.bool();
    if (c.corte) {
      avisos.push('La sección de NPCs se corta antes del cierre de la lista de pueblo.');
      return { ok: true, npcs: { pueblo, sueltos: [], shimmer }, avisos };
    }
  }

  const sueltos = [];
  if (release >= 140) {
    let hay = c.bool();
    if (c.corte) {
      avisos.push('La sección de NPCs se corta antes de la segunda lista.');
      return { ok: true, npcs: { pueblo, sueltos, shimmer }, avisos };
    }
    while (hay) {
      if (sueltos.length >= MAX_NPCS) {
        avisos.push(`Hay más de ${MAX_NPCS} NPCs en la segunda lista. No leo ese ni los que siguen.`);
        return { ok: true, npcs: { pueblo, sueltos, shimmer }, avisos };
      }
      const npc = leerNpcSuelto(c);
      if (!npc) {
        avisos.push('La sección de NPCs se corta a mitad de la segunda lista. Lo de antes sí.');
        return { ok: true, npcs: { pueblo, sueltos, shimmer }, avisos };
      }
      sueltos.push(npc);
      hay = c.bool();
      if (c.corte) {
        avisos.push('La sección de NPCs se corta antes del cierre de la segunda lista.');
        return { ok: true, npcs: { pueblo, sueltos, shimmer }, avisos };
      }
    }
  }

  if (c.i < bytes.length) {
    avisos.push(`Quedaron ${bytes.length - c.i} bytes de NPCs sin leer. No los interpretamos.`);
  }
  return { ok: true, npcs: { pueblo, sueltos, shimmer }, avisos };
}

export function leerCasas(bytes) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return { ok: false, casas: null, avisos: ['La sección de casas no está en lo que se pidió.'] };
  }
  if (bytes.length > TOPE_CASAS) {
    return { ok: false, casas: null, avisos: ['La sección de casas es demasiado grande para leerla en esta máquina.'] };
  }

  const c = new Cursor(bytes);
  const cantidad = c.i32();
  if (c.corte) {
    return { ok: false, casas: null, avisos: ['La sección de casas está cortada.'] };
  }
  if (!acotar(c, cantidad, MAX_CASAS)) {
    return { ok: false, casas: null, avisos: [`El mundo dice ${cantidad} casas. No las leo.`] };
  }

  const casas = [];
  for (let i = 0; i < cantidad; i += 1) {
    const id = c.i32();
    const x = c.i32();
    const y = c.i32();
    if (c.corte) {
      avisos.push('La sección de casas se corta a mitad de una casa. Lo de antes sí.');
      return { ok: casas.length > 0, casas, avisos };
    }
    casas.push({ id, x, y });
  }
  if (c.i < bytes.length) {
    avisos.push(`Quedaron ${bytes.length - c.i} bytes de casas sin leer. No los interpretamos.`);
  }
  return { ok: true, casas, avisos };
}
