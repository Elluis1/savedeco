// Arma .plr y .wld en memoria. No es el lector: escribe el orden de terra-plr
// y de LoadHeaderFlags para poder contrastarlo. No se guarda ningún archivo.

import { CLAVE_PLR } from '../js/lectores/terraria/cifrado.js';

export class Escritor {
  constructor() {
    this.partes = [];
  }

  u8(n) {
    this.partes.push(Uint8Array.of(n & 255));
  }

  bool(valor) {
    this.u8(valor ? 1 : 0);
  }

  i16(n) {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setInt16(0, n, true);
    this.partes.push(b);
  }

  u16(n) {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, n, true);
    this.partes.push(b);
  }

  i32(n) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setInt32(0, n, true);
    this.partes.push(b);
  }

  u32(n) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n, true);
    this.partes.push(b);
  }

  i64(n) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigInt64(0, BigInt(n), true);
    this.partes.push(b);
  }

  u64(n) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
    this.partes.push(b);
  }

  f32(n) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setFloat32(0, n, true);
    this.partes.push(b);
  }

  f64(n) {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, n, true);
    this.partes.push(b);
  }

  ascii(texto) {
    this.partes.push(new TextEncoder().encode(texto));
  }

  crudos(bytes) {
    this.partes.push(bytes);
  }

  u7(n) {
    let valor = n;
    while (valor >= 0x80) {
      this.u8((valor & 0x7f) | 0x80);
      valor = Math.floor(valor / 128);
    }
    this.u8(valor);
  }

  texto(valor) {
    const bytes = new TextEncoder().encode(valor);
    this.u7(bytes.length);
    this.partes.push(bytes);
  }

  pieza(id, prefijo) {
    this.i32(id);
    this.u8(prefijo);
  }

  ranura(id, cantidad, prefijo, conFavorito, favorito = false) {
    this.i32(id);
    this.i32(cantidad);
    this.u8(prefijo);
    if (conFavorito) this.u8(favorito ? 1 : 0);
  }

  bytes() {
    const n = this.partes.reduce((suma, parte) => suma + parte.length, 0);
    const salida = new Uint8Array(n);
    let offset = 0;
    for (const parte of this.partes) {
      salida.set(parte, offset);
      offset += parte.length;
    }
    return salida;
  }
}

function repetir(e, n, fn) {
  for (let i = 0; i < n; i += 1) fn(i);
}

