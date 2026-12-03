// Lector de Kittens Game. El sobre y los campos salen de docs/FORMATOS/kittens-game.md,
// commit 781e379 del juego. Los name se muestran crudos: es.json es WET PAWS.
// No migra un save viejo. Un esquema distinto de 15 se avisa y se muestra como viene.

import { LIMITE_CODIGO } from '../../nucleo/decodificar.js';
import {
  decompressFromBase64,
  decompressFromUTF16,
} from './lz.js';

export const MENSAJE_DANADO = 'Este texto parece de Kittens Game, pero está dañado. Volvé a copiar el export entero.';
export const MENSAJE_GRANDE = 'Este texto parece de Kittens Game, pero al abrirlo queda demasiado grande para leerlo sin trabar el navegador.';
export const MENSAJE_NO = 'Este texto no es un export de Kittens Game.';

const VERSION_CONOCIDA = 15;
const MAX_SOBRE = 800_000;
const LIMITE_JSON = 6_000_000;
const MAX_RECORRIDO = 80_000;
const MAX_PANTALLA = 400;
const MAX_NOMBRES = 1_500;
const MAX_EXPORT = 2_000;
const MAX_AVISOS = 12;
const AVISO_CORTE = 'Hay más avisos. Corté la lista para que no tape la partida.';

// Índices del ssn, en el orden que documenta el formato. No son los títulos de es.json.
const NOMBRES = ['Angel', 'Charlie', 'Mittens', 'Oreo', 'Lily', 'Ellie', 'Amber', 'Molly', 'Jasper', 'Oscar', 'Theo', 'Maddie', 'Cassie', 'Timber', 'Meeko', 'Micha', 'Tami', 'Plato', 'Bea', 'Cedar', 'Cleo', 'Dali', 'Fiona', 'Hazel', 'Iggi', 'Jasmine', 'Kali', 'Luna', 'Reilly', 'Reo', 'Rikka', 'Ruby', 'Tammy', 'Amy', 'Henry'];
const APELLIDOS = ['Smoke', 'Dust', 'Chalk', 'Fur', 'Clay', 'Paws', 'Tails', 'Sand', 'Scratch', 'Berry', 'Shadow', 'Ash', 'Bark', 'Bowl', 'Brass', 'Dusk', 'Gaze', 'Gleam', 'Grass', 'Moss', 'Plaid', 'Puff', 'Rain', 'Silk', 'Silver', 'Speck', 'Stripes', 'Tingle', 'Wool', 'Yarn', 'Snail', 'Rabbit'];
const RASGOS = ['scientist', 'manager', 'engineer', 'merchant', 'wise', 'metallurgist', 'chemist', 'none'];
const OFICIOS = ['woodcutter', 'farmer', 'scholar', 'hunter', 'miner', 'priest', 'geologist', 'engineer', 'ambassador'];
const ESTACIONES = ['primavera', 'verano', 'otoño', 'invierno'];

const CLAVES = new Set([
  'saveVersion', 'server', 'resources', 'res', 'village', 'calendar', 'console',
  'telemetry', 'challenges', 'workshop', 'diplomacy', 'buildings', 'bldData',
  'cathPollution', 'science', 'achievements', 'ach', 'religion', 'space', 'time',
  'prestige', 'stats', 'statsCurrent', 'void', 'game',
]);

const NOTAS = [
  'Los name son los id internos del juego. Los títulos en español están en es.json, que es WET PAWS, y no se copian.',
  'saveVersion es el esquema. En este commit es 15. No es la versión 1.6.1.6 del juego, que no viaja en el archivo.',
  'Un esquema distinto de 15 se muestra como viene. No se corre migrateSave. El escalón 12 no es una función pura del JSON.',
  'El nombre de un gatito comprimido sale del índice del ssn y de las listas de este commit. Si el save trae name y surname, se usan esos. Si hay seed, el juego regenera los datos desde la semilla: acá se muestra el ssn, no esa regeneración.',
  'Los números son el float del archivo. Pasado el entero seguro, esa es toda la precisión que hay.',
  'telemetry.guid no se incluye: identifica la partida en KGNet y no aporta a la lectura.',
  'Las opciones, los filtros de la consola, res y bldData no se listan: son presentación.',
  'En la pantalla, los recursos sin valor y sin desbloquear, y los edificios en cero, no se muestran. En este archivo van los que entraron en el recorte.',
  'averageKittens y timePlayed se recalculan cuando el juego los muestra. Acá está el val guardado.',
];

let abiertoDelTurno = null;
let marcaAbierta = 0;

function recordar(texto, abierto) {
  marcaAbierta += 1;
  const marca = marcaAbierta;
  abiertoDelTurno = { texto, abierto, marca };
  queueMicrotask(() => {
    if (abiertoDelTurno && abiertoDelTurno.marca === marca) abiertoDelTurno = null;
  });
}

function tomar(texto) {
  const guardado = abiertoDelTurno;
  if (!guardado || guardado.texto !== texto) return null;
  abiertoDelTurno = null;
  return guardado.abierto;
}

function esObjeto(valor) {
  return valor != null && typeof valor === 'object' && !Array.isArray(valor);
}

function tiene(obj, clave) {
  return esObjeto(obj) && Object.prototype.hasOwnProperty.call(obj, clave);
}

function finito(valor) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return null;
  return Object.is(valor, -0) ? 0 : valor;
}

function textoDe(valor, maximo = 240) {
  if (typeof valor !== 'string') return null;
  if (valor.length <= maximo) return valor;
  return `${valor.slice(0, maximo)}…`;
}

function siNo(valor) {
  if (valor === true) return 'sí';
  if (valor === false) return 'no';
  return 'no viene';
}

function crearAvisos() {
  const lista = [];
  return {
    lista,
    agregar(mensaje) {
      if (lista.length >= MAX_AVISOS) {
        if (lista[lista.length - 1] !== AVISO_CORTE) lista.push(AVISO_CORTE);
        return;
      }
      lista.push(mensaje);
    },
  };
}

function terminaComoCookie(texto) {
  if (texto.length < 5) return false;
  const cola = texto.slice(-80);
  return /!END!/i.test(cola) || /%21END%21/i.test(cola);
}

