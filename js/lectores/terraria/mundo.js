// Mundo .wld: cabecera, cofres, carteles, NPCs, casas y bestiario. El orden es
// el de LoadHeaderFlags y las secciones de TEdit (World.FileV2.cs). Los bloques
// no se parsean: el tamaño sale del puntero. Si la lectura se pasa del puntero
// de los bloques, no mostramos jefes.

import { leerPrologoMundo } from './archivo.js';
import { Cursor } from './cursor.js';
import { MENSAJE_CORTO, MENSAJE_PUNTEROS } from './mensajes.js';
import { leerBestiario, leerCarteles, leerCasas, leerCofres, leerNpcs } from './secciones.js';
import { RELEASE_AVISO, versionVisible } from './versiones.js';

const NOMBRES_SECCION = [
  'Cabecera',
  'Bloques',
  'Cofres',
  'Carteles',
  'NPCs',
  'Entidades',
  'Placas de presión',
  'Casas',
  'Bestiario',
  'Poderes de viaje',
  'Pie',
];

const MAX_LISTA = 4_096;
const MAX_PESCADORES = 500;
const MAX_COPAS = 64;
const MAX_FIESTA = 400;

function acotar(c, n, maximo) {
  if (!Number.isInteger(n) || n < 0 || n > maximo) {
    c.fallar('desmedido');
    return false;
  }
  return true;
}

function textos(c, n, maximo) {
  if (!acotar(c, n, maximo)) return null;
  const salida = [];
  for (let i = 0; i < n; i += 1) {
    salida.push(c.texto());
    if (c.corte) return null;
  }
  return salida;
}

function enteros(c, n, maximo) {
  if (!acotar(c, n, maximo)) return null;
  const salida = [];
  for (let i = 0; i < n; i += 1) {
    salida.push(c.i32());
    if (c.corte) return null;
  }
  return salida;
}

function guidNet(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 16) return '';
  const vista = new DataView(bytes.buffer, bytes.byteOffset, 16);
  const hex = (n, ancho) => n.toString(16).padStart(ancho, '0');
  const a = hex(vista.getUint32(0, true), 8);
  const b = hex(vista.getUint16(4, true), 4);
  const c = hex(vista.getUint16(6, true), 4);
  let resto = '';
  for (let i = 8; i < 16; i += 1) resto += hex(bytes[i], 2);
  return `${a}-${b}-${c}-${resto.slice(0, 4)}-${resto.slice(4)}`;
}

function seccionesDe(punteros, tamano) {
  const conNombre = punteros.length === 11;
  return punteros.map((desde, indice) => {
    const hasta = indice + 1 < punteros.length ? punteros[indice + 1] : tamano;
    return {
      indice,
      nombre: conNombre ? NOMBRES_SECCION[indice] : `Sección ${indice}`,
      desde,
      hasta,
      bytes: hasta - desde,
    };
  });
}