export function escribirPersonaje(opciones = {}) {
  const release = opciones.release ?? 279;
  const e = new Escritor();
  e.i32(release);
  if (release >= 135) {
    e.ascii('relogic');
    e.u8(3);
    e.u32(1);
    e.u64(0n);
  }
  e.texto(opciones.nombre ?? 'Ada');
  e.u8(opciones.dificultad ?? 0);
  if (release >= 138) e.i64(opciones.jugado ?? 0n);
  e.i32(opciones.pelo ?? 0);
  if (release >= 83) e.u8(0);
  if (release >= 283) e.u8(opciones.equipoPvp ?? 0);
  if (release >= 83) {
    if (release >= 124) e.u16(0);
    else e.u8(0);
  }
  if (release >= 119) e.u8(0);
  e.u8(opciones.estilo ?? 0);
  e.i32(opciones.vida ?? 100);
  e.i32(opciones.vidaMax ?? 400);
  e.i32(opciones.mana ?? 20);
  e.i32(opciones.manaMax ?? 200);
  if (release >= 125) e.bool(opciones.corazon ?? false);
  if (release >= 229) {
    e.bool(false);
    e.bool(false);
  }
  if (release >= 256) e.bool(false);
  if (release >= 260) repetir(e, 6, () => e.bool(false));
  if (release >= 182) e.bool(false);
  if (release >= 128) e.i32(0);
  if (release >= 254) {
    e.i32(opciones.muertes ?? 0);
    e.i32(opciones.muertesJugador ?? 0);
  }
  repetir(e, 21, () => e.u8(0));

  const accesorios = release >= 124 ? 7 : 5;
  const vanidad = release >= 124 ? 7 : release >= 81 ? 5 : 0;
  e.pieza(opciones.casco ?? 0, opciones.prefijoCasco ?? 0);
  e.pieza(0, 0);
  e.pieza(0, 0);
  repetir(e, accesorios, () => e.pieza(0, 0));
  if (release >= 6) repetir(e, 3, () => e.pieza(0, 0));
  repetir(e, vanidad, () => e.pieza(0, 0));
  if (release >= 47) repetir(e, 3, () => e.pieza(0, 0));
  repetir(e, vanidad, () => e.pieza(0, 0));

  const favorito = release >= 114;
  const filas = release >= 58 ? 50 : 40;
  repetir(e, filas, (i) => {
    if (i === 0 && opciones.item) {
      e.ranura(opciones.item.id, opciones.item.cantidad, opciones.item.prefijo, favorito, opciones.item.favorito);
    } else {
      e.ranura(0, 0, 0, favorito, false);
    }
  });
  repetir(e, 4, () => e.ranura(0, 0, 0, favorito, false));
  if (release >= 15) repetir(e, 4, () => e.ranura(0, 0, 0, favorito, false));

  if (release >= 136) {
    e.pieza(0, 0);
    e.pieza(0, 0);
  }
  if (release >= 117) repetir(e, 8, () => e.pieza(0, 0));

  const columnas = release >= 58 ? 40 : 20;
  const baul = () => repetir(e, columnas, () => e.ranura(0, 0, 0, false, false));
  baul();
  if (release >= 20) baul();
  if (release >= 182) baul();
  if (release >= 198) {
    const favBoveda = release >= 255;
    repetir(e, 40, () => e.ranura(0, 0, 0, favBoveda, false));
    if (release >= 199) e.u8(opciones.boveda ?? 0);
  }

  const buffs = release >= 252 ? 44 : release >= 74 ? 22 : 10;
  repetir(e, buffs, (i) => {
    if (i === 0 && opciones.buff) {
      e.i32(opciones.buff.id);
      e.i32(opciones.buff.ticks);
    } else {
      e.i32(0);
      e.i32(0);
    }
  });

  for (const spawn of opciones.spawns || []) {
    e.i32(spawn.x);
    e.i32(spawn.y);
    e.i32(spawn.id);
    e.texto(spawn.mundo);
  }
  e.i32(-1);

  if (release >= 16) e.bool(false);
  if (release >= 115) {
    repetir(e, 13, () => e.bool(false));
    e.i32(opciones.pescador ?? 0);
  }
  if (release >= 164) {
    repetir(e, 4, () => e.i32(-1));
    const toggles = release >= 230 ? 12 : release >= 197 ? 11 : release >= 167 ? 10 : 8;
    repetir(e, toggles, () => e.i32(0));
  }
  if (release >= 181) e.i32(0);
  if (release >= 200) e.bool(false);
  if (release >= 202) e.i64(0n);
  if (release >= 206) e.i32(opciones.golf ?? 0);
  if (release >= 282) e.bool(false);
  if (release >= 218) {
    if (opciones.investigacionFalsa != null) {
      e.i32(opciones.investigacionFalsa);
      return e.bytes();
    }
    const filasInv = opciones.investigacion || [];
    e.i32(filasInv.length);
    for (const fila of filasInv) {
      e.texto(fila.nombre);
      e.i32(fila.cantidad);
    }
  }
  if (release >= 214) e.u8(0);
  if (release >= 220) e.bool(false);
  if (release >= 253) e.u8(opciones.vagoneta ?? 0);
  if (release >= 262) {
    e.i32(0);
    repetir(e, 3, () => {
      repetir(e, 30, () => e.ranura(0, 0, 0, false, false));
      repetir(e, 10, () => e.bool(false));
    });
  }
  if (release >= 280) e.u8(0);
  if (release >= 281) e.f32(0);
  if (release >= 300) e.i32(0);
  if (release >= 310) e.i32(0);
  return e.bytes();
}