function alfabetoBase64(texto) {
  if (!texto || texto.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+=*$/.test(texto);
}

function puedeUtf16(texto) {
  if (!texto) return false;
  // Un UTF-16 largo cierra con espacio. Sin ese cierre no lo abrimos: un
  // pegado enorme de otra cosa no pasa por el descompresor.
  if (texto.length > 20_000 && !texto.endsWith(' ')) return false;
  for (let i = 0; i < texto.length; i += 1) {
    if (texto.charCodeAt(i) < 32) return false;
  }
  return true;
}

function pareceDanado(texto) {
  const cabeza = texto.slice(0, 800);
  if (cabeza.includes('"saveVersion"')) return true;
  return cabeza.includes('"resources"') && cabeza.includes('"village"');
}

function versionKittens(obj) {
  return typeof obj.saveVersion === 'number' && Number.isFinite(obj.saveVersion);
}

function recursosConForma(lista) {
  if (!Array.isArray(lista)) return false;
  const tope = Math.min(lista.length, 5);
  if (tope === 0) return true;
  for (let i = 0; i < tope; i += 1) {
    const item = lista[i];
    if (!esObjeto(item) || typeof item.name !== 'string') return false;
  }
  return true;
}

function esKittens(obj) {
  if (!esObjeto(obj)) return false;
  if (versionKittens(obj)) return true;
  if (!recursosConForma(obj.resources)) return false;
  return obj.village != null || obj.buildings != null || obj.science != null;
}

function esTrimps(obj) {
  if (!esObjeto(obj) || !esObjeto(obj.global)) return false;
  const version = typeof obj.global.version === 'number' || typeof obj.global.stringVersion === 'string';
  if (!version) return false;
  if (versionKittens(obj) || esKittens(obj)) return false;
  return true;
}

function descomprimir(fn) {
  try {
    const plano = fn();
    return typeof plano === 'string' ? plano : null;
  } catch {
    return null;
  }
}

function abrirJson(texto, sobre) {
  if (texto.length > LIMITE_JSON) return { tipo: 'grande', sobre };
  let save;
  try {
    save = JSON.parse(texto);
  } catch {
    return pareceDanado(texto) ? { tipo: 'danado', sobre } : { tipo: 'no' };
  }
  if (!esObjeto(save)) return pareceDanado(texto) ? { tipo: 'danado', sobre } : { tipo: 'no' };
  if (esTrimps(save)) return { tipo: 'no' };
  if (!esKittens(save)) return { tipo: 'no' };
  return { tipo: 'ok', sobre, save };
}

function leerPlano(plano, sobre) {
  if (typeof plano !== 'string' || !plano.startsWith('{')) return { tipo: 'no' };
  return abrirJson(plano, sobre);
}

function abrir(texto) {
  const original = String(texto ?? '');
  if (original.length > LIMITE_CODIGO) return { tipo: 'no' };
  if (original.trim() === '') return { tipo: 'vacio' };
  const sinMarca = original.charCodeAt(0) === 0xfeff ? original.slice(1) : original;
  const recortado = sinMarca.trim();
  if (recortado.startsWith('{')) return abrirJson(recortado, 'json');
  // El export de Cookie Clicker cierra con !END!. No es el alfabeto Base64
  // de LZString, y abrirlo de nuevo trabaría el botón en un save grande.
  if (terminaComoCookie(sinMarca)) return { tipo: 'no' };
  if (sinMarca.length > MAX_SOBRE) return { tipo: 'no' };

  const compacto = sinMarca.replace(/\s/g, '');
  if (alfabetoBase64(compacto)) {
    const leido = leerPlano(descomprimir(() => decompressFromBase64(compacto)), 'base64');
    if (leido.tipo !== 'no') return leido;
  }
  if (puedeUtf16(sinMarca)) {
    const leido = leerPlano(descomprimir(() => decompressFromUTF16(sinMarca)), 'utf16');
    if (leido.tipo !== 'no') return leido;
  }
  return { tipo: 'no' };
}

function confianzaDe(abierto) {
  if (abierto.tipo === 'ok') return 0.96;
  if (abierto.tipo === 'danado' || abierto.tipo === 'grande') return 0.74;
  return 0;
}

export function detectar(texto) {
  try {
    const abierto = abrir(texto);
    recordar(texto, abierto);
    return confianzaDe(abierto);
  } catch {
    return 0;
  }
}

function leerNumero(item, clave, siFalta) {
  if (!tiene(item, clave)) return { valor: siFalta, raro: false, presente: false };
  const valor = finito(item[clave]);
  if (valor == null) return { valor: null, raro: true, presente: true };
  return { valor, raro: false, presente: true };
}

function leerBool(item, clave, siFalta) {
  if (!tiene(item, clave)) return { valor: siFalta, raro: false, presente: false };
  if (typeof item[clave] !== 'boolean') return { valor: null, raro: true, presente: true };
  return { valor: item[clave], raro: false, presente: true };
}

function recorrer(lista, maximo, fn) {
  if (!Array.isArray(lista)) return { total: null, vistos: 0 };
  const tope = Math.min(lista.length, maximo);
  for (let i = 0; i < tope; i += 1) fn(lista[i], i);
  return { total: lista.length, vistos: tope };
}

function avisarRecorte(avisos, total, vistos, que) {
  if (total != null && total > vistos) {
    avisos.agregar(`${que} trae ${total} entradas. Leí las primeras ${vistos}.`);
  }
}

function avisarRaros(avisos, raros, seccion) {
  if (raros > 0) {
    avisos.agregar(`En ${seccion} hay valores que no son un número o un sí/no. Esos puestos quedan marcados y no los paso a cero.`);
  }
}

function nombreEn(lista, indice) {
  if (!Number.isInteger(indice) || indice < 0) return null;
  return lista[indice] || null;
}

function desempaquetarSsn(valor) {
  if (!Number.isSafeInteger(valor) || valor < 0) return null;
  const indices = [];
  let resto = valor;
  for (let i = 0; i < 7; i += 1) {
    const parte = resto % 100;
    resto = (resto - parte) / 100;
    indices.push(parte);
  }
  return {
    nombre: indices[0],
    apellido: indices[1],
    edad: indices[2],
    rasgo: indices[3],
    color: indices[4],
    variedad: indices[5],
    rareza: indices[6],
    sobra: resto !== 0,
  };
}

function leerGatito(raw) {
  if (!esObjeto(raw)) return null;
  const ssn = tiene(raw, 'ssn') ? desempaquetarSsn(raw.ssn) : null;
  const ssnRaro = tiene(raw, 'ssn') && ssn == null;
  let nombre = typeof raw.name === 'string' ? raw.name : null;
  let apellido = typeof raw.surname === 'string' ? raw.surname : null;
  if (nombre == null && ssn) nombre = nombreEn(NOMBRES, ssn.nombre);
  if (apellido == null && ssn) apellido = nombreEn(APELLIDOS, ssn.apellido);
  const edad = tiene(raw, 'age') ? finito(raw.age) : (ssn ? ssn.edad : null);
  let rasgo = esObjeto(raw.trait) && typeof raw.trait.name === 'string' ? raw.trait.name : null;
  if (rasgo == null && ssn) rasgo = nombreEn(RASGOS, ssn.rasgo);
  let oficio = null;
  if (typeof raw.job === 'string') oficio = raw.job;
  else if (typeof raw.job === 'number' && Number.isFinite(raw.job)) {
    oficio = nombreEn(OFICIOS, raw.job) || `#${raw.job}`;
  }
  const nombreMostrado = nombre == null && ssn ? `índice ${ssn.nombre}` : nombre;
  const apellidoMostrado = apellido == null && ssn ? `índice ${ssn.apellido}` : apellido;
  const visible = [nombreMostrado, apellidoMostrado].filter((parte) => parte).join(' ');
  return {
    nombre: nombreMostrado,
    apellido: apellidoMostrado,
    visible: visible || 'sin nombre',
    edad,
    rasgo: rasgo || (ssn ? `índice ${ssn.rasgo}` : null),
    oficio,
    exp: finito(raw.exp),
    rango: finito(raw.rank),
    lider: raw.isLeader === true,
    semilla: tiene(raw, 'seed') ? finito(raw.seed) : null,
    color: ssn ? ssn.color : finito(raw.color),
    variedad: ssn ? ssn.variedad : finito(raw.variety),
    rareza: ssn ? ssn.rareza : finito(raw.rarity),
    ssnRaro,
    ssnSobra: Boolean(ssn?.sobra),
    conSemilla: tiene(raw, 'seed'),
  };
}

function leerRecursos(lista, avisos) {
  const filas = [];
  const visibles = [];
  let raros = 0;
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') {
      raros += 1;
      return;
    }
    const valor = leerNumero(item, 'value', null);
    const unlocked = leerBool(item, 'unlocked', false);
    if (valor.raro || unlocked.raro) raros += 1;
    const fila = {
      name: textoDe(item.name, 200) || item.name.slice(0, 200),
      valor: valor.valor,
      valorRaro: valor.raro,
      unlocked: unlocked.valor === true,
      oculto: tiene(item, 'isHidden') ? item.isHidden === true : null,
      ocultoCraft: tiene(item, 'isHiddenFromCrafting') ? item.isHiddenFromCrafting === true : null,
    };
    const seVe = fila.valorRaro || fila.unlocked || (fila.valor != null && fila.valor !== 0);
    if (filas.length < MAX_EXPORT) filas.push(fila);
    if (seVe && visibles.length < MAX_PANTALLA) visibles.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'Los recursos');
  if (recorrido.total != null && recorrido.total > MAX_EXPORT) {
    avisos.agregar(`En la descarga van los primeros ${MAX_EXPORT} recursos. El resto no entró.`);
  }
  avisarRaros(avisos, raros, 'los recursos');
  return { filas, visibles, total: recorrido.total };
}

function buscarRecurso(filas, name) {
  return filas.find((fila) => fila.name === name) || null;
}

function leerEdificios(lista, avisos) {
  const filas = [];
  const visibles = [];
  let raros = 0;
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') {
      raros += 1;
      return;
    }
    const val = leerNumero(item, 'val', 0);
    const on = leerNumero(item, 'on', 0);
    const stage = leerNumero(item, 'stage', 0);
    const unlocked = leerBool(item, 'unlocked', false);
    const jammed = leerBool(item, 'jammed', false);
    if (val.raro || on.raro || stage.raro || unlocked.raro || jammed.raro) raros += 1;
    const fila = {
      name: textoDe(item.name, 200) || item.name.slice(0, 200),
      val: val.valor,
      on: on.valor,
      stage: stage.valor,
      unlocked: unlocked.valor,
      jammed: jammed.valor,
      auto: tiene(item, 'isAutomationEnabled') ? item.isAutomationEnabled : null,
      raro: val.raro || on.raro,
    };
    const seVe = fila.raro || (fila.val != null && fila.val !== 0) || (fila.on != null && fila.on !== 0);
    if (filas.length < MAX_EXPORT) filas.push(fila);
    if (seVe && visibles.length < MAX_PANTALLA) visibles.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'Los edificios');
  avisarRaros(avisos, raros, 'los edificios');
  return { filas, visibles, total: recorrido.total };
}

function leerCatalogo(lista, avisos, que, campos) {
  const filas = [];
  let raros = 0;
  let investigadas = 0;
  let bloqueadas = 0;
  const nombres = [];
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') {
      raros += 1;
      return;
    }
    const fila = { name: textoDe(item.name, 200) || item.name.slice(0, 200) };
    for (const campo of campos) {
      if (campo === 'researched' || campo === 'unlocked' || campo === 'blocked' || campo === 'active' || campo === 'reached' || campo === 'collapsed') {
        const leido = leerBool(item, campo, false);
        fila[campo] = leido.valor;
        if (leido.raro) raros += 1;
      } else {
        const leido = leerNumero(item, campo, campo === 'val' || campo === 'on' ? 0 : null);
        fila[campo] = leido.valor;
        fila[`${campo}Presente`] = leido.presente;
        if (leido.raro) {
          raros += 1;
          fila.raro = true;
        }
      }
    }
    if (fila.researched === true) {
      investigadas += 1;
      if (nombres.length < MAX_NOMBRES) {
        nombres.push(fila.blocked === true ? `${fila.name} · bloqueada` : fila.name);
      }
    }
    if (fila.blocked === true) bloqueadas += 1;
    if (filas.length < MAX_EXPORT) filas.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, que);
  avisarRaros(avisos, raros, que.toLowerCase());
  return {
    filas,
    total: recorrido.total,
    investigadas,
    bloqueadas,
    nombres,
    nombresCortados: investigadas > nombres.length,
  };
}