function leerCabecera(c, release) {
  const mundo = {
    nombre: c.texto(),
    semilla: null,
    generador: null,
    guid: null,
    id: null,
    limites: null,
    alto: null,
    ancho: null,
    modo: null,
    semillas: {},
    creacion: null,
    ultimo: null,
    luna: null,
    spawn: null,
    mazmorra: null,
    dia: null,
    tiempo: null,
    fase: null,
    sangre: null,
    eclipse: null,
    carmesi: null,
    jefes: {},
    pueblo: {},
    duro: null,
    partyOfDoom: null,
    angler: [],
    pescador: null,
    mision: null,
    banners: null,
    estandartes: null,
    fiesta: null,
    copas: null,
    minerales: {},
    manifest: null,
    meteoros: null,
    monedas: null,
  };

  if (release >= 179) {
    mundo.semilla = release === 179 ? String(c.i32()) : c.texto();
    mundo.generador = c.u64();
  }
  if (release >= 181) mundo.guid = guidNet(c.bytesCrudos(16));
  mundo.id = c.i32();
  mundo.limites = [c.i32(), c.i32(), c.i32(), c.i32()];
  mundo.alto = c.i32();
  mundo.ancho = c.i32();

  if (release >= 209) {
    mundo.modo = c.i32();
    if (release >= 222) mundo.semillas.borracho = c.bool();
    if (release >= 227) mundo.semillas.worthy = c.bool();
    if (release >= 238) mundo.semillas.aniversario = c.bool();
    if (release >= 239) mundo.semillas.dontStarve = c.bool();
    if (release >= 241) mundo.semillas.notTheBees = c.bool();
    if (release >= 249) mundo.semillas.remix = c.bool();
    if (release >= 266) mundo.semillas.sinTrampas = c.bool();
    if (release >= 267) mundo.semillas.zenith = c.bool();
    else if (release >= 266) mundo.semillas.zenith = Boolean(mundo.semillas.remix && mundo.semillas.borracho);
    if (release >= 302) mundo.semillas.skyblock = c.bool();
  }

  if (c.corte) return null;
  if (release >= 141) mundo.creacion = c.i64();
  if (release >= 284) mundo.ultimo = c.i64();

  mundo.luna = c.u8();
  // Tres X y cuatro estilos de árbol, tres X y cuatro de cueva, tres fondos. No van a un panel.
  for (let i = 0; i < 3 + 4 + 3 + 4 + 3; i += 1) c.i32();
  mundo.spawn = [c.i32(), c.i32()];
  c.f64();
  c.f64();
  mundo.tiempo = c.f64();
  mundo.dia = c.bool();
  mundo.fase = c.i32();
  mundo.sangre = c.bool();
  mundo.eclipse = c.bool();
  mundo.mazmorra = [c.i32(), c.i32()];
  mundo.carmesi = c.bool();

  const jefes = ['ojo', 'devorador', 'esqueleto', 'abeja', 'destructor', 'gemelos', 'esqueletoMayor', 'mecanico', 'plantera', 'golem'];
  for (const clave of jefes) mundo.jefes[clave] = c.bool();
  if (release >= 118) mundo.jefes.reySlime = c.bool();

  mundo.pueblo.duende = c.bool();
  mundo.pueblo.mago = c.bool();
  mundo.pueblo.mecanica = c.bool();
  mundo.jefes.invasionDuende = c.bool();
  mundo.jefes.payaso = c.bool();
  mundo.jefes.escarcha = c.bool();
  mundo.jefes.piratas = c.bool();
  c.bool();
  c.bool();
  c.u8();
  c.i32();
  mundo.duro = c.bool();
  if (release >= 257) mundo.partyOfDoom = c.bool();
  c.i32();
  c.i32();
  c.i32();
  c.f64();
  if (release >= 118) c.f64();
  if (release >= 113) c.u8();
  mundo.lluvia = c.bool();
  c.i32();
  c.f32();
  mundo.minerales.cobalto = c.i32();
  mundo.minerales.mithril = c.i32();
  mundo.minerales.adamantita = c.i32();
  for (let i = 0; i < 8; i += 1) c.u8();
  c.i32();
  c.i16();
  c.f32();
  if (c.corte) return null;

  const nPescadores = c.i32();
  mundo.angler = textos(c, nPescadores, MAX_PESCADORES);
  if (c.corte || mundo.angler == null) return null;
  mundo.pescador = c.bool();
  mundo.mision = c.i32();
  mundo.pueblo.estilista = c.bool();
  if (release >= 140) mundo.pueblo.recaudador = c.bool();
  if (release >= 201) mundo.pueblo.golfista = c.bool();
  if (release >= 107) c.i32();
  if (release >= 108) c.i32();

  const nBanners = c.i16();
  mundo.banners = enteros(c, nBanners, MAX_LISTA);
  if (c.corte || mundo.banners == null) return null;
  if (release >= 289) {
    const n = c.i16();
    if (!acotar(c, n, MAX_LISTA)) return null;
    mundo.estandartes = n;
    for (let i = 0; i < n; i += 1) c.u16();
    if (c.corte) return null;
  }

  if (release >= 140) c.bool();
  mundo.jefes.fishron = c.bool();
  if (release >= 140) {
    mundo.jefes.marcianos = c.bool();
    mundo.jefes.cultista = c.bool();
    mundo.jefes.senorLuna = c.bool();
  }
  mundo.jefes.reyCalabaza = c.bool();
  mundo.jefes.arbolLuto = c.bool();
  mundo.jefes.reinaHielo = c.bool();
  mundo.jefes.papaNk1 = c.bool();
  mundo.jefes.arbolNavidad = c.bool();
  if (release >= 140) {
    mundo.jefes.pilarSolar = c.bool();
    mundo.jefes.pilarVortex = c.bool();
    mundo.jefes.pilarNebula = c.bool();
    mundo.jefes.pilarStardust = c.bool();
    c.bool();
    c.bool();
    c.bool();
    c.bool();
    mundo.jefes.apocalipsis = c.bool();
  }
  if (c.corte) return null;

  if (release >= 170) {
    const manual = c.bool();
    const genuina = c.bool();
    c.i32();
    const n = c.i32();
    if (!acotar(c, n, MAX_FIESTA)) return null;
    for (let i = 0; i < n; i += 1) c.i32();
    mundo.fiesta = { manual, genuina, npcs: n };
  }
  if (release >= 174) {
    mundo.jefes.arena = c.bool();
    c.i32();
    c.f32();
    c.f32();
  }
  if (release >= 178) {
    mundo.pueblo.tabernero = c.bool();
    mundo.jefes.ejercito1 = c.bool();
    mundo.jefes.ejercito2 = c.bool();
    mundo.jefes.ejercito3 = c.bool();
  }
  if (release > 194) c.u8();
  if (release >= 215) c.u8();
  if (release >= 195) {
    c.u8();
    c.u8();
    c.u8();
  }
  if (release >= 204) mundo.pueblo.libro = c.bool();
  if (release >= 207) {
    const enfriamiento = c.i32();
    mundo.pueblo.faroles = c.bool();
    c.bool();
    c.bool();
    mundo.pueblo.farolesEnfriamiento = enfriamiento;
  }
  if (release >= 211) {
    const n = c.i32();
    mundo.copas = enteros(c, n, MAX_COPAS);
    if (mundo.copas == null) return null;
  }
  if (release >= 212) {
    mundo.pueblo.halloweenForzado = c.bool();
    mundo.pueblo.navidadForzada = c.bool();
  }
  if (release >= 216) {
    mundo.minerales.cobre = c.i32();
    mundo.minerales.hierro = c.i32();
    mundo.minerales.plata = c.i32();
    mundo.minerales.oro = c.i32();
  }
  if (release >= 217) {
    mundo.pueblo.gato = c.bool();
    mundo.pueblo.perro = c.bool();
    mundo.pueblo.conejo = c.bool();
  }
  if (release >= 223) {
    mundo.jefes.emperatriz = c.bool();
    mundo.jefes.reinaSlime = c.bool();
  }
  if (release >= 240) mundo.jefes.deerclops = c.bool();
  if (release >= 250) mundo.pueblo.slimeAzul = c.bool();
  if (release >= 251) {
    const claves = ['mercader', 'demoledor', 'fiesta', 'tintorero', 'trufa', 'armeria', 'enfermera', 'princesa'];
    for (const clave of claves) mundo.pueblo[clave] = c.bool();
  }
  if (release >= 259) mundo.pueblo.libro2 = c.bool();
  if (release >= 260) mundo.pueblo.alforja = c.bool();
  if (release >= 261) {
    const claves = ['slimeVerde', 'slimeViejo', 'slimePurpura', 'slimeArcoiris', 'slimeRojo', 'slimeAmarillo', 'slimeCobre'];
    for (const clave of claves) mundo.pueblo[clave] = c.bool();
  }
  if (release >= 264) {
    mundo.atardecer = c.bool();
    mundo.relojLunar = c.u8();
  }
  if (release >= 287) {
    mundo.pueblo.halloweenSiempre = c.bool();
    mundo.pueblo.navidadSiempre = c.bool();
  }
  if (release >= 288) mundo.semillas.vampiro = c.bool();
  if (release >= 296) mundo.semillas.infectada = c.bool();
  if (release >= 291) {
    mundo.meteoros = c.i32();
    mundo.monedas = c.i32();
  }
  if (release >= 297) {
    mundo.semillas.equipos = c.bool();
    const n = c.u8();
    for (let i = 0; i < n; i += 1) {
      c.i16();
      c.i16();
    }
  }
  if (release >= 304) mundo.semillas.mazmorrasDobles = c.bool();
  if (release >= 323) {
    mundo.semillas.masRayos = c.bool();
    mundo.semillas.sinRayos = c.bool();
  }
  // TEdit lo lee acá, después de los rayos y antes del manifest. No junto a las otras semillas.
  if (release >= 328) mundo.semillas.noSpiders = c.bool();
  if (release >= 299 && release < 313) c.u32();
  if (release >= 299) mundo.manifest = c.texto();
  if (c.corte) return null;
  return mundo;
}