export function escribirMundo(opciones = {}) {
  const release = opciones.release ?? 279;
  const nombre = opciones.nombre ?? 'Isla';
  const id = opciones.id ?? 4242;
  const cuerpo = new Escritor();
  cuerpo.texto(nombre);
  if (release >= 179) {
    if (release === 179) cuerpo.i32(0);
    else cuerpo.texto(opciones.semilla ?? 'abc');
    cuerpo.u64(1n);
  }
  if (release >= 181) cuerpo.crudos(new Uint8Array(16));
  cuerpo.i32(id);
  repetir(cuerpo, 4, () => cuerpo.i32(0));
  cuerpo.i32(opciones.alto ?? 1200);
  cuerpo.i32(opciones.ancho ?? 4200);
  if (release >= 209) {
    cuerpo.i32(opciones.modo ?? 0);
    if (release >= 222) cuerpo.bool(false);
    if (release >= 227) cuerpo.bool(false);
    if (release >= 238) cuerpo.bool(false);
    if (release >= 239) cuerpo.bool(false);
    if (release >= 241) cuerpo.bool(false);
    if (release >= 249) cuerpo.bool(false);
    if (release >= 266) cuerpo.bool(false);
    if (release >= 267) cuerpo.bool(false);
    if (release >= 302) cuerpo.bool(false);
  }
  if (release >= 141) cuerpo.i64(opciones.creacion ?? 0n);
  if (release >= 284) cuerpo.i64(opciones.ultimo ?? 0n);
  cuerpo.u8(0);
  repetir(cuerpo, 17, () => cuerpo.i32(0));
  cuerpo.i32(opciones.spawnX ?? 10);
  cuerpo.i32(opciones.spawnY ?? 20);
  cuerpo.f64(0);
  cuerpo.f64(0);
  cuerpo.f64(0);
  cuerpo.bool(opciones.dia !== false);
  cuerpo.i32(0);
  cuerpo.bool(false);
  cuerpo.bool(false);
  cuerpo.i32(0);
  cuerpo.i32(0);
  cuerpo.bool(!!opciones.carmesi);
  repetir(cuerpo, 10, (i) => cuerpo.bool(i === 0 && !!opciones.ojo));
  if (release >= 118) cuerpo.bool(false);
  repetir(cuerpo, 7, () => cuerpo.bool(false));
  cuerpo.bool(false);
  cuerpo.bool(false);
  cuerpo.u8(0);
  cuerpo.i32(0);
  cuerpo.bool(!!opciones.duro);
  if (release >= 257) cuerpo.bool(false);
  cuerpo.i32(0);
  cuerpo.i32(0);
  cuerpo.i32(0);
  cuerpo.f64(0);
  if (release >= 118) cuerpo.f64(0);
  if (release >= 113) cuerpo.u8(0);
  cuerpo.bool(false);
  cuerpo.i32(0);
  cuerpo.f32(0);
  repetir(cuerpo, 3, () => cuerpo.i32(0));
  repetir(cuerpo, 8, () => cuerpo.u8(0));
  cuerpo.i32(0);
  cuerpo.i16(0);
  cuerpo.f32(0);
  const anglers = opciones.anglers || [];
  cuerpo.i32(anglers.length);
  for (const pescador of anglers) cuerpo.texto(pescador);
  cuerpo.bool(false);
  cuerpo.i32(0);
  cuerpo.bool(false);
  if (release >= 140) cuerpo.bool(false);
  if (release >= 201) cuerpo.bool(false);
  if (release >= 107) cuerpo.i32(0);
  if (release >= 108) cuerpo.i32(0);
  cuerpo.i16(0);
  if (release >= 289) cuerpo.i16(0);
  if (release >= 140) cuerpo.bool(false);
  cuerpo.bool(false);
  if (release >= 140) repetir(cuerpo, 3, () => cuerpo.bool(false));
  repetir(cuerpo, 5, () => cuerpo.bool(false));
  if (release >= 140) repetir(cuerpo, 9, () => cuerpo.bool(false));
  if (release >= 170) {
    cuerpo.bool(false);
    cuerpo.bool(false);
    cuerpo.i32(0);
    cuerpo.i32(0);
  }
  if (release >= 174) {
    cuerpo.bool(false);
    cuerpo.i32(0);
    cuerpo.f32(0);
    cuerpo.f32(0);
  }
  if (release >= 178) repetir(cuerpo, 4, () => cuerpo.bool(false));
  if (release > 194) cuerpo.u8(0);
  if (release >= 215) cuerpo.u8(0);
  if (release >= 195) repetir(cuerpo, 3, () => cuerpo.u8(0));
  if (release >= 204) cuerpo.bool(false);
  if (release >= 207) {
    cuerpo.i32(0);
    cuerpo.bool(false);
    cuerpo.bool(false);
    cuerpo.bool(false);
  }
  if (release >= 211) cuerpo.i32(0);
  if (release >= 212) {
    cuerpo.bool(false);
    cuerpo.bool(false);
  }
  if (release >= 216) repetir(cuerpo, 4, () => cuerpo.i32(0));
  if (release >= 217) repetir(cuerpo, 3, () => cuerpo.bool(false));
  if (release >= 223) {
    cuerpo.bool(false);
    cuerpo.bool(false);
  }
  if (release >= 240) cuerpo.bool(!!opciones.deerclops);
  if (release >= 250) cuerpo.bool(false);
  if (release >= 251) repetir(cuerpo, 8, () => cuerpo.bool(false));
  if (release >= 259) cuerpo.bool(false);
  if (release >= 260) cuerpo.bool(false);
  if (release >= 261) repetir(cuerpo, 7, () => cuerpo.bool(false));
  if (release >= 264) {
    cuerpo.bool(false);
    cuerpo.u8(opciones.relojLunar ?? 0);
  }
  if (release >= 287) {
    cuerpo.bool(false);
    cuerpo.bool(false);
  }
  if (release >= 288) cuerpo.bool(false);
  if (release >= 296) cuerpo.bool(!!opciones.infectada);
  if (release >= 291) {
    cuerpo.i32(opciones.meteoros ?? 0);
    cuerpo.i32(opciones.monedas ?? 0);
  }
  if (release >= 297) {
    cuerpo.bool(false);
    cuerpo.u8(0);
  }
  if (release >= 304) cuerpo.bool(!!opciones.mazmorrasDobles);
  if (release >= 323) {
    cuerpo.bool(false);
    cuerpo.bool(false);
  }
  if (release >= 328) cuerpo.bool(!!opciones.noSpiders);
  if (release >= 299 && release < 313) cuerpo.u32(0);
  if (release >= 299) cuerpo.texto(opciones.manifest ?? '');
  if (opciones.desconocidos) cuerpo.crudos(new Uint8Array(opciones.desconocidos));

  const header = cuerpo.bytes();
  const inicio = 72;

  const cofresEsc = new Escritor();
  if (opciones.cofresCrudos) {
    cofresEsc.crudos(opciones.cofresCrudos);
  } else {
    const cofres = opciones.cofres || [];
    cofresEsc.i16(opciones.cantidadCofres ?? cofres.length);
    const ranurasViejas = opciones.ranuras ?? 40;
    if (release < 294) cofresEsc.i16(ranurasViejas);
    for (const cofre of cofres) {
      cofresEsc.i32(cofre.x ?? 0);
      cofresEsc.i32(cofre.y ?? 0);
      cofresEsc.texto(cofre.nombre ?? '');
      const ranuras = release >= 294 ? (cofre.ranuras ?? 40) : ranurasViejas;
      if (release >= 294) cofresEsc.i32(ranuras);
      const items = cofre.items || [];
      for (let slot = 0; slot < ranuras; slot += 1) {
        const item = items.find((fila, indice) => (fila.ranura ?? indice) === slot);
        if (item && item.cantidad) {
          cofresEsc.i16(item.cantidad);
          cofresEsc.i32(item.id ?? 0);
          cofresEsc.u8(item.prefijo ?? 0);
        } else {
          cofresEsc.i16(0);
        }
      }
    }
  }

  const cartelesEsc = new Escritor();
  if (opciones.cartelesCrudos) {
    cartelesEsc.crudos(opciones.cartelesCrudos);
  } else {
    const carteles = opciones.carteles || [];
    cartelesEsc.i16(opciones.cantidadCarteles ?? carteles.length);
    for (const cartel of carteles) {
      cartelesEsc.texto(cartel.texto ?? '');
      cartelesEsc.i32(cartel.x ?? 0);
      cartelesEsc.i32(cartel.y ?? 0);
    }
  }

  const npcsEsc = new Escritor();
  if (opciones.npcsCrudos) {
    npcsEsc.crudos(opciones.npcsCrudos);
  } else {
    if (release >= 268) {
      const shimmer = opciones.npcs?.shimmer || [];
      npcsEsc.i32(opciones.npcs?.cantidadShimmer ?? shimmer.length);
      for (const id of shimmer) npcsEsc.i32(id);
    }
    for (const npc of opciones.npcs?.pueblo || []) {
      npcsEsc.bool(true);
      npcsEsc.i32(npc.id ?? 0);
      npcsEsc.texto(npc.nombre ?? '');
      npcsEsc.f32(npc.x ?? 0);
      npcsEsc.f32(npc.y ?? 0);
      npcsEsc.bool(!!npc.sinCasa);
      npcsEsc.i32(npc.casaX ?? 0);
      npcsEsc.i32(npc.casaY ?? 0);
      if (release >= 213) {
        const bits = npc.bitsVariacion ?? (npc.variacion == null ? 0 : 1);
        npcsEsc.u8(bits);
        if ((bits & 1) === 1) npcsEsc.i32(npc.variacion ?? 0);
      }
      if (release >= 315) npcsEsc.bool(!!npc.despawn);
    }
    npcsEsc.bool(false);
    if (release >= 140) {
      for (const npc of opciones.npcs?.sueltos || []) {
        npcsEsc.bool(true);
        npcsEsc.i32(npc.id ?? 0);
        npcsEsc.f32(npc.x ?? 0);
        npcsEsc.f32(npc.y ?? 0);
      }
      npcsEsc.bool(false);
    }
  }

  const entidadesEsc = new Escritor();
  entidadesEsc.i32(0);
  const placasEsc = new Escritor();
  placasEsc.i32(0);

  const casasEsc = new Escritor();
  if (opciones.casasCrudas) {
    casasEsc.crudos(opciones.casasCrudas);
  } else {
    const casas = opciones.casas || [];
    casasEsc.i32(opciones.cantidadCasas ?? casas.length);
    for (const casa of casas) {
      casasEsc.i32(casa.id ?? 0);
      casasEsc.i32(casa.x ?? 0);
      casasEsc.i32(casa.y ?? 0);
    }
  }

  const bestiarioEsc = new Escritor();
  if (opciones.bestiarioCrudo) {
    bestiarioEsc.crudos(opciones.bestiarioCrudo);
  } else {
    const muertes = opciones.bestiario?.muertes || [];
    const vistos = opciones.bestiario?.vistos || [];
    const hablados = opciones.bestiario?.hablados || [];
    bestiarioEsc.i32(opciones.bestiario?.cantidadMuertes ?? muertes.length);
    for (const fila of muertes) {
      bestiarioEsc.texto(fila.nombre);
      bestiarioEsc.i32(fila.cantidad);
    }
    bestiarioEsc.i32(opciones.bestiario?.cantidadVistos ?? vistos.length);
    for (const nombre of vistos) bestiarioEsc.texto(nombre);
    bestiarioEsc.i32(opciones.bestiario?.cantidadHablados ?? hablados.length);
    for (const nombre of hablados) bestiarioEsc.texto(nombre);
  }

  const tiles = opciones.tiles || new Uint8Array(0);
  const cofresBytes = cofresEsc.bytes();
  const cartelesBytes = cartelesEsc.bytes();
  const npcsBytes = npcsEsc.bytes();
  const entidadesBytes = entidadesEsc.bytes();
  const placasBytes = placasEsc.bytes();
  const casasBytes = casasEsc.bytes();
  const bestiarioBytes = bestiarioEsc.bytes();
  const poderes = opciones.poderes || new Uint8Array(0);

  const pieEsc = new Escritor();
  pieEsc.u8(1);
  pieEsc.texto(nombre);
  pieEsc.i32(id);
  const pie = pieEsc.bytes();

  const punteros = Array.from({ length: 11 }, () => 0);
  punteros[0] = inicio;
  punteros[1] = inicio + header.length;
  punteros[2] = punteros[1] + tiles.length;
  punteros[3] = punteros[2] + cofresBytes.length;
  punteros[4] = punteros[3] + cartelesBytes.length;
  punteros[5] = punteros[4] + npcsBytes.length;
  punteros[6] = punteros[5] + entidadesBytes.length;
  punteros[7] = punteros[6] + placasBytes.length;
  punteros[8] = punteros[7] + casasBytes.length;
  punteros[9] = punteros[8] + bestiarioBytes.length;
  punteros[10] = punteros[9] + poderes.length;

  const prologo = new Escritor();
  prologo.i32(release);
  prologo.ascii(opciones.magic ?? 'relogic');
  prologo.u8(2);
  prologo.u32(opciones.revision ?? 4);
  prologo.u64(opciones.favorito ?? 0n);
  prologo.i16(11);
  for (const puntero of punteros) prologo.i32(puntero);
  prologo.i16(0);
  const prefijo = prologo.bytes();
  if (prefijo.length !== inicio) {
    throw new Error(`El prólogo midió ${prefijo.length} y tenía que medir 72.`);
  }

  const archivo = new Uint8Array(punteros[10] + pie.length);
  archivo.set(prefijo, 0);
  archivo.set(header, prefijo.length);
  archivo.set(tiles, punteros[1]);
  archivo.set(cofresBytes, punteros[2]);
  archivo.set(cartelesBytes, punteros[3]);
  archivo.set(npcsBytes, punteros[4]);
  archivo.set(entidadesBytes, punteros[5]);
  archivo.set(placasBytes, punteros[6]);
  archivo.set(casasBytes, punteros[7]);
  archivo.set(bestiarioBytes, punteros[8]);
  archivo.set(poderes, punteros[9]);
  archivo.set(pie, punteros[10]);
  return {
    archivo,
    hasta: punteros[1],
    pie,
    pieDesde: punteros[10],
    punteros,
    cofres: cofresBytes,
    carteles: cartelesBytes,
    npcs: npcsBytes,
    casas: casasBytes,
    bestiario: bestiarioBytes,
  };
}

export async function cifrarPersonaje(plano) {
  const clave = await globalThis.crypto.subtle.importKey(
    'raw',
    CLAVE_PLR,
    { name: 'AES-CBC' },
    false,
    ['encrypt'],
  );
  return new Uint8Array(await globalThis.crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: CLAVE_PLR },
    clave,
    plano,
  ));
}