function leerLogros(lista, avisos) {
  const filas = [];
  const nombres = [];
  let desbloqueados = 0;
  let raros = 0;
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') {
      raros += 1;
      return;
    }
    const unlocked = leerBool(item, 'unlocked', false);
    const estrella = leerBool(item, 'starUnlocked', false);
    if (unlocked.raro || estrella.raro) raros += 1;
    const fila = {
      name: textoDe(item.name, 200) || item.name.slice(0, 200),
      unlocked: unlocked.valor === true,
      estrella: estrella.valor === true,
    };
    if (fila.unlocked) {
      desbloqueados += 1;
      if (nombres.length < MAX_NOMBRES) nombres.push(fila.estrella ? `${fila.name} · estrella` : fila.name);
    }
    if (filas.length < MAX_EXPORT) filas.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'Los logros');
  avisarRaros(avisos, raros, 'los logros');
  return { filas, total: recorrido.total, desbloqueados, nombres };
}

function leerInsignias(lista, avisos) {
  const filas = [];
  const nombres = [];
  let desbloqueadas = 0;
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') return;
    const unlocked = item.unlocked === true;
    const fila = { name: textoDe(item.name, 200) || item.name.slice(0, 200), unlocked };
    if (unlocked) {
      desbloqueadas += 1;
      if (nombres.length < MAX_NOMBRES) nombres.push(fila.name);
    }
    if (filas.length < MAX_EXPORT) filas.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'Las insignias');
  return { filas, total: recorrido.total, desbloqueadas, nombres };
}

function leerMejorasReligion(religion, avisos) {
  const grupos = [
    ['zu', 'ziggurat'],
    ['ru', 'religión'],
    ['tu', 'trascendencia'],
    ['pact', 'pacto'],
  ];
  const filas = [];
  const activas = [];
  if (!esObjeto(religion)) return { filas, activas };
  for (const [clave, grupo] of grupos) {
    if (!tiene(religion, clave)) continue;
    if (!Array.isArray(religion[clave])) {
      avisos.agregar(`religion.${clave} no es una lista. No la leí.`);
      continue;
    }
    const leido = leerCatalogo(religion[clave], avisos, `religion.${clave}`, ['val', 'on', 'unlocked']);
    for (const fila of leido.filas) {
      const puesta = { ...fila, grupo };
      if (filas.length < MAX_EXPORT) filas.push(puesta);
      const seVe = puesta.raro || (puesta.val != null && puesta.val !== 0) || (puesta.on != null && puesta.on !== 0);
      if (seVe && activas.length < MAX_PANTALLA) activas.push(puesta);
    }
  }
  return { filas, activas };
}

function leerPlanetas(lista, avisos) {
  const filas = [];
  const visibles = [];
  const recorrido = recorrer(lista, 200, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') return;
    const edificios = [];
    const edificiosVisibles = [];
    if (Array.isArray(item.buildings)) {
      for (const edificio of item.buildings) {
        if (!esObjeto(edificio) || typeof edificio.name !== 'string') continue;
        const val = leerNumero(edificio, 'val', 0);
        const on = leerNumero(edificio, 'on', 0);
        const fila = {
          name: textoDe(edificio.name, 200) || edificio.name.slice(0, 200),
          val: val.valor,
          on: on.valor,
        };
        if (edificios.length < 200) edificios.push(fila);
        if (val.valor != null && val.valor !== 0 && edificiosVisibles.length < 80) edificiosVisibles.push(fila);
      }
    }
    const fila = {
      name: textoDe(item.name, 200) || item.name.slice(0, 200),
      reached: item.reached === true,
      unlocked: item.unlocked === true,
      routeDays: finito(item.routeDays),
      edificios,
      edificiosVisibles,
    };
    filas.push(fila);
    if (fila.reached || fila.unlocked) visibles.push(fila);
  });
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'Los planetas');
  return { filas, visibles };
}

function leerAldea(village, avisos) {
  const vacio = {
    maxKittens: null,
    oficios: [],
    oficiosVisibles: [],
    total: null,
    muestra: [],
    lider: null,
    lideres: 0,
    mapa: null,
    bioma: null,
    biomaAnterior: null,
  };
  if (village == null) return vacio;
  if (!esObjeto(village)) {
    avisos.agregar('village no es un objeto. No leí la aldea.');
    return vacio;
  }
  const oficios = [];
  const oficiosVisibles = [];
  if (tiene(village, 'jobs')) {
    if (!Array.isArray(village.jobs)) avisos.agregar('village.jobs no es una lista.');
    else {
      for (const oficio of village.jobs) {
        if (!esObjeto(oficio) || typeof oficio.name !== 'string') continue;
        const valor = leerNumero(oficio, 'value', 0);
        const fila = { name: textoDe(oficio.name, 80) || oficio.name.slice(0, 80), valor: valor.valor };
        if (oficios.length < 80) oficios.push(fila);
        if (valor.valor != null && valor.valor > 0 && oficiosVisibles.length < 40) oficiosVisibles.push(fila);
      }
    }
  }
  const muestra = [];
  let lider = null;
  let lideres = 0;
  let ssnRaros = 0;
  const gatitos = village.kittens;
  const recorrido = recorrer(gatitos, MAX_RECORRIDO, (item) => {
    const gatito = leerGatito(item);
    if (!gatito) return;
    if (gatito.ssnRaro) ssnRaros += 1;
    if (gatito.lider) {
      lideres += 1;
      if (!lider) lider = gatito;
    }
    if (muestra.length < MAX_NOMBRES) muestra.push(gatito);
  });
  if (ssnRaros > 0) avisos.agregar('Hay gatitos con un ssn que no entra en un entero seguro. No los desempaqueté.');
  avisarRecorte(avisos, recorrido.total, recorrido.vistos, 'La aldea');
  if (recorrido.total != null && recorrido.total > muestra.length) {
    avisos.agregar(`En la descarga van los primeros ${muestra.length} gatitos. El conteo sigue siendo ${recorrido.total}.`);
  }
  let mapa = null;
  if (tiene(village, 'map')) {
    if (!esObjeto(village.map)) avisos.agregar('village.map no es un objeto.');
    else {
      mapa = {
        hqLevel: finito(village.map.hqLevel),
        energy: finito(village.map.energy),
        explorersLevel: finito(village.map.explorersLevel),
      };
    }
  }
  return {
    maxKittens: finito(village.maxKittens),
    oficios,
    oficiosVisibles,
    total: recorrido.total,
    muestra,
    lider,
    lideres,
    mapa,
    bioma: typeof village.currentBiome === 'string' ? village.currentBiome : null,
    biomaAnterior: typeof village.lastBiome === 'string' ? village.lastBiome : null,
  };
}

function leerCola(lista, avisos) {
  const filas = [];
  const recorrido = recorrer(lista, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item)) return;
    if (filas.length >= MAX_PANTALLA) return;
    filas.push({
      name: typeof item.name === 'string' ? (textoDe(item.name, 200) || item.name.slice(0, 200)) : 'sin name',
      type: typeof item.type === 'string' ? textoDe(item.type, 80) : null,
      valor: finito(item.value),
      label: typeof item.label === 'string' ? textoDe(item.label, 200) : null,
    });
  });
  if (Array.isArray(lista) && lista.length > filas.length) {
    avisos.agregar(`La cola trae ${lista.length} ítems. En pantalla van los primeros ${filas.length}.`);
  }
  return { filas, total: recorrido.total };
}

function leerReserva(reserves, avisos) {
  if (reserves == null) return null;
  if (!esObjeto(reserves)) {
    avisos.agregar('La reserva del desafío no es un objeto. No la leí.');
    return null;
  }
  const recursos = [];
  if (esObjeto(reserves.reserveResources)) {
    for (const clave of Object.keys(reserves.reserveResources)) {
      if (recursos.length >= MAX_PANTALLA) break;
      recursos.push({ name: textoDe(clave, 80) || clave.slice(0, 80), valor: finito(reserves.reserveResources[clave]) });
    }
  }
  const gatitos = Array.isArray(reserves.reserveKittens) ? reserves.reserveKittens.length : null;
  return {
    gatitos,
    criocamaras: tiene(reserves, 'reserveCryochambers') ? finito(reserves.reserveCryochambers) : null,
    criocamarasPresente: tiene(reserves, 'reserveCryochambers'),
    recursos,
    ironWillClaim: tiene(reserves, 'ironWillClaim') ? reserves.ironWillClaim : undefined,
  };
}

function describirClaim(valor) {
  if (typeof valor === 'number' && Number.isFinite(valor)) return null;
  if (typeof valor === 'boolean') return valor ? 'sí' : 'no';
  if (typeof valor === 'string') return textoDe(valor, 120);
  if (Array.isArray(valor)) return `lista de ${valor.length}`;
  if (esObjeto(valor)) return 'objeto';
  return 'otro';
}