export function leerPie(pie, nombre, id) {
  if (!(pie instanceof Uint8Array) || pie.length < 6) {
    return { coincide: false, motivo: 'el pie no está en el archivo' };
  }
  const c = new Cursor(pie);
  const marca = c.u8();
  const titulo = c.texto();
  const worldId = c.i32();
  if (c.corte) return { coincide: false, motivo: 'el pie está cortado' };
  if (marca !== 1) return { coincide: false, motivo: 'el pie no arranca en verdadero' };
  if (titulo !== nombre || worldId !== id) {
    return { coincide: false, motivo: 'el nombre o el id del pie no coinciden con la cabecera' };
  }
  return { coincide: true, motivo: '' };
}

function bytesDeSeccion(bytes, desde, hasta, extra) {
  if (bytes instanceof Uint8Array && desde >= 0 && hasta >= desde && hasta <= bytes.length) {
    return bytes.subarray(desde, hasta);
  }
  if (extra instanceof Uint8Array) return extra;
  return null;
}

export function leerMundo(bytes, tamano, pie, rangos, omitidos) {
  const avisos = [];
  const prologo = leerPrologoMundo(bytes, tamano);
  if (prologo.error) return { ok: false, error: prologo.error, advertencias: [] };

  const peso = Number.isFinite(tamano) ? tamano : bytes.length;
  const secciones = seccionesDe(prologo.punteros, peso);
  const base = {
    clase: 'mundo',
    release: prologo.release,
    version: versionVisible(prologo.release),
    magic: prologo.magic,
    chino: prologo.chino,
    revision: prologo.revision,
    favorito: prologo.favorito,
    secciones,
    tamano: peso,
    cabeceraOk: false,
    desconocidos: 0,
  };
  if (prologo.punteros.length !== 11) {
    avisos.push(`Este mundo trae ${prologo.punteros.length} secciones. La 1.4 que conocemos trae 11, así que no leo la cabecera para no correr los jefes.`);
    return { ok: true, advertencias: avisos, datos: base };
  }
  if (prologo.chino) avisos.push('La cabecera dice xindong. Es la variante china y la leemos con el mismo orden.');
  if (prologo.release > RELEASE_AVISO) {
    avisos.push(`El release ${prologo.release} es más nuevo que el 318. Lo leemos con las reglas conocidas: si el juego metió un campo en el medio, algo puede quedar corrido.`);
  }

  const limite = prologo.punteros[1];
  const inicio = prologo.punteros[0];
  if (limite > bytes.length || inicio > bytes.length) {
    return { ok: false, error: MENSAJE_CORTO, advertencias: avisos };
  }
  const c = new Cursor(bytes, inicio, limite);
  const cabecera = leerCabecera(c, prologo.release);
  if (!cabecera || c.corte || c.i > limite) {
    avisos.push('La cabecera no cae en el puntero de los bloques. No muestro jefes ni el pueblo, para no mostrarlos corridos.');
    return { ok: true, advertencias: avisos, datos: base };
  }
  const desconocidos = limite - c.i;
  if (desconocidos > 0) {
    avisos.push(`Quedaron ${desconocidos} bytes de cabecera sin nombre. No los interpretamos.`);
  }

  let pieLeido = null;
  if (pie instanceof Uint8Array) {
    pieLeido = leerPie(pie, cabecera.nombre, cabecera.id);
    if (!pieLeido.coincide) avisos.push(`El pie no cierra: ${pieLeido.motivo}. El archivo puede estar cortado.`);
  }

  let cofres = null;
  let carteles = null;
  let npcs = null;
  let casas = null;
  let bestiario = null;
  const omitido = (nombre) => Array.isArray(omitidos) && omitidos.includes(nombre);
  if (omitido('cofres')) {
    avisos.push('La sección de cofres es demasiado grande para pedirla. El tamaño sigue en el panel de secciones.');
  }
  if (omitido('carteles')) {
    avisos.push('La sección de carteles es demasiado grande para pedirla. El tamaño sigue en el panel de secciones.');
  }
  if (omitido('npcs')) {
    avisos.push('La sección de NPCs es demasiado grande para pedirla. El tamaño sigue en el panel de secciones.');
  }
  if (omitido('casas')) {
    avisos.push('La sección de casas es demasiado grande para pedirla. El tamaño sigue en el panel de secciones.');
  }
  if (omitido('bestiario')) {
    avisos.push('La sección del bestiario es demasiado grande para pedirla. El tamaño sigue en el panel de secciones.');
  }
  if (prologo.punteros.length === 11) {
    if (!omitido('cofres')) {
      const cofresBytes = bytesDeSeccion(bytes, prologo.punteros[2], prologo.punteros[3], rangos?.cofres);
      const leidoCofres = leerCofres(cofresBytes, prologo.release);
      avisos.push(...leidoCofres.avisos);
      if (leidoCofres.ok) cofres = leidoCofres.cofres;
    }
    if (!omitido('carteles')) {
      const cartelesBytes = bytesDeSeccion(bytes, prologo.punteros[3], prologo.punteros[4], rangos?.carteles);
      const leidoCarteles = leerCarteles(cartelesBytes, prologo.release);
      avisos.push(...leidoCarteles.avisos);
      if (leidoCarteles.ok) carteles = leidoCarteles.carteles;
    }
    if (!omitido('npcs')) {
      const npcsBytes = bytesDeSeccion(bytes, prologo.punteros[4], prologo.punteros[5], rangos?.npcs);
      const leidoNpcs = leerNpcs(npcsBytes, prologo.release);
      avisos.push(...leidoNpcs.avisos);
      if (leidoNpcs.ok) npcs = leidoNpcs.npcs;
    }
    if (!omitido('casas')) {
      const casasBytes = bytesDeSeccion(bytes, prologo.punteros[7], prologo.punteros[8], rangos?.casas);
      const leidoCasas = leerCasas(casasBytes);
      avisos.push(...leidoCasas.avisos);
      if (leidoCasas.ok) casas = leidoCasas.casas;
    }

    if (prologo.release >= 210 && !omitido('bestiario')) {
      const bestiarioBytes = bytesDeSeccion(bytes, prologo.punteros[8], prologo.punteros[9], rangos?.bestiario);
      const leidoBestiario = leerBestiario(bestiarioBytes);
      avisos.push(...leidoBestiario.avisos);
      if (leidoBestiario.ok) bestiario = leidoBestiario.bestiario;
    }
  }

  return {
    ok: true,
    advertencias: avisos,
    datos: {
      ...base,
      ...cabecera,
      cabeceraOk: true,
      desconocidos,
      pie: pieLeido,
      cofres,
      carteles,
      npcs,
      casas,
      bestiario,
    },
  };
}