function avisarVersion(save, avisos) {
  if (!tiene(save, 'saveVersion')) {
    avisos.agregar('Este save no trae saveVersion. El juego lo trataría como 1 y lo migraría. Acá no se migra: se muestra como viene.');
    return;
  }
  const version = save.saveVersion;
  if (typeof version !== 'number' || !Number.isFinite(version)) {
    avisos.agregar('saveVersion no es un número. No migro el save y sigo con los campos que sí se leen.');
    return;
  }
  if (version === VERSION_CONOCIDA) return;
  let extra = ' No se corrió la migración.';
  if (version === 7) extra = ' migrateSave no tiene escalón 7: un 7 se queda en 7.';
  else if (version > VERSION_CONOCIDA) extra = ' Un esquema más nuevo se lee con las reglas del 15.';
  avisos.agregar(`El esquema es ${version}, y este lector conoce el ${VERSION_CONOCIDA}.${extra}`);
}

function normalizar(save, sobre, avisos) {
  avisarVersion(save, avisos);
  const recursos = leerRecursos(save.resources, avisos);
  if (tiene(save, 'resources') && !Array.isArray(save.resources)) {
    avisos.agregar('resources no es una lista. No armé la tabla.');
  }
  const poblacion = buscarRecurso(recursos.filas, 'kittens');
  const karma = buscarRecurso(recursos.filas, 'karma');
  const paragon = buscarRecurso(recursos.filas, 'paragon');
  const burned = buscarRecurso(recursos.filas, 'burnedParagon');
  const aldea = leerAldea(save.village, avisos);
  if (poblacion && aldea.total != null && poblacion.valor !== aldea.total) {
    avisos.agregar(`El recurso kittens vale ${poblacion.valor} y la aldea trae ${aldea.total} gatitos. En el archivo no coinciden.`);
  }
  if (aldea.lideres > 1) avisos.agregar(`Hay ${aldea.lideres} gatitos con isLeader. Muestro el primero.`);

  const calendario = esObjeto(save.calendar) ? save.calendar : null;
  if (tiene(save, 'calendar') && !calendario) avisos.agregar('calendar no es un objeto.');
  const estacionIndice = calendario ? finito(calendario.season) : null;
  const estacion = estacionIndice == null
    ? null
    : (ESTACIONES[estacionIndice] ? `${ESTACIONES[estacionIndice]} (${estacionIndice})` : `índice ${estacionIndice}`);
  let clima = null;
  if (calendario && tiene(calendario, 'weather') && calendario.weather != null) {
    clima = typeof calendario.weather === 'string' ? textoDe(calendario.weather, 40) : null;
    if (clima == null) avisos.agregar('calendar.weather no es un texto. No lo muestro.');
  }

  const juego = esObjeto(save.game) ? save.game : null;
  const desafiosNodo = save.challenges;
  const listaDesafios = Array.isArray(desafiosNodo)
    ? desafiosNodo
    : (esObjeto(desafiosNodo) && Array.isArray(desafiosNodo.challenges) ? desafiosNodo.challenges : []);
  const desafios = [];
  let activo = null;
  recorrer(listaDesafios, MAX_RECORRIDO, (item) => {
    if (!esObjeto(item) || typeof item.name !== 'string') return;
    const fila = {
      name: textoDe(item.name, 80) || item.name.slice(0, 80),
      on: finito(item.on),
      active: item.active === true,
      unlocked: item.unlocked === true,
    };
    if (fila.active && !activo) activo = fila.name;
    if (desafios.length < MAX_EXPORT) desafios.push(fila);
  });
  const actualViejo = esObjeto(desafiosNodo) && typeof desafiosNodo.currentChallenge === 'string'
    ? textoDe(desafiosNodo.currentChallenge, 80)
    : null;
  if (actualViejo && actualViejo !== activo) {
    avisos.agregar(`currentChallenge dice ${actualViejo}. En el esquema 15 el desafío activo es el que tiene active.`);
  }

  const religion = esObjeto(save.religion) ? save.religion : null;
  const espacio = esObjeto(save.space) ? save.space : null;
  const tiempo = esObjeto(save.time) ? save.time : null;
  const programas = espacio ? leerCatalogo(espacio.programs, avisos, 'Los programas', ['val', 'on', 'unlocked']) : null;
  const planetas = espacio ? leerPlanetas(espacio.planets, avisos) : { filas: [], visibles: [] };
  const vsu = tiempo && Array.isArray(tiempo.vsu) ? tiempo.vsu : [];
  const crio = vsu.find((item) => esObjeto(item) && item.name === 'cryochambers') || null;
  const usadas = vsu.find((item) => esObjeto(item) && item.name === 'usedCryochambers') || null;
  const cola = tiempo ? leerCola(tiempo.queueItems, avisos) : { filas: [], total: null };

  const ciencia = esObjeto(save.science) ? save.science : null;
  const taller = esObjeto(save.workshop) ? save.workshop : null;
  const techs = leerCatalogo(ciencia?.techs, avisos, 'Las tecnologías', ['researched', 'unlocked']);
  const policies = leerCatalogo(ciencia?.policies, avisos, 'Las políticas', ['researched', 'unlocked', 'blocked']);
  const upgrades = leerCatalogo(taller?.upgrades, avisos, 'Las mejoras del taller', ['researched', 'unlocked']);
  const cebras = leerCatalogo(taller?.zebraUpgrades, avisos, 'Las mejoras cebra', ['researched', 'unlocked']);
  const crafts = leerCatalogo(taller?.crafts, avisos, 'Las recetas', ['value', 'progress', 'unlocked']);

  const prestigio = esObjeto(save.prestige) ? save.prestige : null;
  const perks = leerCatalogo(prestigio?.perks, avisos, 'Los perks', ['researched', 'unlocked']);
  const logros = leerLogros(save.achievements, avisos);
  const insignias = leerInsignias(esObjeto(save.ach) ? save.ach.badges : null, avisos);

  const razas = [];
  const razasVisibles = [];
  const diplomacy = esObjeto(save.diplomacy) ? save.diplomacy : null;
  if (diplomacy && tiene(diplomacy, 'races')) {
    if (!Array.isArray(diplomacy.races)) avisos.agregar('diplomacy.races no es una lista.');
    else {
      for (const raza of diplomacy.races) {
        if (!esObjeto(raza) || typeof raza.name !== 'string') continue;
        const fila = {
          name: textoDe(raza.name, 80) || raza.name.slice(0, 80),
          unlocked: raza.unlocked === true,
          embassy: finito(raza.embassyLevel),
          energy: finito(raza.energy),
        };
        if (razas.length < MAX_EXPORT) razas.push(fila);
        if (fila.unlocked && razasVisibles.length < MAX_PANTALLA) razasVisibles.push(fila);
      }
    }
  }

  const stats = leerCatalogo(save.stats, avisos, 'Las estadísticas', ['val']);
  const statsActual = leerCatalogo(save.statsCurrent, avisos, 'Las estadísticas de esta partida', ['val']);
  const edificios = leerEdificios(save.buildings, avisos);
  const mejorasReligion = leerMejorasReligion(religion, avisos);
  const reserva = esObjeto(desafiosNodo) ? leerReserva(desafiosNodo.reserves, avisos) : null;

  const vacio = esObjeto(save.void) ? save.void : null;
  const vu = vacio ? leerCatalogo(vacio.vu, avisos, 'void.vu', ['val', 'on', 'unlocked']) : null;
  const faccion = vacio && (typeof vacio.faction === 'string' || vacio.faction === null)
    ? vacio.faction
    : (vacio && tiene(vacio, 'faction') ? null : undefined);

  let polucion = null;
  let polucionPresente = false;
  if (tiene(save, 'cathPollution')) {
    polucionPresente = true;
    polucion = finito(save.cathPollution);
    if (polucion == null) avisos.agregar('cathPollution no es un número.');
  }

  const motd = esObjeto(save.server) && typeof save.server.motdContent === 'string'
    ? textoDe(save.server.motdContent, 500)
    : null;
  const bcoin = esObjeto(save.server) ? finito(save.server.bcoinPrice) : null;

  const desconocidas = [];
  for (const clave of Object.keys(save)) {
    if (CLAVES.has(clave)) continue;
    if (desconocidas.length < 40) desconocidas.push(clave);
  }
  if (desconocidas.length > 0) {
    avisos.agregar(`Hay claves que este lector no interpreta: ${desconocidas.join(', ')}. Quedan nombradas en la descarga, sin leerlas.`);
  }

  let marca = null;
  if (tiempo && tiene(tiempo, 'timestamp')) {
    marca = finito(tiempo.timestamp);
    if (marca == null) avisos.agregar('time.timestamp no es un número.');
  }

  return {
    saveVersion: versionKittens(save) ? save.saveVersion : null,
    sobre,
    anio: calendario ? finito(calendario.year) : null,
    dia: calendario ? finito(calendario.day) : null,
    estacion,
    clima,
    ironWill: juego && tiene(juego, 'ironWill') ? juego.ironWill === true : null,
    ironWillPresente: Boolean(juego && tiene(juego, 'ironWill')),
    gatitosRecurso: poblacion ? poblacion.valor : null,
    gatitosAldea: aldea.total,
    karma: karma ? karma.valor : null,
    paragon: paragon ? paragon.valor : null,
    burnedParagon: burned ? burned.valor : null,
    desafioActivo: activo,
    marca,
    polucion,
    polucionPresente,
    recursos,
    edificios,
    aldea,
    techs,
    policies,
    upgrades,
    cebras,
    crafts,
    religion: {
      faith: religion ? finito(religion.faith) : null,
      faithRatio: religion ? finito(religion.faithRatio) : null,
      transcendenceTier: religion ? finito(religion.transcendenceTier) : null,
      corruption: religion ? finito(religion.corruption) : null,
      necrocornDeficit: religion ? finito(religion.necrocornDeficit) : null,
      mejoras: mejorasReligion,
    },
    programas,
    planetas,
    tiempo: {
      flux: tiempo ? finito(tiempo.flux) : null,
      heat: tiempo ? finito(tiempo.heat) : null,
      acelerado: tiempo && tiene(tiempo, 'isAccelerated') ? tiempo.isAccelerated === true : null,
      crioVal: crio ? finito(crio.val) : null,
      crioOn: crio ? finito(crio.on) : null,
      usadasVal: usadas ? finito(usadas.val) : null,
      usadasOn: usadas ? finito(usadas.on) : null,
      usadasSuelta: tiempo && tiene(tiempo, 'usedCryochambers') ? finito(tiempo.usedCryochambers) : null,
      cola,
    },
    desafios,
    reserva,
    perks,
    logros,
    insignias,
    razas,
    razasVisibles,
    stats,
    statsActual,
    faccion,
    vu,
    motd,
    bcoin,
    desconocidas,
    juego: juego ? {
      deadKittens: finito(juego.deadKittens),
      karmaKittens: finito(juego.karmaKittens),
      karmaZebras: finito(juego.karmaZebras),
      colorScheme: typeof juego.colorScheme === 'string' ? textoDe(juego.colorScheme, 80) : null,
      cheatMode: tiene(juego, 'cheatMode') ? juego.cheatMode === true : null,
    } : null,
  };
}

const SOBRES = {
  json: 'JSON pelado, como un localStorage chico.',
  base64: 'Base64 de LZString, el del export y el del archivo.',
  utf16: 'UTF-16 de LZString, el del localStorage grande o el de la nube. Los espacios de adentro se conservaron.',
};

function tarjetaNumero(etiqueta, valor, detalle) {
  if (valor == null) return { etiqueta, texto: 'no viene', ...(detalle ? { detalle } : {}) };
  return { etiqueta, numero: valor, ...(detalle ? { detalle } : {}) };
}

function celdaNumero(valor, raro) {
  if (raro) return { texto: 'no es un número' };
  if (valor == null) return { texto: 'no viene' };
  return { numero: valor };
}

function grupo(etiqueta, obtenidos, total, nombres, detalle) {
  return {
    etiqueta,
    obtenidos: obtenidos || 0,
    total: total || 0,
    nombres: nombres || [],
    detalle,
  };
}

export function armarPaneles(datos, formatear = (valor) => String(valor)) {
  const itemsResumen = [
    { etiqueta: 'Esquema', texto: datos.saveVersion == null ? 'sin saveVersion' : String(datos.saveVersion), detalle: datos.saveVersion === VERSION_CONOCIDA ? 'Es el esquema 15 de este commit. No es la versión del juego.' : 'Este lector conoce el 15 y no migra.' },
    tarjetaNumero('Año', datos.anio),
    { etiqueta: 'Estación', texto: datos.estacion || 'no viene' },
    tarjetaNumero('Día', datos.dia, 'Día dentro de la estación. Puede traer fracción.'),
  ];
  if (datos.clima) itemsResumen.push({ etiqueta: 'Clima', texto: datos.clima });
  itemsResumen.push(
    { etiqueta: 'Iron Will', texto: datos.ironWillPresente ? siNo(datos.ironWill) : 'no viene' },
    {
      etiqueta: 'Gatitos',
      texto: datos.gatitosRecurso == null && datos.gatitosAldea == null
        ? 'no viene'
        : `${datos.gatitosRecurso == null ? 'sin recurso' : formatear(datos.gatitosRecurso)} en resources · ${datos.gatitosAldea == null ? 'sin aldea' : formatear(datos.gatitosAldea)} en la aldea`,
    },
    tarjetaNumero('Karma', datos.karma, 'El recurso karma, no el contador de reinicios.'),
    tarjetaNumero('Paragon', datos.paragon),
    tarjetaNumero('Paragon quemado', datos.burnedParagon),
    { etiqueta: 'Desafío activo', texto: datos.desafioActivo || 'ninguno' },
    datos.marca == null
      ? { etiqueta: 'Marca de tiempo', texto: 'no viene' }
      : { etiqueta: 'Marca de tiempo', fecha: datos.marca, detalle: 'time.timestamp, en milisegundos. Si el juego estaba en pausa, es la marca de la pausa.' },
  );
  if (datos.motd) {
    itemsResumen.push({ etiqueta: 'Mensaje del día', texto: datos.motd, detalle: 'Texto del servidor, tal como vino. No se interpreta como HTML.' });
  }

  const resumen = {
    id: 'resumen',
    tipo: 'tarjetas',
    titulo: 'Resumen',
    nota: SOBRES[datos.sobre] || 'Partida de Kittens Game.',
    items: itemsResumen,
  };

  const recursos = {
    id: 'recursos',
    tipo: 'tabla',
    titulo: 'Recursos',
    nota: 'En pantalla, los que tienen valor o están desbloqueados. El name es el id interno. La descarga trae también los que están en cero, hasta el recorte.',
    columnas: [
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'valor', etiqueta: 'Cantidad' },
      { id: 'unlocked', etiqueta: 'Desbloqueado' },
    ],
    filas: (datos.recursos?.visibles || []).map((fila) => ({
      nombre: { texto: fila.name },
      valor: celdaNumero(fila.valor, fila.valorRaro),
      unlocked: { texto: fila.unlocked ? 'sí' : 'no' },
    })),
  };

  const notaPolucion = datos.polucionPresente
    ? `La polución de cath es ${datos.polucion == null ? 'un valor que no es un número' : formatear(datos.polucion)}.`
    : 'cathPollution no viene en el archivo. Al cargar, el juego lo deja en 0.';
  const edificios = {
    id: 'edificios',
    tipo: 'tabla',
    titulo: 'Edificios',
    nota: `Cantidad es val y encendido es on. Lo que falta en el archivo es 0, y esos no se listan acá. ${notaPolucion}`,
    columnas: [
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'val', etiqueta: 'Cantidad' },
      { id: 'on', etiqueta: 'Encendido' },
      { id: 'stage', etiqueta: 'Etapa' },
    ],
    filas: (datos.edificios?.visibles || []).map((fila) => ({
      nombre: { texto: fila.name },
      val: celdaNumero(fila.val, fila.raro && fila.val == null),
      on: celdaNumero(fila.on, false),
      stage: fila.stage ? { numero: fila.stage } : { texto: '' },
    })),
  };

  const itemsAldea = [
    tarjetaNumero('Capacidad', datos.aldea?.maxKittens, 'maxKittens.'),
    tarjetaNumero('Gatitos en la lista', datos.aldea?.total),
  ];
  if (datos.aldea?.lider) {
    const lider = datos.aldea.lider;
    const detalle = [
      lider.edad == null ? null : `edad ${formatear(lider.edad)}`,
      lider.rasgo,
      lider.oficio ? `oficio ${lider.oficio}` : 'sin oficio',
      lider.exp == null ? null : `exp ${formatear(lider.exp)}`,
      lider.conSemilla ? 'Tiene semilla: el juego regenera los datos y acá se muestra el ssn.' : null,
    ].filter(Boolean).join(' · ');
    itemsAldea.push({ etiqueta: 'Líder', texto: lider.visible, detalle });
  } else {
    itemsAldea.push({ etiqueta: 'Líder', texto: 'ninguno', detalle: 'Ningún gatito trae isLeader.' });
  }
  for (const oficio of datos.aldea?.oficiosVisibles || []) {
    itemsAldea.push({ etiqueta: oficio.name, numero: oficio.valor ?? 0, detalle: 'Asignados. El name es el id del oficio.' });
  }
  if ((datos.aldea?.oficiosVisibles || []).length === 0) {
    itemsAldea.push({ etiqueta: 'Oficios', texto: 'ninguno con gatitos', detalle: 'Solo se listan los que tienen value mayor a 0.' });
  }
  if (datos.aldea?.mapa) {
    itemsAldea.push(
      tarjetaNumero('Cuartel del mapa', datos.aldea.mapa.hqLevel, 'hqLevel. El mapa no guarda casillas.'),
      tarjetaNumero('Energía del mapa', datos.aldea.mapa.energy),
      tarjetaNumero('Exploradores', datos.aldea.mapa.explorersLevel),
    );
  }
  const aldea = {
    id: 'aldea',
    tipo: 'tarjetas',
    titulo: 'Aldea',
    nota: 'El detalle de cada gatito va en la descarga, no en esta grilla. El nombre comprimido sale del ssn.',
    items: itemsAldea,
  };

  const ciencia = {
    id: 'ciencia',
    tipo: 'progreso',
    titulo: 'Ciencia y taller',
    nota: 'La lista es la de los name con researched. En una política bloqueada, el name lo dice. El total es el largo del array del archivo, no un catálogo aparte.',
    grupos: [
      grupo('Tecnologías', datos.techs?.investigadas, datos.techs?.total, datos.techs?.nombres, datos.techs?.nombresCortados ? `En pantalla van los primeros ${MAX_NOMBRES} nombres.` : ''),
      grupo('Políticas', datos.policies?.investigadas, datos.policies?.total, datos.policies?.nombres, `${datos.policies?.bloqueadas || 0} bloqueadas en el array.`),
      grupo('Taller', datos.upgrades?.investigadas, datos.upgrades?.total, datos.upgrades?.nombres, ''),
      grupo('Mejoras cebra', datos.cebras?.investigadas, datos.cebras?.total, datos.cebras?.nombres, ''),
    ],
  };

  const religion = {
    id: 'religion',
    tipo: 'tarjetas',
    titulo: 'Religión',
    nota: 'faith es la fe para adorar. faithRatio es la convertida al resetear. Los dos transcendenceTier, el de acá y el de las estadísticas, se guardan por separado.',
    items: [
      tarjetaNumero('Fe', datos.religion?.faith),
      tarjetaNumero('Fe convertida', datos.religion?.faithRatio),
      tarjetaNumero('Trascendencia', datos.religion?.transcendenceTier),
      tarjetaNumero('Corrupción', datos.religion?.corruption, 'Progreso hacia el próximo necrocorn.'),
      tarjetaNumero('Deuda de necrocorn', datos.religion?.necrocornDeficit),
    ],
  };

  const religionMejoras = {
    id: 'religion-mejoras',
    tipo: 'tabla',
    titulo: 'Ziggurat, religión y pactos',
    nota: 'Los que tienen on o val mayor a 0. zu es el ziggurat, ru la religión, tu la trascendencia y pact los pactos. La clave del save es pact, en singular.',
    columnas: [
      { id: 'grupo', etiqueta: 'Grupo' },
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'val', etiqueta: 'Cantidad' },
      { id: 'on', etiqueta: 'Encendido' },
    ],
    filas: (datos.religion?.mejoras?.activas || []).map((fila) => ({
      grupo: { texto: fila.grupo },
      nombre: { texto: fila.name },
      val: celdaNumero(fila.val, false),
      on: celdaNumero(fila.on, false),
    })),
  };

  const filasEspacio = [];
  for (const programa of datos.programas?.filas || []) {
    const seVe = programa.raro || (programa.val != null && programa.val !== 0) || (programa.on != null && programa.on !== 0);
    if (!seVe || filasEspacio.length >= MAX_PANTALLA) continue;
    filasEspacio.push({
      tipo: { texto: 'programa' },
      nombre: { texto: programa.name },
      cantidad: celdaNumero(programa.val, false),
      nota: { texto: programa.on ? `encendido ${formatear(programa.on)}` : '' },
    });
  }
  for (const planeta of datos.planetas?.visibles || []) {
    if (filasEspacio.length >= MAX_PANTALLA) break;
    const viaje = planeta.routeDays != null && planeta.routeDays > 0
      ? `en viaje, faltan ${formatear(planeta.routeDays)}`
      : (planeta.reached ? 'llegó' : 'desbloqueado');
    filasEspacio.push({
      tipo: { texto: 'planeta' },
      nombre: { texto: planeta.name },
      cantidad: { texto: '' },
      nota: { texto: viaje },
    });
    for (const edificio of planeta.edificiosVisibles || []) {
      if (filasEspacio.length >= MAX_PANTALLA) break;
      filasEspacio.push({
        tipo: { texto: 'edificio' },
        nombre: { texto: edificio.name },
        cantidad: celdaNumero(edificio.val, false),
        nota: { texto: `en ${planeta.name}` },
      });
    }
  }
  const espacio = {
    id: 'espacio',
    tipo: 'tabla',
    titulo: 'Espacio',
    nota: 'Programas con on o val. Planetas a los que se llegó o que están desbloqueados, con los días de ruta si todavía viajan. Edificios del planeta con val mayor a 0.',
    columnas: [
      { id: 'tipo', etiqueta: 'Tipo' },
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'cantidad', etiqueta: 'Cantidad' },
      { id: 'nota', etiqueta: 'Nota' },
    ],
    filas: filasEspacio,
  };

  const tiempo = {
    id: 'tiempo',
    tipo: 'tarjetas',
    titulo: 'Tiempo',
    nota: 'La marca del save está en el resumen. Acá van el chrono furnace y las criocámaras. usedCryochambers del export normal vive dentro de vsu.',
    items: [
      tarjetaNumero('Años de flujo', datos.tiempo?.flux),
      tarjetaNumero('Calor', datos.tiempo?.heat),
      { etiqueta: 'Acelerado', texto: datos.tiempo?.acelerado == null ? 'no viene' : siNo(datos.tiempo.acelerado) },
      tarjetaNumero('Criocámaras', datos.tiempo?.crioVal),
      tarjetaNumero('Criocámaras encendidas', datos.tiempo?.crioOn),
      tarjetaNumero('Criocámaras usadas', datos.tiempo?.usadasVal),
      tarjetaNumero('Criocámaras usadas, encendidas', datos.tiempo?.usadasOn),
    ],
  };
  if (datos.tiempo?.usadasSuelta != null) {
    tiempo.items.push({
      etiqueta: 'usedCryochambers suelto',
      numero: datos.tiempo.usadasSuelta,
      detalle: 'Clave de time, aparte de vsu. La escribe un reset. El export normal la lleva dentro de vsu.',
    });
  }

  const paneles = [resumen, recursos, edificios, aldea, ciencia, religion, religionMejoras, espacio, tiempo];
  if ((datos.tiempo?.cola?.filas || []).length > 0) {
    paneles.push({
      id: 'cola',
      tipo: 'tabla',
      titulo: 'Cola de construcción',
      nota: 'name, type y value. value es el tamaño del grupo. label puede ser un id de traducción con forma $nombre$; se muestra como texto.',
      columnas: [
        { id: 'nombre', etiqueta: 'Nombre' },
        { id: 'tipo', etiqueta: 'Tipo' },
        { id: 'valor', etiqueta: 'Cantidad' },
        { id: 'label', etiqueta: 'Rótulo' },
      ],
      filas: datos.tiempo.cola.filas.map((fila) => ({
        nombre: { texto: fila.name },
        tipo: { texto: fila.type || '' },
        valor: celdaNumero(fila.valor, false),
        label: { texto: fila.label || '' },
      })),
    });
  }

  const itemsDesafio = (datos.desafios || []).map((fila) => ({
    titulo: fila.name,
    marca: fila.active ? 'activo' : (fila.on ? `${fila.on} veces` : 'inactivo'),
    detalle: fila.on != null && fila.active ? `Completado ${formatear(fila.on)} ${fila.on === 1 ? 'vez' : 'veces'}.` : '',
  }));
  paneles.push({
    id: 'desafios',
    tipo: 'lista',
    titulo: 'Desafíos',
    nota: 'on es las veces completado. active es el que está en curso. ironWill de acá y game.ironWill son dos flags: pueden no coincidir.',
    vacio: 'Esta partida no trae desafíos.',
    items: itemsDesafio,
  });

  if (datos.reserva) {
    const recursosReserva = datos.reserva.recursos.length
      ? datos.reserva.recursos.map((fila) => `${fila.name} ${fila.valor == null ? 'no viene' : formatear(fila.valor)}`).join(' · ')
      : 'ninguno';
    const claimTexto = datos.reserva.ironWillClaim === undefined
      ? 'no viene'
      : (describirClaim(datos.reserva.ironWillClaim) ?? String(datos.reserva.ironWillClaim));
    paneles.push({
      id: 'reserva',
      tipo: 'tarjetas',
      titulo: 'Reserva del desafío',
      nota: 'Los gatitos apartados no se abren uno por uno. ironWillClaim se guarda y se vuelve a cargar; el significado fino no está seguido más allá de eso.',
      items: [
        tarjetaNumero('Gatitos apartados', datos.reserva.gatitos),
        { etiqueta: 'Recursos apartados', texto: recursosReserva },
        datos.reserva.criocamarasPresente
          ? tarjetaNumero('Criocámaras apartadas', datos.reserva.criocamaras)
          : { etiqueta: 'Criocámaras apartadas', texto: 'no viene', detalle: 'Al cargar, si falta, el juego usa la cantidad de gatitos apartados.' },
        { etiqueta: 'ironWillClaim', texto: claimTexto },
      ],
    });
  }

  paneles.push({
    id: 'prestigio',
    tipo: 'progreso',
    titulo: 'Prestigio',
    nota: 'Perks con researched. El name se muestra como está, faltas de ortografía incluidas.',
    grupos: [
      grupo('Perks', datos.perks?.investigadas, datos.perks?.total, datos.perks?.nombres, ''),
    ],
  }, {
    id: 'logros',
    tipo: 'progreso',
    titulo: 'Logros',
    nota: 'unlocked sobre el total del array. Si tiene estrella, el name lo dice. Las insignias desbloqueadas van en la segunda barra.',
    grupos: [
      grupo('Logros', datos.logros?.desbloqueados, datos.logros?.total, datos.logros?.nombres, ''),
      grupo('Insignias', datos.insignias?.desbloqueadas, datos.insignias?.total, datos.insignias?.nombres, ''),
    ],
  }, {
    id: 'diplomacia',
    tipo: 'tabla',
    titulo: 'Diplomacia',
    nota: 'Razas con unlocked. energy solo se anota si no es 0.',
    columnas: [
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'embassy', etiqueta: 'Embajada' },
      { id: 'energy', etiqueta: 'Energía' },
    ],
    filas: (datos.razasVisibles || []).map((fila) => ({
      nombre: { texto: fila.name },
      embassy: celdaNumero(fila.embassy, false),
      energy: fila.energy ? { numero: fila.energy } : { texto: '' },
    })),
  }, {
    id: 'estadisticas',
    tipo: 'tabla',
    titulo: 'Estadísticas',
    nota: 'El val guardado. averageKittens y timePlayed pueden estar en 0: el juego los recalcula al mostrarlos. transcendenceTier de esta tabla es otro campo que el de religión.',
    columnas: [
      { id: 'tramo', etiqueta: 'Tramo' },
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'valor', etiqueta: 'Valor' },
    ],
    filas: [
      ...(datos.stats?.filas || []).map((fila) => ({
        tramo: { texto: 'partida' },
        nombre: { texto: fila.name },
        valor: celdaNumero(fila.val, fila.raro),
      })),
      ...(datos.statsActual?.filas || []).map((fila) => ({
        tramo: { texto: 'actual' },
        nombre: { texto: fila.name },
        valor: celdaNumero(fila.val, fila.raro),
      })),
    ],
  });

  return paneles;
}

function campo(etiqueta, valor, tipo, nota) {
  const item = { etiqueta, valor, tipo };
  if (nota) item.nota = nota;
  return item;
}

function filasNumero(filas, mapa) {
  return filas.map((fila) => {
    const salida = {};
    for (const [destino, origen] of Object.entries(mapa)) salida[destino] = fila[origen];
    return salida;
  });
}

export function armarExportacion(datos) {
  const gatitos = datos.aldea?.muestra || [];
  return {
    titulo: 'Kittens Game',
    juego: 'Kittens Game',
    version: datos.saveVersion == null ? 'sin saveVersion' : String(datos.saveVersion),
    notas: NOTAS,
    secciones: [
      {
        id: 'resumen',
        titulo: 'Resumen',
        nota: SOBRES[datos.sobre] || '',
        campos: [
          campo('Esquema', datos.saveVersion, 'numero', 'saveVersion. 15 es el de este commit.'),
          campo('Año', datos.anio, 'numero'),
          campo('Estación', datos.estacion, 'texto', '0 primavera, 1 verano, 2 otoño, 3 invierno.'),
          campo('Día', datos.dia, 'numero'),
          campo('Clima', datos.clima, 'texto', 'null, warm o cold en el archivo. Si es null, no se anota.'),
          campo('Iron Will', datos.ironWillPresente ? siNo(datos.ironWill) : 'no viene', 'texto'),
          campo('Gatitos en resources', datos.gatitosRecurso, 'numero'),
          campo('Gatitos en la aldea', datos.gatitosAldea, 'entero'),
          campo('Karma', datos.karma, 'numero', 'Recurso del banco, no game.karmaKittens.'),
          campo('Paragon', datos.paragon, 'numero'),
          campo('Paragon quemado', datos.burnedParagon, 'numero'),
          campo('Desafío activo', datos.desafioActivo, 'texto'),
          campo('Marca de tiempo', datos.marca, 'fecha'),
          campo('Polución de cath', datos.polucion, 'numero', datos.polucionPresente ? '' : 'No viene. Al cargar queda en 0.'),
          campo('Precio de blackcoin, servidor', datos.bcoin, 'numero', 'server.bcoinPrice, si es un número.'),
          campo('Mensaje del día', datos.motd, 'texto', 'Texto, no HTML.'),
          campo('Karma de reinicios', datos.juego?.karmaKittens, 'numero', 'game.karmaKittens. No es el recurso karma.'),
          campo('Karma de cebras', datos.juego?.karmaZebras, 'numero'),
          campo('Gatitos muertos, contador', datos.juego?.deadKittens, 'numero', 'game.deadKittens.'),
          campo('Tema', datos.juego?.colorScheme, 'texto'),
          campo('Modo trampa', datos.juego?.cheatMode == null ? 'no viene' : siNo(datos.juego.cheatMode), 'texto'),
        ],
      },
      {
        id: 'recursos',
        titulo: 'Recursos',
        nota: 'El array, incluidos los que en pantalla se pliegan. El valor es el float del archivo.',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'valor', etiqueta: 'Cantidad', tipo: 'numero' },
            { id: 'unlocked', etiqueta: 'Desbloqueado', tipo: 'texto' },
            { id: 'oculto', etiqueta: 'Oculto', tipo: 'texto' },
          ],
          filas: (datos.recursos?.filas || []).map((fila) => ({
            nombre: fila.name,
            valor: fila.valor,
            unlocked: fila.unlocked ? 'sí' : 'no',
            oculto: fila.oculto == null ? '' : siNo(fila.oculto),
          })),
        },
      },
      {
        id: 'edificios',
        titulo: 'Edificios',
        nota: 'Incluye los de cantidad 0. val y on que faltan se leen como 0.',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'val', etiqueta: 'Cantidad', tipo: 'numero' },
            { id: 'on', etiqueta: 'Encendido', tipo: 'numero' },
            { id: 'stage', etiqueta: 'Etapa', tipo: 'numero' },
            { id: 'unlocked', etiqueta: 'Desbloqueado', tipo: 'texto' },
            { id: 'jammed', etiqueta: 'Trabado', tipo: 'texto' },
          ],
          filas: (datos.edificios?.filas || []).map((fila) => ({
            nombre: fila.name,
            val: fila.val,
            on: fila.on,
            stage: fila.stage,
            unlocked: siNo(fila.unlocked),
            jammed: siNo(fila.jammed),
          })),
        },
      },
      {
        id: 'aldea',
        titulo: 'Aldea',
        nota: 'El detalle es de los primeros gatitos. El conteo es el largo del array. Color, variedad y rareza quedan como índice: el formato no reescribe el hex.',
        campos: [
          campo('Capacidad', datos.aldea?.maxKittens, 'numero'),
          campo('Gatitos', datos.aldea?.total, 'entero'),
          campo('Líder', datos.aldea?.lider?.visible, 'texto'),
          campo('Bioma', datos.aldea?.bioma, 'texto'),
          campo('Bioma anterior', datos.aldea?.biomaAnterior, 'texto'),
          campo('Cuartel del mapa', datos.aldea?.mapa?.hqLevel, 'numero'),
          campo('Energía del mapa', datos.aldea?.mapa?.energy, 'numero'),
          campo('Exploradores', datos.aldea?.mapa?.explorersLevel, 'numero'),
        ],
        tabla: {
          columnas: [
            { id: 'oficio', etiqueta: 'Oficio', tipo: 'texto' },
            { id: 'valor', etiqueta: 'Asignados', tipo: 'numero' },
          ],
          filas: (datos.aldea?.oficios || []).map((fila) => ({ oficio: fila.name, valor: fila.valor })),
        },
      },
      {
        id: 'gatitos',
        titulo: 'Gatitos',
        nota: 'Una fila por gatito, hasta el recorte. Variedad 0 es ninguna. El orden del ssn es nombre, apellido, edad, rasgo, color, variedad, rareza.',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'apellido', etiqueta: 'Apellido', tipo: 'texto' },
            { id: 'edad', etiqueta: 'Edad', tipo: 'numero' },
            { id: 'rasgo', etiqueta: 'Rasgo', tipo: 'texto' },
            { id: 'oficio', etiqueta: 'Oficio', tipo: 'texto' },
            { id: 'exp', etiqueta: 'Experiencia', tipo: 'numero' },
            { id: 'lider', etiqueta: 'Líder', tipo: 'texto' },
            { id: 'color', etiqueta: 'Color', tipo: 'numero' },
            { id: 'variedad', etiqueta: 'Variedad', tipo: 'numero' },
            { id: 'rareza', etiqueta: 'Rareza', tipo: 'numero' },
            { id: 'semilla', etiqueta: 'Semilla', tipo: 'numero' },
          ],
          filas: gatitos.map((gatito) => ({
            nombre: gatito.nombre || '',
            apellido: gatito.apellido || '',
            edad: gatito.edad,
            rasgo: gatito.rasgo || '',
            oficio: gatito.oficio || '',
            exp: gatito.exp,
            lider: gatito.lider ? 'sí' : 'no',
            color: gatito.color,
            variedad: gatito.variedad,
            rareza: gatito.rareza,
            semilla: gatito.semilla,
          })),
        },
      },
      seccionCatalogo('tecnologias', 'Tecnologías', datos.techs, [
        ['researched', 'Investigada'],
        ['unlocked', 'Desbloqueada'],
      ]),
      seccionCatalogo('politicas', 'Políticas', datos.policies, [
        ['researched', 'Investigada'],
        ['blocked', 'Bloqueada'],
        ['unlocked', 'Desbloqueada'],
      ]),
      seccionCatalogo('taller', 'Taller', datos.upgrades, [
        ['researched', 'Investigada'],
        ['unlocked', 'Desbloqueada'],
      ]),
      seccionCatalogo('cebras', 'Mejoras cebra', datos.cebras, [
        ['researched', 'Investigada'],
        ['unlocked', 'Desbloqueada'],
      ]),
      seccionCatalogo('recetas', 'Recetas', datos.crafts, [
        ['value', 'Fabricados'],
        ['progress', 'Progreso'],
      ]),
      {
        id: 'religion',
        titulo: 'Religión',
        campos: [
          campo('Fe', datos.religion?.faith, 'numero'),
          campo('Fe convertida', datos.religion?.faithRatio, 'numero'),
          campo('Trascendencia', datos.religion?.transcendenceTier, 'numero'),
          campo('Corrupción', datos.religion?.corruption, 'numero'),
          campo('Deuda de necrocorn', datos.religion?.necrocornDeficit, 'numero'),
        ],
        tabla: {
          columnas: [
            { id: 'grupo', etiqueta: 'Grupo', tipo: 'texto' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'val', etiqueta: 'Cantidad', tipo: 'numero' },
            { id: 'on', etiqueta: 'Encendido', tipo: 'numero' },
          ],
          filas: (datos.religion?.mejoras?.filas || []).map((fila) => ({
            grupo: fila.grupo,
            nombre: fila.name,
            val: fila.val,
            on: fila.on,
          })),
        },
      },
      seccionCatalogo('programas', 'Programas espaciales', datos.programas, [
        ['val', 'Cantidad'],
        ['on', 'Encendido'],
        ['unlocked', 'Desbloqueado'],
      ]),
      {
        id: 'planetas',
        titulo: 'Planetas',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'reached', etiqueta: 'Llegó', tipo: 'texto' },
            { id: 'unlocked', etiqueta: 'Desbloqueado', tipo: 'texto' },
            { id: 'routeDays', etiqueta: 'Días de ruta', tipo: 'numero' },
          ],
          filas: (datos.planetas?.filas || []).map((fila) => ({
            nombre: fila.name,
            reached: siNo(fila.reached),
            unlocked: siNo(fila.unlocked),
            routeDays: fila.routeDays,
          })),
        },
      },
      {
        id: 'tiempo',
        titulo: 'Tiempo',
        campos: [
          campo('Flujo', datos.tiempo?.flux, 'numero'),
          campo('Calor', datos.tiempo?.heat, 'numero'),
          campo('Criocámaras', datos.tiempo?.crioVal, 'numero'),
          campo('Criocámaras encendidas', datos.tiempo?.crioOn, 'numero'),
          campo('Criocámaras usadas', datos.tiempo?.usadasVal, 'numero'),
          campo('usedCryochambers suelto', datos.tiempo?.usadasSuelta, 'numero'),
        ],
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'tipo', etiqueta: 'Tipo', tipo: 'texto' },
            { id: 'valor', etiqueta: 'Cantidad', tipo: 'numero' },
            { id: 'label', etiqueta: 'Rótulo', tipo: 'texto' },
          ],
          filas: (datos.tiempo?.cola?.filas || []).map((fila) => ({
            nombre: fila.name,
            tipo: fila.type || '',
            valor: fila.valor,
            label: fila.label || '',
          })),
        },
      },
      {
        id: 'desafios',
        titulo: 'Desafíos',
        campos: [
          campo('Gatitos apartados', datos.reserva?.gatitos, 'entero'),
          campo('Criocámaras apartadas', datos.reserva?.criocamaras, 'numero'),
        ],
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'on', etiqueta: 'Veces', tipo: 'numero' },
            { id: 'active', etiqueta: 'Activo', tipo: 'texto' },
          ],
          filas: (datos.desafios || []).map((fila) => ({
            nombre: fila.name,
            on: fila.on,
            active: fila.active ? 'sí' : 'no',
          })),
        },
      },
      seccionCatalogo('perks', 'Perks', datos.perks, [
        ['researched', 'Investigado'],
        ['unlocked', 'Desbloqueado'],
      ]),
      {
        id: 'logros',
        titulo: 'Logros',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'unlocked', etiqueta: 'Desbloqueado', tipo: 'texto' },
            { id: 'estrella', etiqueta: 'Estrella', tipo: 'texto' },
          ],
          filas: (datos.logros?.filas || []).map((fila) => ({
            nombre: fila.name,
            unlocked: fila.unlocked ? 'sí' : 'no',
            estrella: fila.estrella ? 'sí' : 'no',
          })),
        },
      },
      {
        id: 'insignias',
        titulo: 'Insignias',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'unlocked', etiqueta: 'Desbloqueada', tipo: 'texto' },
          ],
          filas: (datos.insignias?.filas || []).map((fila) => ({
            nombre: fila.name,
            unlocked: fila.unlocked ? 'sí' : 'no',
          })),
        },
      },
      {
        id: 'diplomacia',
        titulo: 'Diplomacia',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'unlocked', etiqueta: 'Desbloqueada', tipo: 'texto' },
            { id: 'embassy', etiqueta: 'Embajada', tipo: 'numero' },
            { id: 'energy', etiqueta: 'Energía', tipo: 'numero' },
          ],
          filas: (datos.razas || []).map((fila) => ({
            nombre: fila.name,
            unlocked: fila.unlocked ? 'sí' : 'no',
            embassy: fila.embassy,
            energy: fila.energy,
          })),
        },
      },
      {
        id: 'estadisticas',
        titulo: 'Estadísticas',
        tabla: {
          columnas: [
            { id: 'tramo', etiqueta: 'Tramo', tipo: 'texto' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'valor', etiqueta: 'Valor', tipo: 'numero' },
          ],
          filas: [
            ...(datos.stats?.filas || []).map((fila) => ({ tramo: 'partida', nombre: fila.name, valor: fila.val })),
            ...(datos.statsActual?.filas || []).map((fila) => ({ tramo: 'actual', nombre: fila.name, valor: fila.val })),
          ],
        },
      },
      {
        id: 'vacio',
        titulo: 'Vacío',
        nota: 'void.faction y void.vu viajan en el archivo. En este commit, load lee faction y no aplica vu.',
        campos: [
          campo('Facción', datos.faccion == null ? 'no viene' : datos.faccion, 'texto'),
        ],
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'val', etiqueta: 'Cantidad', tipo: 'numero' },
            { id: 'on', etiqueta: 'Encendido', tipo: 'numero' },
          ],
          filas: filasNumero(datos.vu?.filas || [], { nombre: 'name', val: 'val', on: 'on' }),
        },
      },
      {
        id: 'desconocidas',
        titulo: 'Claves sin interpretar',
        nota: 'game/beforesave y los scripts pueden agregar claves. Se nombran y no se leen.',
        tabla: {
          columnas: [{ id: 'clave', etiqueta: 'Clave', tipo: 'texto' }],
          filas: (datos.desconocidas || []).map((clave) => ({ clave })),
        },
      },
    ],
  };
}

function seccionCatalogo(id, titulo, catalogo, extras) {
  const columnas = [{ id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' }];
  for (const [clave, etiqueta] of extras) {
    const bool = clave === 'researched' || clave === 'unlocked' || clave === 'blocked' || clave === 'active';
    columnas.push({ id: clave, etiqueta, tipo: bool ? 'texto' : 'numero' });
  }
  const filas = (catalogo?.filas || []).map((fila) => {
    const salida = { nombre: fila.name };
    for (const [clave] of extras) {
      const bool = clave === 'researched' || clave === 'unlocked' || clave === 'blocked' || clave === 'active';
      salida[clave] = bool ? siNo(fila[clave]) : fila[clave];
    }
    return salida;
  });
  return { id, titulo, tabla: { columnas, filas } };
}

export function decodificar(texto) {
  try {
    const abierto = tomar(texto) || abrir(texto);
    if (abierto.tipo === 'vacio') {
      return { ok: false, error: 'Pegá un código de exportación o subí el archivo de la partida.', advertencias: [] };
    }
    if (abierto.tipo === 'danado') {
      return { ok: false, error: MENSAJE_DANADO, advertencias: [] };
    }
    if (abierto.tipo === 'grande') {
      return { ok: false, error: MENSAJE_GRANDE, advertencias: [] };
    }
    if (abierto.tipo !== 'ok' || !abierto.save) {
      return { ok: false, error: MENSAJE_NO, advertencias: [] };
    }
    const avisos = crearAvisos();
    const datos = normalizar(abierto.save, abierto.sobre, avisos);
    const version = datos.saveVersion == null ? 'sin saveVersion' : String(datos.saveVersion);
    return {
      ok: true,
      juego: 'kittens-game',
      nombreJuego: 'Kittens Game',
      version,
      advertencias: avisos.lista,
      datos,
      paneles: armarPaneles(datos),
    };
  } catch {
    return { ok: false, error: MENSAJE_DANADO, advertencias: [] };
  }
}
