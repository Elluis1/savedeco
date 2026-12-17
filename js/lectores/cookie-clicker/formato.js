// Lector del export de Cookie Clicker.
// El armado del string está en Game.WriteSave / Game.LoadSave (main.js del juego)
// y el mapa de campos, en https://cookieclicker.wiki.gg/wiki/Save (revisado para 2.052).
// pack3() hoy devuelve el bitfield tal cual; las versiones viejas usan unpack2 o unpack.

import { edificios, logros, mejoras } from './catalogo.js';
import { AURAS, ETAPA_AURA_SECUNDARIA, ETAPAS_DRAGON, LECHES, NIVELES_SANTA, SONIDOS_GALLETA } from './especiales.js';
import { detalleMinijuego, leerMinijuegos, panelesMinijuegos, seccionesMinijuegos } from './minijuegos.js';
import { LIMITE_CODIGO, MENSAJE_LARGO } from '../../nucleo/decodificar.js';
import { formatearFotogramas } from '../../nucleo/numeros.js';

export const MENSAJE_DANADO = 'Este código parece de Cookie Clicker, pero está dañado. Volvé a copiarlo entero, con el !END! del final.';
export const MENSAJE_TRUNCADO = 'El código está truncado: falta una parte de la partida. Exportala de nuevo y pegala completa.';
export const MENSAJE_ENORME = 'Este código parece de Cookie Clicker, pero una sección es demasiado grande para leerla sin trabar el navegador. Un export pesa unos pocos kilobytes; si pegaste otra cosa, no la vamos a procesar.';

// La 2.053 es la que está mapeada en el catálogo. Una más nueva se lee igual, con aviso.
const VERSION_CONOCIDA = 2.053;

// Tope holgado contra una partida real (20 edificios, ~900 mejoras, unos pocos efectos).
// Por encima de esto no armamos listas: el HTML de cientos de miles de filas cuelga la pestaña.
const MAX_BITS = 20_000;
const MAX_ENTRADA_EMPAQUETADA = 4_000;
const MAX_ENTRADA_LISTA_VIEJA = 80_000;
const MAX_EDIFICIOS = 80;
const MAX_EFECTOS = 80;
const MAX_MODS = 200;
const MAX_CAMPOS_STATS = 120;
const MAX_LARGO_SECCION = 80_000;
const MAX_LARGO_MODS = 500_000;
const MAX_JSON_MOD = 100_000;
const MAX_PROFUNDIDAD_JSON = 40;
const MAX_NOMBRES_LISTA = 1_500;
const MAX_PIPES = 30;
const MAX_DIGITOS = 100;
const FECHA_MAXIMA = 8.64e15;

// Índices de la sección 4 que, si traen más de MAX_DIGITOS, este lector pone en
// cero. La temporada (22) y la bóveda (47) no van: WriteSave guarda Game.vault
// como ids unidos por coma, y una partida que esconde varias decenas de mejoras
// ahí pasa los 100 caracteres sin que haya ningún número roto. La investigación
// (12), el sonido (38) y las fortunas (49 y 50) tampoco: un texto enorme se
// muestra como desconocido, no se pasa a cero. Si se suma otro misc[n] numérico
// que sí se anula, hay que agregarlo acá para que el aviso coincida.
const INDICES_NUMERICOS_STATS = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41,
  42, 43, 44, 45, 46, 48, 51, 52, 53, 54,
];

// Un conteo de promesas, renos o devoradores por encima de esto no es una partida.
const TOPE_CONTEO = 1e12;
// 876 mejoras juntas ocupan unos 3.400 caracteres. Por encima no armamos la lista.
const MAX_LARGO_BOVEDA = 40_000;
const MAX_ENTRADAS_BOVEDA = 2_000;

// Copiar desde la web a veces mete espacios de ancho cero que no son \s.
const INVISIBLES = /[\s\u200B\u200C\u200D\u2060]+/g;

const TEMPORADAS = {
  halloween: 'Halloween',
  christmas: 'Navidad',
  valentines: 'San Valentín',
  easter: 'Pascua',
  fools: 'Día laborable',
};

const MODOS_ASCENSION = {
  0: 'Ninguno',
  1: 'Renacido',
};

const TIPOS_TERRON = {
  0: 'normal',
  1: 'bifurcado',
  2: 'dorado',
  3: 'carnoso',
  4: 'caramelizado',
};

// Orden de Game.buffType en main.js. El nombre en español solo cuando está en la loc oficial.
const EFECTOS = [
  'Frenesí',
  'Frenesí de ancianas',
  'Grumo',
  'Cosecha de dragones',
  'Liquidación',
  'Dedo maldito',
  'Frenesí de clics',
  'Vuelo de dragón',
  'Tormenta de galletas',
  'building buff',
  'building debuff',
  'Bendición de azúcar',
  'haggler luck',
  'haggler misery',
  'pixie luck',
  'pixie misery',
  'Experto en magia',
  'magic inept',
  'Devastación',
  'Frenesí de azúcar',
  'loan 1',
  'loan 1 interest',
  'loan 2',
  'loan 2 interest',
  'loan 3',
  'loan 3 interest',
  'gifted out',
];

const GENES = ['pelo', 'color de pelo', 'color de piel', 'cabeza', 'cara', 'accesorio 1', 'accesorio 2'];

function decodificarBase64Utf8(b64) {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64) || b64.length % 4 !== 0) {
    throw new Error('base64');
  }
  const binario = typeof atob === 'function'
    ? atob(b64)
    : Buffer.from(b64, 'base64').toString('latin1');
  // TextDecoder evita el arreglo de millones de "%xx" que armaba el camino de decodeURIComponent.
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i) & 0xff;
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function sinInvisibles(valor) {
  return valor.replace(INVISIBLES, '');
}

// Corta apenas pasa el tope: un save hostil de varios MB no se recorre entero.
function demasiadosSeparadores(texto, codigo, maximo) {
  let vistos = 0;
  for (let i = 0; i < texto.length; i += 1) {
    if (texto.charCodeAt(i) !== codigo) continue;
    vistos += 1;
    if (vistos > maximo) return true;
  }
  return false;
}

function conRelleno(b64) {
  if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const resto = b64.length % 4;
  if (resto === 1) return null;
  if (resto === 2) return `${b64}==`;
  if (resto === 3) return `${b64}=`;
  return b64;
}

// detectar y decodificar corren uno detrás del otro, con el mismo texto.
// Sin esto, el botón abre el base64 dos veces. El plano se guarda solo para
// esa decodificación y se suelta en el microturno si nadie lo pide: un código
// de varios MB no queda retenido. La marca es un número para que la tarea
// pendiente no sostenga el string.
let planoDelTurno = null;
let marcaPlano = 0;
// Cuenta cada entrada a abrirCodigo. El test del botón lo lee para trabar
// el reuso sin depender del reloj.
let aperturas = 0;

export function aperturasDelCodigo() {
  return aperturas;
}

function recordarPlano(texto, abierto) {
  marcaPlano += 1;
  const marca = marcaPlano;
  planoDelTurno = { texto, abierto, marca };
  queueMicrotask(() => {
    if (planoDelTurno && planoDelTurno.marca === marca) planoDelTurno = null;
  });
}

function tomarPlanoRecordado(texto) {
  const guardado = planoDelTurno;
  if (!guardado || guardado.texto !== texto) return null;
  planoDelTurno = null;
  return guardado.abierto;
}

export function abrirCodigo(texto) {
  aperturas += 1;
  const original = String(texto ?? '');
  if (original.length > LIMITE_CODIGO) {
    return { vacio: false, teniaFin: false, plano: null, demasiadoGrande: true };
  }
  if (original.trim() === '') return { vacio: true, teniaFin: false, plano: null };
  // Espacios, saltos y anchos cero se sacan ANTES de decodeURIComponent.
  // Si no, un `%2B` o un `%21END%21` partido al pegar (`%2\nB`, `%2\u200bB`,
  // `!\nEND!`) hace fallar el decode y una partida válida se lee como dañada.
  let s = sinInvisibles(original);
  if (s === '') return { vacio: true, teniaFin: false, plano: null };
  const finCodificado = /%21end%21/i.test(s);
  if (s.includes('%')) {
    s = s.replace(/%u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
    try {
      s = decodeURIComponent(s);
    } catch {
      // Si el % no es un escape válido, seguimos con lo que haya quedado.
    }
    // %E2%80%8B (ancho cero) y %20 recién aparecen al decodificar.
    s = sinInvisibles(s);
  }
  const teniaFin = finCodificado || /!END!/i.test(s);
  s = s.replace(/!END!.*$/i, '');
  const relleno = conRelleno(s);
  if (!relleno) return { vacio: false, teniaFin, plano: null, base64Invalido: true };
  try {
    const plano = decodificarBase64Utf8(relleno);
    if (!plano) return { vacio: false, teniaFin, plano: null, base64Invalido: true };
    return { vacio: false, teniaFin, plano, base64Invalido: false };
  } catch {
    return { vacio: false, teniaFin, plano: null, base64Invalido: true };
  }
}

function desempaquetar2(empacado) {
  const partes = new Array(empacado.length);
  for (let i = 0; i < empacado.length; i += 1) {
    partes[i] = empacado.charCodeAt(i).toString(2).slice(1);
  }
  return partes.join('');
}

function descomprimirBin(numero) {
  const bits = numero.toString(2).split('');
  bits.reverse();
  bits.shift();
  bits.pop();
  return bits;
}

function descomprimirBinGrande(texto) {
  const bits = [];
  for (const parte of String(texto).split(';')) {
    if (!parte) continue;
    const numero = Number.parseInt(parte.length > MAX_DIGITOS ? parte.slice(0, MAX_DIGITOS) : parte, 10);
    if (!Number.isFinite(numero)) continue;
    const pieza = descomprimirBin(numero);
    for (let i = 0; i < pieza.length; i += 1) bits.push(pieza[i]);
    if (bits.length > MAX_BITS) return null;
  }
  return bits;
}

// Devuelve el bitfield como string. null = demasiado grande para abrirlo.
// Un '2' u otro carácter que no sea 0/1 lo rechaza el llamador como dañado.
function bitsDesde(texto, version, pares) {
  if (!texto) return '';
  if (version < 1.035) {
    if (texto.length > MAX_ENTRADA_LISTA_VIEJA) return null;
    // LoadSave indexa el split, así que un hueco vacío cuenta. El `;` final
    // de WriteSave deja un segmento vacío que no es una mejora.
    const partes = texto.split(';');
    if (partes.length > 0 && partes[partes.length - 1] === '') partes.pop();
    if (partes.length > MAX_BITS) return null;
    const salida = [];
    for (const parte of partes) {
      const campos = parte.split(',');
      salida.push(Number.parseInt(campos[0], 10) ? '1' : '0');
      if (pares) salida.push(Number.parseInt(campos[1], 10) ? '1' : '0');
    }
    if (salida.length > MAX_BITS) return null;
    return salida.join('');
  }
  if (version < 1.05) {
    if (texto.length > MAX_ENTRADA_EMPAQUETADA) return null;
    const bits = descomprimirBinGrande(texto);
    if (bits == null) return null;
    return bits.join('');
  }
  if (version < 1.0502) {
    if (texto.length > MAX_ENTRADA_EMPAQUETADA) return null;
    const salida = [];
    for (let i = 0; i < texto.length; i += 1) {
      const codigo = texto.charCodeAt(i);
      const alto = (codigo >>> 8) & 0xff;
      const bajo = codigo & 0xff;
      // unpack del juego devuelve bytes. Si no son 0 o 1, el bitfield está roto.
      if ((alto !== 0 && alto !== 1) || (bajo !== 0 && bajo !== 1)) return '2';
      salida.push(alto === 1 ? '1' : '0', bajo === 1 ? '1' : '0');
    }
    if (salida.length > MAX_BITS) return null;
    return salida.join('');
  }
  if (version < 2.0046) {
    if (texto.length > MAX_ENTRADA_EMPAQUETADA) return null;
    const bits = desempaquetar2(texto);
    if (bits.length > MAX_BITS) return null;
    return bits;
  }
  if (texto.length > MAX_BITS) return null;
  return texto;
}

function soloBits(texto) {
  for (let i = 0; i < texto.length; i += 1) {
    const codigo = texto.charCodeAt(i);
    if (codigo !== 48 && codigo !== 49) return false;
  }
  return true;
}

function bitsPreferencias(texto, version) {
  if (!texto) return [];
  if (version < 1.0503) return texto.split('');
  if (version < 2.0046) return desempaquetar2(texto).split('');
  return texto.split('');
}

function numero(texto, entero = false) {
  if (texto == null || texto === '') return 0;
  // Un campo numérico real entra en notación científica corta. Miles de dígitos
  // no son un valor del juego y parseFloat los recorre al pedo.
  if (texto.length > MAX_DIGITOS) return 0;
  const valor = entero ? Number.parseInt(texto, 10) : Number.parseFloat(texto);
  return Number.isFinite(valor) ? valor : 0;
}

function leerFecha(texto, advertencias, etiqueta) {
  if (texto == null || texto === '') return 0;
  const valor = numero(texto, true);
  if (valor <= 0 || valor > FECHA_MAXIMA || Number.isNaN(new Date(valor).getTime())) {
    advertencias.push(`La fecha de ${etiqueta} no entra en un calendario. La muestro como desconocida.`);
    return 0;
  }
  return valor;
}

function leerEdificio(entrada, version) {
  const partes = entrada.split(',');
  if (partes.length < 4 || partes[0] === '' || Number.isNaN(Number.parseInt(partes[0], 10))) return null;
  const cantidad = numero(partes[0], true);
  const comprados = numero(partes[1], true);
  const galletasProducidas = numero(partes[2]);
  let nivel = numero(partes[3], true);
  if (version < 2.003) nivel = 0;
  let silenciado = 0;
  let maximo = cantidad;
  // El minijuego es el quinto campo. Desde la 2.024, silenciado y máximo van al
  // final: si el quinto campo trajera comas, el medio es el minijuego.
  let minijuegoCrudo = '';
  if (version >= 2.024 && partes.length >= 7) {
    maximo = numero(partes[partes.length - 1], true);
    silenciado = numero(partes[partes.length - 2], true) ? 1 : 0;
    minijuegoCrudo = partes.slice(4, -2).join(',');
  } else if (partes.length >= 6) {
    silenciado = numero(partes[5], true) ? 1 : 0;
    minijuegoCrudo = partes[4] || '';
  }
  return { cantidad, comprados, galletasProducidas, nivel, silenciado, maximo, minijuegoCrudo };
}

function nombreEdificio(indice) {
  return edificios[indice]?.nombre || `Edificio desconocido #${indice}`;
}

function nombresActivos(bits, catalogo, paso, desplazado) {
  const nombres = [];
  const total = Math.floor(bits.length / paso);
  let activos = 0;
  for (let i = 0; i < total; i += 1) {
    if (bits[i * paso + desplazado] !== '1') continue;
    activos += 1;
    if (nombres.length >= MAX_NOMBRES_LISTA) continue;
    nombres.push(catalogo[i] || (paso === 2 ? `Mejora desconocida #${i}` : `Logro desconocido #${i}`));
  }
  return { activos, total, nombres, recortado: activos > nombres.length };
}

function profundidadExcesiva(texto) {
  let profundidad = 0;
  for (let i = 0; i < texto.length; i += 1) {
    const codigo = texto.charCodeAt(i);
    if (codigo !== 123 && codigo !== 91) {
      if (codigo === 125 || codigo === 93) profundidad -= 1;
      continue;
    }
    profundidad += 1;
    if (profundidad > MAX_PROFUNDIDAD_JSON) return true;
  }
  return false;
}

function acortar(texto, maximo) {
  const valor = texto || '';
  if (valor.length <= maximo) return { texto: valor, recortado: false };
  return { texto: valor.slice(0, maximo), recortado: true };
}

function leerMods(seccion) {
  const lista = [];
  const datos = [];
  let omitioJson = false;
  let listaEnorme = false;
  if (!seccion) return { lista, datos, omitioJson, listaEnorme };
  for (const parte of seccion.split(';')) {
    if (!parte) continue;
    const corte = parte.indexOf(':');
    if (corte < 0) continue;
    const id = parte.slice(0, corte);
    const cuerpo = parte.slice(corte + 1).replaceAll('[P]', '|').replaceAll('[S]', ';');
    if (id === 'META') {
      if (demasiadosSeparadores(cuerpo, 44, 300)) {
        listaEnorme = true;
        continue;
      }
      for (const crudo of cuerpo.split(',')) {
        if (!crudo) continue;
        const asterisco = crudo.startsWith('*');
        const nombre = acortar(asterisco ? crudo.slice(1) : crudo, 200);
        lista.push({
          nombre: nombre.texto,
          asterisco,
        });
      }
      continue;
    }
    let versionMod = null;
    let jsonOmitido = false;
    if (cuerpo.length > MAX_JSON_MOD || profundidadExcesiva(cuerpo)) {
      // JSON.parse de un árbol enorme o muy anidado se come la pestaña. Ni lo intentamos.
      jsonOmitido = true;
    } else {
      try {
        const json = JSON.parse(cuerpo);
        if (json && typeof json === 'object' && Object.prototype.hasOwnProperty.call(json, 'lastVersion') && typeof json.lastVersion === 'string') {
          versionMod = json.lastVersion;
        }
      } catch {
        versionMod = null;
      }
    }
    if (jsonOmitido) omitioJson = true;
    datos.push({ id: id.slice(0, 200), caracteres: cuerpo.length, version: versionMod ? versionMod.slice(0, 80) : null, jsonOmitido });
  }
  return { lista, datos, omitioJson, listaEnorme };
}

function leerEfectos(seccion) {
  if (!seccion) return [];
  const efectos = [];
  for (const parte of seccion.split(';')) {
    if (!parte) continue;
    const campos = parte.split(',');
    const id = numero(campos[0], true);
    const duracionMaxima = numero(campos[1], true);
    const restante = numero(campos[2], true);
    const argumento = campos[3] === undefined || campos[3] === '' ? null : numero(campos[3]);
    const nombre = EFECTOS[id] || `efecto #${id}`;
    const potencia = argumento != null && Number.isFinite(argumento) ? ` ×${argumento}` : '';
    efectos.push({
      id,
      nombre,
      fotogramas: restante,
      fotogramasMaximos: duracionMaxima,
      argumento,
      texto: `${nombre}${potencia}, quedaban ${formatearFotogramas(restante)}`,
    });
  }
  return efectos;
}

function leerApariencia(texto) {
  if (!texto) return [];
  const partes = texto.split(',');
  const tope = Math.min(partes.length, 32);
  const salida = [];
  for (let indice = 0; indice < tope; indice += 1) {
    salida.push({
      id: GENES[indice] || `gen desconocido #${indice}`,
      indice: numero(partes[indice], true),
    });
  }
  return salida;
}

function enteroLimpio(texto) {
  if (texto == null || texto === '') return { presente: false, valor: 0 };
  if (texto.length > MAX_DIGITOS || !/^-?\d+$/.test(texto)) return { presente: true, valor: null };
  return { presente: true, valor: Number.parseInt(texto, 10) };
}

function nombreDeLista(lista, id, femenino) {
  const suelto = femenino ? 'desconocida' : 'desconocido';
  if (!Number.isInteger(id) || id < 0 || id >= lista.length) {
    return { id, nombre: id == null ? suelto : `${suelto} (${id})`, conocido: false, accion: '' };
  }
  const item = lista[id];
  if (typeof item === 'string') return { id, nombre: item, conocido: true, accion: '' };
  return { id, nombre: item.nombre, accion: item.accion, conocido: true };
}

// Un campo ausente es 0, igual que el resto de las estadísticas. Uno presente
// que no es un entero, o que cae fuera de la lista, no se disfraza de la etapa 0.
function idEnLista(texto, lista, advertencias, etiqueta, femenino) {
  const suelto = femenino ? 'desconocida' : 'desconocido';
  const leido = enteroLimpio(texto);
  if (!leido.presente) return nombreDeLista(lista, 0, femenino);
  if (leido.valor == null) {
    advertencias.push(`El campo ${etiqueta} no es un número entero. Lo muestro como ${suelto}.`);
    return { id: null, nombre: suelto, conocido: false, accion: '' };
  }
  const entrada = nombreDeLista(lista, leido.valor, femenino);
  if (!entrada.conocido) {
    advertencias.push(`El campo ${etiqueta} vale ${leido.valor} y no está en la lista del fuente. Lo muestro como ${suelto}.`);
  }
  return entrada;
}

function leerEtapaDragon(texto, version, advertencias) {
  const leido = enteroLimpio(texto);
  if (!leido.presente) return nombreDeLista(ETAPAS_DRAGON, 0, true);
  if (leido.valor == null) {
    advertencias.push('La etapa del dragón no es un número entero. La muestro como desconocida.');
    return { id: null, nombre: 'desconocida', accion: '', conocido: false };
  }
  // LoadSave, versiones anteriores a 2.0041: si el índice es la penúltima
  // etapa de la lista actual, el juego lo pasa a la última.
  let id = leido.valor;
  if (version < 2.0041 && id === ETAPAS_DRAGON.length - 2) {
    id = ETAPAS_DRAGON.length - 1;
    advertencias.push('Esta partida es anterior a la 2.0041 y guardó la penúltima etapa del dragón. Al cargar, el juego la pasa a la última.');
  }
  const etapa = nombreDeLista(ETAPAS_DRAGON, id, true);
  if (!etapa.conocido) {
    advertencias.push(`La etapa del dragón ${id} no está en las ${ETAPAS_DRAGON.length} del fuente. La muestro como desconocida.`);
  }
  return etapa;
}

function leerVolumen(texto, advertencias, etiqueta) {
  const leido = enteroLimpio(texto);
  if (!leido.presente) return 0;
  if (leido.valor == null) {
    advertencias.push(`El ${etiqueta} no es un número entero. Lo dejé en cero.`);
    return 0;
  }
  if (leido.valor < 0 || leido.valor > 100) {
    advertencias.push(`El ${etiqueta} está fuera de 0 a 100, que es el rango del deslizador. Lo muestro igual.`);
  }
  return leido.valor;
}

function leerConteo(texto, advertencias, etiqueta) {
  const valor = numero(texto, true);
  if (valor < 0) advertencias.push(`La cantidad de ${etiqueta} es negativa. La muestro igual.`);
  else if (valor > TOPE_CONTEO) advertencias.push(`La cantidad de ${etiqueta} es desmedida. La muestro igual.`);
  return valor;
}

function leerGalletasCampo(texto, advertencias, etiqueta) {
  const valor = numero(texto);
  if (valor < 0) advertencias.push(`Las ${etiqueta} son negativas. Las muestro igual.`);
  return valor;
}

function leerFotogramas(texto, advertencias, etiqueta) {
  const valor = numero(texto, true);
  if (valor < 0) {
    advertencias.push(`El tiempo de ${etiqueta} es negativo. Lo muestro igual.`);
  } else {
    const segundos = Math.round(valor / 30);
    if (!Number.isFinite(segundos) || segundos > 1e12) {
      advertencias.push(`El tiempo de ${etiqueta} es desmedido. Lo muestro igual.`);
    }
  }
  return valor;
}

function textoTiempo(fotogramas) {
  if (fotogramas < 0) return 'un tiempo negativo';
  return formatearFotogramas(fotogramas);
}

// researchT en -1 es el centinela de "ya terminó" (el lazo de lógica lo pone
// ahí y pasa nextResearch a 0). Otro negativo no es ese centinela.
function leerTiempoInvestigacion(texto, advertencias) {
  const leido = enteroLimpio(texto);
  if (!leido.presente) return 0;
  if (leido.valor == null) {
    advertencias.push('El tiempo de la investigación no es un número entero. Lo dejé en cero.');
    return 0;
  }
  if (leido.valor === -1) return -1;
  if (leido.valor < 0) {
    advertencias.push('El tiempo de la investigación es negativo y no es el -1 de «ya terminó». Lo muestro igual.');
    return leido.valor;
  }
  const segundos = Math.round(leido.valor / 30);
  if (!Number.isFinite(segundos) || segundos > 1e12) {
    advertencias.push('El tiempo de la investigación es desmedido. Lo muestro igual.');
  }
  return leido.valor;
}

// nextResearch es el id de una mejora. El 0 no es la mejora 0: el juego lo
// trata como "no hay ninguna" (`if (Game.nextResearch)`).
function leerInvestigacion(idTexto, tiempoTexto, advertencias) {
  const fotogramas = leerTiempoInvestigacion(tiempoTexto, advertencias);
  const leido = enteroLimpio(idTexto);
  if (!leido.presente || leido.valor === 0) {
    return { id: 0, nombre: 'Ninguna', fotogramas };
  }
  if (leido.valor == null) {
    advertencias.push('La investigación no es un id entero. La muestro como desconocida.');
    return { id: null, nombre: 'desconocida', fotogramas };
  }
  if (!Number.isInteger(leido.valor) || leido.valor < 0 || leido.valor >= mejoras.length) {
    advertencias.push(`La investigación ${leido.valor} no está en el catálogo de mejoras. La muestro como desconocida.`);
    const nombre = leido.valor < 0 ? `desconocida (${leido.valor})` : `Mejora desconocida #${leido.valor}`;
    return { id: leido.valor, nombre, fotogramas };
  }
  return { id: leido.valor, nombre: mejoras[leido.valor], fotogramas };
}

function textoInvestigacion(fotogramas) {
  if (fotogramas === -1) return 'ya terminó';
  return textoTiempo(fotogramas);
}

// fortuneGC y fortuneCPS son banderas. El cartel las ofrece si el valor es
// falsy. 0 es no, 1 es sí. Otro número no se disfraza.
function leerBandera(texto, advertencias, etiqueta) {
  const leido = enteroLimpio(texto);
  if (!leido.presente || leido.valor === 0) return { valor: 0, texto: 'No' };
  if (leido.valor === 1) return { valor: 1, texto: 'Sí' };
  if (leido.valor == null) {
    advertencias.push(`La ${etiqueta} no es un 0 o un 1. No la tomo como clickeada.`);
    return { valor: null, texto: 'no es un sí/no' };
  }
  advertencias.push(`La ${etiqueta} vale ${leido.valor}. El juego la usa como sí/no: 0 es no y 1 es sí.`);
  return { valor: leido.valor, texto: String(leido.valor) };
}

// lumpT es Date.now() de cuando el terrón empezó. LoadSave hace
// `spl[44] ? parseInt(spl[44]) : Date.now()`: el string "0" es truthy y se
// queda. Solo el campo vacío pasa a la hora de cargar. Un 0 no es una fecha
// que mostremos, y no inventamos "ahora".
function leerMarcaTerron(texto, advertencias) {
  if (texto == null || texto === '' || texto === '0') return 0;
  return leerFecha(texto, advertencias, 'arranque del terrón');
}

// Desde la 2.022, lumpRefill son fotogramas que faltan (doLumps lo descuenta).
// getLumpRefillMax es fps*60*15, 15 minutos. Antes el juego tira el valor
// guardado y pone fps*60. El rótulo viejo de WriteSave habla de una fecha.
const VERSION_RELLENO_FOTOGRAMAS = 2.022;
const RELLENO_VERSION_VIEJA = 30 * 60;

function leerRellenoTerron(texto, version, advertencias) {
  if (version < VERSION_RELLENO_FOTOGRAMAS) {
    advertencias.push('Esta partida es anterior a la 2.022. Al cargar, el juego descarta la espera guardada del terrón y pone 60 segundos.');
    return RELLENO_VERSION_VIEJA;
  }
  return leerFotogramas(texto, advertencias, 'la espera del terrón');
}

function textoRelleno(fotogramas) {
  if (fotogramas === 0) return 'se puede rellenar';
  if (fotogramas < 0) return 'un tiempo negativo';
  return formatearFotogramas(fotogramas);
}

function leerBoveda(texto, advertencias) {
  if (!texto) return { entradas: [], omitida: false, invalidas: 0 };
  if (texto.length > MAX_LARGO_BOVEDA) {
    advertencias.push('La bóveda trae un texto demasiado largo. No la desplegué.');
    return { entradas: [], omitida: true, invalidas: 0 };
  }
  const partes = texto.split(',');
  let ocupadas = 0;
  for (let i = 0; i < partes.length; i += 1) {
    if (partes[i].trim() !== '') ocupadas += 1;
    if (ocupadas > MAX_ENTRADAS_BOVEDA) {
      advertencias.push('La bóveda trae demasiadas entradas. No la desplegué.');
      return { entradas: [], omitida: true, invalidas: 0 };
    }
  }
  const entradas = [];
  let invalidas = 0;
  for (let i = 0; i < partes.length; i += 1) {
    const token = partes[i].trim();
    if (token === '') continue;
    if (!/^\d{1,6}$/.test(token)) {
      invalidas += 1;
      continue;
    }
    const id = Number(token);
    entradas.push({
      id,
      nombre: mejoras[id] || `Mejora desconocida #${id}`,
    });
  }
  if (invalidas > 0) {
    advertencias.push('La bóveda trae entradas que no son un id de mejora. No las muestro.');
  }
  return { entradas, omitida: false, invalidas };
}

function textoVacioBoveda(boveda) {
  if (boveda?.omitida) return 'No armé la lista: hay demasiadas entradas.';
  if ((boveda?.invalidas || 0) > 0 && (boveda?.entradas || []).length === 0) {
    return 'No había un id de mejora para mostrar.';
  }
  return 'La bóveda no esconde mejoras.';
}

function seccionExcesiva(texto, largo, maxSeparadores) {
  if (!texto) return false;
  if (texto.length > largo) return true;
  if (maxSeparadores == null) return false;
  return demasiadosSeparadores(texto, 59, maxSeparadores);
}

export function detectar(texto) {
  const abierto = abrirCodigo(texto);
  recordarPlano(texto, abierto);
  if (abierto.demasiadoGrande) return 0.99;
  if (abierto.vacio) return 0;
  if (!abierto.plano) return abierto.teniaFin ? 0.62 : 0.08;
  // Muchos "|" no es un export: partirlos armaría un arreglo gigante.
  if (demasiadosSeparadores(abierto.plano, 124, MAX_PIPES)) return abierto.teniaFin ? 0.55 : 0.12;
  const secciones = abierto.plano.split('|');
  const cruda = secciones[0] || '';
  const version = Number.parseFloat(cruda);
  const versionOk = /^\d+\.\d+$/.test(cruda) && version >= 1 && version < 100;
  if (!versionOk) return abierto.teniaFin ? 0.55 : 0.12;
  const stats = secciones[4] || '';
  const corte = stats.indexOf(';');
  const primer = (corte === -1 ? stats : stats.slice(0, corte)).slice(0, MAX_DIGITOS);
  const statsOk = primer.length > 0 && Number.isFinite(Number.parseFloat(primer));
  const edificiosOk = /\d+,\d+,\d+/.test((secciones[5] || '').slice(0, 240));
  if (statsOk && edificiosOk && secciones.length >= 6) return abierto.teniaFin ? 0.98 : 0.9;
  if (statsOk && secciones.length >= 5) return abierto.teniaFin ? 0.84 : 0.66;
  return abierto.teniaFin ? 0.7 : 0.4;
}

export function decodificar(texto) {
  try {
    return decodificarPlano(texto);
  } catch {
    return { ok: false, error: MENSAJE_DANADO, advertencias: [] };
  }
}

function decodificarPlano(texto) {
  const abierto = tomarPlanoRecordado(texto) || abrirCodigo(texto);
  if (abierto.demasiadoGrande) {
    return { ok: false, error: MENSAJE_LARGO, advertencias: [] };
  }
  if (abierto.vacio) {
    return { ok: false, error: 'Pegá un código de exportación o subí el archivo de la partida.', advertencias: [] };
  }
  if (!abierto.plano) {
    return { ok: false, error: abierto.teniaFin ? MENSAJE_DANADO : MENSAJE_TRUNCADO, advertencias: [] };
  }
  if (demasiadosSeparadores(abierto.plano, 124, MAX_PIPES)) {
    return { ok: false, error: MENSAJE_DANADO, advertencias: [] };
  }

  const secciones = abierto.plano.split('|');
  const versionTexto = secciones[0] || '';
  const version = Number.parseFloat(versionTexto);
  if (!/^\d+(\.\d+)?$/.test(versionTexto) || !Number.isFinite(version)) {
    return { ok: false, error: MENSAJE_DANADO, advertencias: [] };
  }
  if (secciones.length < 5 || secciones[2] == null || secciones[4] == null) {
    return { ok: false, error: MENSAJE_TRUNCADO, advertencias: [] };
  }

  const advertencias = [];
  if (!abierto.teniaFin) {
    advertencias.push('El código no traía el cierre !END!. Igual lo leí, pero si ves datos raros puede estar cortado.');
  }
  if (version < 1.035) {
    advertencias.push(`La versión ${versionTexto} guarda las mejoras y los logros en una lista separada por punto y coma. Los leí con el método de esa época.`);
  } else if (version < 2.0046) {
    advertencias.push(`La versión ${versionTexto} guarda las mejoras y los logros empaquetados. Los abrí con el método de esa época.`);
  }
  if (version > VERSION_CONOCIDA) {
    advertencias.push(`La versión ${versionTexto} es más nueva que la ${VERSION_CONOCIDA} que conoce este lector. La leí igual; si algún número no cierra, puede haber cambiado el formato.`);
  }
  if (seccionExcesiva(secciones[2], MAX_LARGO_SECCION, 40) || seccionExcesiva(secciones[4], MAX_LARGO_SECCION, MAX_CAMPOS_STATS)) {
    return { ok: false, error: MENSAJE_ENORME, advertencias };
  }

  const carrera = secciones[2].split(';');
  const misc = secciones[4].split(';');
  const muestraGalletas = (misc[0] || '').slice(0, MAX_DIGITOS);
  if (misc.length < 2 || muestraGalletas === '' || Number.isNaN(Number.parseFloat(muestraGalletas))) {
    return { ok: false, error: MENSAJE_TRUNCADO, advertencias };
  }
  if (INDICES_NUMERICOS_STATS.some((indice) => (misc[indice] || '').length > MAX_DIGITOS)) {
    advertencias.push('Hay un número demasiado largo en las estadísticas. Lo dejé en cero: no entra en un valor que se pueda mostrar.');
  }

  const galletas = numero(misc[0]);
  const galletasHorneadasAscension = numero(misc[1]);
  const galletasEntregadas = numero(misc[8]);
  const temporadaCruda = misc[22] || '';
  const temporadaCorta = acortar(temporadaCruda, 80);
  const temporadaId = temporadaCorta.texto;
  let temporada = 'Ninguna';
  if (temporadaCruda) {
    temporada = TEMPORADAS[temporadaCruda] || null;
    if (!temporada) {
      temporada = temporadaId;
      advertencias.push(temporadaCorta.recortado
        ? 'La temporada trae un nombre larguísimo y no está en la lista que conocemos. Muestro solo el principio.'
        : `La temporada "${temporadaId}" no está en la lista que conocemos. La dejo con el nombre crudo.`);
    }
  }

  const modoId = numero(misc[29], true);
  const modo = MODOS_ASCENSION[modoId] || `desconocido (${modoId})`;
  if (!(modoId in MODOS_ASCENSION)) {
    advertencias.push(`El modo de ascensión ${modoId} no está documentado en el fuente que leí.`);
  }

  const tipoTerronId = numero(misc[46], true);
  const tipoTerron = TIPOS_TERRON[tipoTerronId] || `desconocido (${tipoTerronId})`;

  const seccionEdificios = secciones[5] || '';
  if (seccionExcesiva(seccionEdificios, MAX_LARGO_SECCION, MAX_EDIFICIOS)) {
    return { ok: false, error: MENSAJE_ENORME, advertencias };
  }
  const trozosEdificios = seccionEdificios.split(';');
  if (trozosEdificios.length > 0 && trozosEdificios[trozosEdificios.length - 1] === '') trozosEdificios.pop();
  if (trozosEdificios.length > MAX_EDIFICIOS) {
    return { ok: false, error: MENSAJE_ENORME, advertencias };
  }
  const edificiosLeidos = [];
  trozosEdificios.forEach((entrada, indice) => {
    if (entrada === '') {
      advertencias.push(`No pude leer el edificio #${indice}. Lo salteo.`);
      return;
    }
    const edificio = leerEdificio(entrada, version);
    if (!edificio) {
      advertencias.push(`No pude leer el edificio #${indice}. Lo salteo.`);
      return;
    }
    edificiosLeidos.push({
      indice,
      nombre: nombreEdificio(indice),
      nombreIngles: edificios[indice]?.ingles || null,
      ...edificio,
    });
  });
  if (trozosEdificios.length > 0) {
    const ultima = trozosEdificios[trozosEdificios.length - 1];
    if (ultima !== '' && ultima.split(',').length < 4) {
      return { ok: false, error: MENSAJE_TRUNCADO, advertencias };
    }
  }
  if (secciones.length < 8) {
    return { ok: false, error: MENSAJE_TRUNCADO, advertencias };
  }

  const seccionEfectos = secciones[8] || '';
  const seccionMods = secciones[9] || '';
  if (seccionExcesiva(seccionEfectos, MAX_LARGO_SECCION, MAX_EFECTOS) || seccionExcesiva(seccionMods, MAX_LARGO_MODS, MAX_MODS)) {
    return { ok: false, error: MENSAJE_ENORME, advertencias };
  }

  const bitsMejoras = bitsDesde(secciones[6] || '', version, true);
  const bitsLogros = bitsDesde(secciones[7] || '', version, false);
  if (bitsMejoras == null || bitsLogros == null) {
    return { ok: false, error: MENSAJE_ENORME, advertencias };
  }
  if (!soloBits(bitsMejoras) || !soloBits(bitsLogros)) {
    return { ok: false, error: MENSAJE_DANADO, advertencias };
  }
  if (bitsMejoras.length % 2 !== 0) {
    advertencias.push('El bitfield de mejoras tiene una longitud impar. Puede que el código esté cortado al final.');
  }

  const compradas = nombresActivos(bitsMejoras, mejoras, 2, 1);
  const desbloqueadas = nombresActivos(bitsMejoras, mejoras, 2, 0);
  const logrosLeidos = nombresActivos(bitsLogros, logros, 1, 0);
  if (compradas.recortado || desbloqueadas.recortado) {
    advertencias.push(`Hay demasiadas mejoras para listarlas todas en la página. En pantalla van los primeros ${MAX_NOMBRES_LISTA} nombres; el conteo sigue siendo el total. La descarga trae la lista completa.`);
  }
  if (logrosLeidos.recortado) {
    advertencias.push(`Hay demasiados logros para listarles el nombre en la página. En pantalla van los primeros ${MAX_NOMBRES_LISTA}; el conteo sigue siendo el total. La descarga trae la lista completa.`);
  }

  const permanentes = [30, 31, 32, 33, 34].map((indice, ranura) => {
    const id = misc[indice] === undefined || misc[indice] === '' ? -1 : numero(misc[indice], true);
    return {
      ranura: ranura + 1,
      id,
      nombre: id < 0 ? 'vacía' : (mejoras[id] || `Mejora desconocida #${id}`),
    };
  });

  const mods = leerMods(seccionMods);
  if (mods.omitioJson) {
    advertencias.push('Un mod trae un bloque de datos demasiado grande o demasiado anidado. Lo cuento, pero no lo interpreté.');
  }
  if (mods.listaEnorme) {
    advertencias.push('La lista META de mods es demasiado larga. No la desplegué.');
  }
  const efectos = leerEfectos(seccionEfectos);
  const apariencia = leerApariencia(carrera[5] || '');
  const nombreCrudo = acortar(carrera[3] || '', 300);
  if (nombreCrudo.recortado) {
    advertencias.push('El nombre de la panadería es demasiado largo. Muestro solo el principio.');
  }
  const minijuegosLeidos = leerMinijuegos(edificiosLeidos, nombreCrudo.texto);
  for (const aviso of minijuegosLeidos.avisos) advertencias.push(aviso);
  for (const edificio of edificiosLeidos) delete edificio.minijuegoCrudo;

  // El índice es el del campo en la sección (54 es el último con nombre). Un hueco
  // vacío no corre la numeración: el #56 sigue siendo el #56.
  const camposDesconocidos = misc.slice(55).flatMap((valor, indice) => (
    valor === '' ? [] : [{ indice: 55 + indice, valor }]
  ));
  if (camposDesconocidos.length > 0) {
    advertencias.push('Hay campos de más al final de las estadísticas. Esta versión del lector no les pone nombre: quedan como desconocidos.');
  }

  const santa = idEnLista(misc[18], NIVELES_SANTA, advertencias, 'de Papá Noel', false);
  const leche = idEnLista(misc[7], LECHES, advertencias, 'de la leche', false);
  const auraDragon = idEnLista(misc[36], AURAS, advertencias, 'del aura del dragón', true);
  const auraDragon2 = idEnLista(misc[37], AURAS, advertencias, 'de la segunda aura', true);
  const nivelDragon = leerEtapaDragon(misc[35], version, advertencias);
  const boveda = leerBoveda(misc[47] || '', advertencias);
  const promesas = leerConteo(misc[10], advertencias, 'promesas a las ancianas');
  const promesaFotogramas = leerFotogramas(misc[11], advertencias, 'la promesa');
  const galletasAbsorbidas = leerGalletasCampo(misc[16], advertencias, 'galletas absorbidas');
  const devoradoresExplotados = leerConteo(misc[17], advertencias, 'devoradores explotados');
  const renos = leerConteo(misc[19], advertencias, 'renos');
  const devoradores = {
    cantidad: leerConteo(misc[24], advertencias, 'devoradores con galletas'),
    galletas: leerGalletasCampo(misc[23], advertencias, 'galletas en los devoradores'),
    brillantes: leerConteo(misc[40], advertencias, 'devoradores brillantes'),
    galletasBrillantes: leerGalletasCampo(misc[41], advertencias, 'galletas en los brillantes'),
  };
  const volumen = leerVolumen(misc[39], advertencias, 'volumen');
  const volumenMusica = leerVolumen(misc[52], advertencias, 'volumen de la música');
  const investigacion = leerInvestigacion(misc[12], misc[13], advertencias);
  const sonidoGalleta = idEnLista(misc[38], SONIDOS_GALLETA, advertencias, 'del sonido de la galleta dorada', false);
  const arranqueTerron = leerMarcaTerron(misc[44], advertencias);
  const rellenoTerron = leerRellenoTerron(misc[45], version, advertencias);
  const fortunaDorada = leerBandera(misc[49], advertencias, 'fortuna de galleta dorada');
  const fortunaCps = leerBandera(misc[50], advertencias, 'fortuna de g/s');
  const galletasRegaladas = leerConteo(misc[53], advertencias, 'galletas regaladas');
  const galletasRecibidas = leerConteo(misc[54], advertencias, 'galletas recibidas');

  const datos = {
    version: versionTexto,
    versionNumero: version,
    nombre: nombreCrudo.texto || 'sin nombre',
    semilla: carrera[4] || '',
    fechas: {
      inicioAscension: leerFecha(carrera[0], advertencias, 'arranque de esta ascensión'),
      inicioPartida: leerFecha(carrera[1], advertencias, 'arranque de la partida'),
      ultimoGuardado: leerFecha(carrera[2], advertencias, 'último guardado'),
    },
    galletas,
    galletasHorneadasAscension,
    galletasEntregadas,
    galletasHorneadasTotal: galletasHorneadasAscension + galletasEntregadas,
    clics: numero(misc[2], true),
    galletasHechasAMano: numero(misc[4]),
    galletasDoradas: numero(misc[3], true),
    galletasDoradasAscension: numero(misc[15], true),
    galletasDoradasPerdidas: numero(misc[5], true),
    prestigio: numero(misc[25]),
    chipsCelestiales: numero(misc[26]),
    chipsCelestialesGastados: numero(misc[27]),
    galletasCelestiales: numero(misc[28]),
    ascensiones: numero(misc[14], true),
    modoAscension: { id: modoId, nombre: modo },
    temporada: { id: temporadaId, nombre: temporada, fotogramas: numero(misc[20], true), usos: numero(misc[21], true) },
    terrones: numero(misc[42], true),
    terronesTotales: numero(misc[43], true),
    tipoTerron: { id: tipoTerronId, nombre: tipoTerron },
    edificios: edificiosLeidos,
    edificiosTotal: edificiosLeidos.reduce((suma, edificio) => suma + edificio.cantidad, 0),
    minijuegos: minijuegosLeidos.minijuegos,
    mejoras: {
      compradas: compradas.activos,
      desbloqueadas: desbloqueadas.activos,
      total: compradas.total,
      nombresCompradas: compradas.nombres,
      // La descarga lista compradas, desbloqueadas y faltantes con estos bits.
      // Los paneles siguen usando solo los nombres conseguidos, con tope.
      bits: bitsMejoras,
    },
    logros: {
      obtenidos: logrosLeidos.activos,
      total: logrosLeidos.total,
      nombres: logrosLeidos.nombres,
      bits: bitsLogros,
    },
    mejorasPermanentes: permanentes,
    promesas,
    promesaFotogramas,
    galletasAbsorbidas,
    devoradoresExplotados,
    santa,
    renos,
    devoradores,
    nivelDragon,
    auraDragon,
    auraDragon2,
    volumen,
    volumenMusica,
    investigacion,
    sonidoGalleta,
    arranqueTerron,
    rellenoTerron,
    fortunaDorada,
    fortunaCps,
    galletasRegaladas,
    galletasRecibidas,
    leche,
    boveda,
    heraldos: numero(misc[48], true),
    fondoId: numero(misc[6], true),
    iraAnciana: numero(misc[9], true),
    cpsMaximo: numero(misc[51]),
    apariencia,
    efectos,
    mods,
    camposDesconocidos,
  };

  return {
    ok: true,
    juego: 'cookie-clicker',
    nombreJuego: 'Cookie Clicker',
    version: versionTexto,
    advertencias,
    datos,
    paneles: armarPaneles(datos),
  };
}

export function armarPaneles(datos, formatear = (valor) => String(valor)) {
  const temporadaDetalle = datos.temporada.id
    ? `Quedaban ${formatearFotogramas(datos.temporada.fotogramas)} cuando se guardó. La cambiaste ${formatear(datos.temporada.usos)} ${datos.temporada.usos === 1 ? 'vez' : 'veces'} con el cambiador.`
    : 'No había una temporada forzada.';

  const efecto = datos.efectos[0];
  const resumen = {
    id: 'resumen',
    tipo: 'tarjetas',
    titulo: 'Resumen de la partida',
    nota: 'Los números salen del código tal como se guardó. Nada de esto se vuelve a calcular contra el juego.',
    items: [
      { etiqueta: 'Panadería', texto: datos.nombre },
      { etiqueta: 'Versión', texto: datos.version },
      { etiqueta: 'Arranque de la partida', fecha: datos.fechas.inicioPartida },
      { etiqueta: 'Arranque de esta ascensión', fecha: datos.fechas.inicioAscension },
      { etiqueta: 'Último guardado', fecha: datos.fechas.ultimoGuardado },
      { etiqueta: 'Galletas en el banco', numero: datos.galletas },
      { etiqueta: 'Horneadas esta ascensión', numero: datos.galletasHorneadasAscension },
      { etiqueta: 'Horneadas en total', numero: datos.galletasHorneadasTotal, detalle: 'Esta ascensión más las que entregaste al ascender.' },
      { etiqueta: 'Clics en la galleta', numero: datos.clics, detalle: 'En esta ascensión.' },
      { etiqueta: 'Galletas hechas a mano', numero: datos.galletasHechasAMano },
      { etiqueta: 'Galletas doradas', numero: datos.galletasDoradas, detalle: `${formatear(datos.galletasDoradasAscension)} en esta ascensión.` },
      { etiqueta: 'Temporada', texto: datos.temporada.nombre, detalle: temporadaDetalle },
      { etiqueta: 'Leche', texto: datos.leche.nombre, detalle: datos.leche.id == null ? 'El save no trae un id de la lista.' : `Id ${formatear(datos.leche.id)} de Game.AllMilks.` },
      { etiqueta: 'Terrones de azúcar', numero: datos.terrones, detalle: `${formatear(datos.terronesTotales)} cosechados en total. El que está creciendo es ${datos.tipoTerron.nombre}. ${fraseRelleno(datos.rellenoTerron)}` },
      { etiqueta: 'Edificios en total', numero: datos.edificiosTotal },
    ],
  };
  if (efecto) resumen.items.push({ etiqueta: 'Efecto al guardar', texto: efecto.texto });

  const maxNivel = datos.edificios.reduce((max, edificio) => Math.max(max, edificio.nivel), 0);
  const panelEdificios = {
    id: 'edificios',
    tipo: 'barras',
    titulo: 'Edificios',
    nota: maxNivel > 0
      ? 'La barra compara cuántos tenés de cada uno. El detalle trae el nivel y cuántos compraste en esta ascensión, vendidos incluidos.'
      : 'La barra compara cuántos tenés de cada uno.',
    items: datos.edificios.map((edificio) => ({
      etiqueta: edificio.nombre,
      valor: edificio.cantidad,
      detalle: `nivel ${formatear(edificio.nivel)} · comprados ${formatear(edificio.comprados)}${detalleMinijuego(minijuegoDe(datos, edificio.indice))}`,
    })),
  };

  const panelProgreso = {
    id: 'progreso',
    tipo: 'progreso',
    titulo: 'Logros y mejoras',
    nota: 'Los nombres salen de la traducción oficial al español. Si un id no está en esa lista, lo marcamos como desconocido.',
    grupos: [
      {
        etiqueta: 'Logros',
        obtenidos: datos.logros.obtenidos,
        total: datos.logros.total,
        detalle: 'Los que esta versión del juego cuenta en el bitfield.',
        nombres: datos.logros.nombres,
      },
      {
        etiqueta: 'Mejoras compradas',
        obtenidos: datos.mejoras.compradas,
        total: datos.mejoras.total,
        detalle: `${formatear(datos.mejoras.desbloqueadas)} desbloqueadas, compres o no.`,
        nombres: datos.mejoras.nombresCompradas,
      },
    ],
  };

  const permanentes = datos.mejorasPermanentes
    .map((ranura) => `${ranura.ranura}. ${ranura.nombre}`)
    .join(' · ');

  const panelPrestigio = {
    id: 'prestigio',
    tipo: 'tarjetas',
    titulo: 'Prestigio y ascensión',
    nota: 'Prestigio y pepitas son los valores guardados. Al importar, el juego vuelve a calcular el prestigio a partir de las galletas entregadas.',
    items: [
      { etiqueta: 'Prestigio', numero: datos.prestigio },
      { etiqueta: 'Pepitas celestiales', numero: datos.chipsCelestiales, detalle: 'Las que tenés sin gastar.' },
      { etiqueta: 'Pepitas gastadas', numero: datos.chipsCelestialesGastados },
      { etiqueta: 'Ascensiones', numero: datos.ascensiones },
      { etiqueta: 'Modo de la ascensión', texto: datos.modoAscension.nombre },
      { etiqueta: 'Dragón', texto: datos.nivelDragon.nombre, detalle: detalleDragon(datos.nivelDragon) },
      { etiqueta: 'Aura del dragón', texto: datos.auraDragon.nombre, detalle: detalleAura(datos.auraDragon) },
      { etiqueta: 'Segunda aura', texto: datos.auraDragon2.nombre, detalle: detalleAura(datos.auraDragon2, datos.nivelDragon.id) },
      { etiqueta: 'Heraldos al guardar', numero: datos.heraldos },
      { etiqueta: 'Mejoras permanentes', texto: permanentes },
    ],
  };

  const itemsMods = [
    ...datos.mods.lista.map((mod) => ({
      titulo: mod.nombre,
      marca: mod.asterisco ? 'con asterisco' : 'en la lista',
      detalle: mod.asterisco
        ? 'Figura con * en META. Los tres mods de ejemplo oficiales, que el juego trae desactivados, se guardan así.'
        : 'Figura en META, sin asterisco.',
    })),
    ...datos.mods.datos.map((mod) => ({
      titulo: mod.id,
      marca: 'datos propios',
      detalle: mod.version
        ? `Trae ${formatear(mod.caracteres)} caracteres de datos. El JSON dice versión ${mod.version}. El resto no lo interpretamos.`
        : `Trae ${formatear(mod.caracteres)} caracteres de datos propios. No los interpretamos.`,
    })),
  ];

  const panelEspeciales = {
    id: 'promesa',
    tipo: 'tarjetas',
    titulo: 'Promesa, Papá Noel y devoradores',
    nota: 'La promesa, Papá Noel, los renos y los devoradores se ponen en cero al reencarnar. Los volúmenes no: son los deslizadores, de 0 a 100. La música solo muestra el suyo en la versión de escritorio, pero el campo viaja igual.',
    items: [
      { etiqueta: 'Promesas a las ancianas', numero: datos.promesas, detalle: 'Veces que se compró la mejora Promesa a las ancianas, en esta ascensión. No es el Pacto de anciana.' },
      { etiqueta: 'Tiempo de promesa', texto: textoTiempo(datos.promesaFotogramas), detalle: `${formatear(datos.promesaFotogramas)} fotogramas, a 30 por segundo.` },
      { etiqueta: 'Papá Noel', texto: datos.santa.nombre, detalle: datos.santa.id == null ? 'El save no trae un índice de etapa.' : `Etapa ${formatear(datos.santa.id)} de 0 a ${NIVELES_SANTA.length - 1}.` },
      { etiqueta: 'Renos', numero: datos.renos, detalle: 'Los que se clickearon en esta ascensión. El save no guarda el nombre de cada uno.' },
      { etiqueta: 'Galletas absorbidas', numero: datos.galletasAbsorbidas, detalle: 'Las que se llevaron los devoradores en esta ascensión.' },
      { etiqueta: 'Devoradores explotados', numero: datos.devoradoresExplotados, detalle: 'En esta ascensión.' },
      { etiqueta: 'Devoradores con galletas', numero: datos.devoradores.cantidad, detalle: 'Los que tenían galletas al guardar, brillantes incluidos.' },
      { etiqueta: 'Galletas en devoradores', numero: datos.devoradores.galletas, detalle: 'Las de los que no son brillantes.' },
      { etiqueta: 'Devoradores brillantes', numero: datos.devoradores.brillantes, detalle: 'Cuántos de los que tenían galletas son brillantes.' },
      { etiqueta: 'Galletas en brillantes', numero: datos.devoradores.galletasBrillantes },
      { etiqueta: 'Volumen', texto: `${formatear(datos.volumen)} %`, detalle: detalleVolumen(datos.volumen, 75, false) },
      { etiqueta: 'Volumen de la música', texto: `${formatear(datos.volumenMusica)} %`, detalle: detalleVolumen(datos.volumenMusica, 50, true) },
    ],
  };

  const panelExtras = {
    id: 'extras',
    tipo: 'tarjetas',
    titulo: 'Investigación, sonido y regalos',
    nota: 'La investigación y las fortunas vuelven a cero al reencarnar. El sonido, el terrón y las galletas regaladas y recibidas no: esos solo se reinician en el hard reset.',
    items: [
      { etiqueta: 'Investigación', texto: datos.investigacion.nombre, detalle: detalleInvestigacion(datos.investigacion) },
      { etiqueta: 'Tiempo de investigación', texto: textoInvestigacion(datos.investigacion.fotogramas), detalle: detalleTiempoInvestigacion(datos.investigacion.fotogramas) },
      { etiqueta: 'Sonido de la galleta dorada', texto: datos.sonidoGalleta.nombre, detalle: detalleSonido(datos.sonidoGalleta) },
      { etiqueta: 'El terrón empezó', fecha: datos.arranqueTerron, detalle: 'En milisegundos. Si el campo venía vacío, el juego pone la hora al cargar. Un 0 guardado se queda en 0 y acá queda como desconocido.' },
      { etiqueta: 'Espera para rellenar', texto: textoRelleno(datos.rellenoTerron), detalle: detalleRelleno(datos.rellenoTerron) },
      { etiqueta: 'Fortuna de galleta dorada', texto: datos.fortunaDorada.texto, detalle: 'El cartel dice «¡Hoy es tu día de suerte!». Sí quiere decir que ya se clickeó en esta ascensión.' },
      { etiqueta: 'Fortuna de g/s', texto: datos.fortunaCps.texto, detalle: 'El cartel dice «Tus números de la suerte son:». Clickearla da una hora de g/s. El aviso dice que el tope es el doble de la banca; el código da el mínimo entre esa hora y las galletas que ya tenés.' },
      { etiqueta: 'Galletas regaladas', numero: datos.galletasRegaladas, detalle: 'La suma de lo enviado. Cada regalo gasta entre 1 y 1.000 galletas. Solo el hard reset la pone en cero.' },
      { etiqueta: 'Galletas recibidas', numero: datos.galletasRecibidas, detalle: 'La suma de lo canjeado. Solo el hard reset la pone en cero.' },
    ],
  };

  const panelBoveda = {
    id: 'boveda',
    tipo: 'lista',
    titulo: 'Bóveda',
    nota: 'Mejoras escondidas. El save guarda los ids separados por coma. El nombre sale del mismo catálogo que el resto de las mejoras.',
    vacio: textoVacioBoveda(datos.boveda),
    items: (datos.boveda.entradas || []).map((entrada) => ({
      titulo: entrada.nombre,
      marca: `#${entrada.id}`,
    })),
  };

  const panelMods = {
    id: 'mods',
    tipo: 'lista',
    titulo: 'Mods detectados',
    nota: 'META es la lista que agrega la versión de Steam. El asterisco no está explicado en el main.js público de la web: lo leemos como la marca de los mods de ejemplo que vienen apagados.',
    vacio: 'Esta partida no trae mods.',
    items: itemsMods,
  };

  return [resumen, panelEdificios, ...panelesMinijuegos(datos.minijuegos, formatear), panelProgreso, panelPrestigio, panelEspeciales, panelExtras, panelBoveda, panelMods];
}

function detalleDragon(dragon) {
  const indice = dragon.id == null ? 'Sin índice.' : `Índice ${dragon.id}.`;
  if (!dragon.accion) return indice;
  return `${dragon.accion} ${indice}`;
}

function detalleAura(aura, nivelDragon) {
  const id = aura.id == null ? 'Sin id.' : `Id ${aura.id}.`;
  if (nivelDragon == null) return id;
  if (nivelDragon >= ETAPA_AURA_SECUNDARIA) return `${id} La segunda ranura se abre en la etapa ${ETAPA_AURA_SECUNDARIA}.`;
  return `${id} El fuente muestra la segunda ranura desde la etapa ${ETAPA_AURA_SECUNDARIA}. El save igual guarda el número.`;
}

// LoadSave hace `spl[39] ? parseInt(spl[39]) : 75`. El string "0" es truthy,
// así que un cero guardado se queda. Solo el campo vacío cae en el defecto.
// Acá los dos se ven como 0, y el detalle lo dice cuando el número es ese.
function detalleVolumen(valor, defecto, musica) {
  const base = musica
    ? 'En la loc, Volumen (música). El deslizador está en la versión de escritorio.'
    : 'El deslizador va de 0 a 100.';
  if (valor !== 0) return base;
  return `${base} Si el campo venía vacío, el juego pone ${defecto} al cargar. Un 0 guardado se queda en 0.`;
}

function detalleInvestigacion(investigacion) {
  if (investigacion.id == null) return 'El campo no es un id de mejora.';
  if (investigacion.id === 0) return 'No hay una en curso. El 0 no es la primera mejora de la lista: el juego lo trata como ninguna.';
  if (!Number.isInteger(investigacion.id) || investigacion.id < 0 || investigacion.id >= mejoras.length) {
    return `El id ${investigacion.id} no está en el catálogo de mejoras. No lo paso a 0.`;
  }
  return `Id ${investigacion.id} del catálogo de mejoras. Vuelve a cero al reencarnar.`;
}

function detalleTiempoInvestigacion(fotogramas) {
  if (fotogramas === -1) return 'El -1 es el centinela de «ya terminó». No es una duración. Al terminar, el juego pone el id en 0.';
  return `${fotogramas} fotogramas, a 30 por segundo. El Bingo/Centro de investigación arranca en 30 minutos; el save guarda lo que quedaba.`;
}

function detalleSonido(sonido) {
  const id = sonido.id == null ? 'Sin id.' : `Id ${sonido.id} de 0 a ${SONIDOS_GALLETA.length - 1}.`;
  return `${id} No vuelve a cero al reencarnar. Solo el hard reset lo pasa a Sin sonido.`;
}

function fraseRelleno(fotogramas) {
  if (fotogramas === 0) return 'Ya se puede gastar un terrón para rellenar un minijuego.';
  if (fotogramas < 0) return 'La espera para rellenarlo es negativa.';
  return `Faltan ${formatearFotogramas(fotogramas)} para volver a rellenarlo.`;
}

function detalleRelleno(fotogramas) {
  const base = 'Fotogramas que faltan. Al gastar un terrón, el tope es 15 minutos. No es una fecha.';
  if (fotogramas === 0) return `${base} 0 quiere decir que ya se puede.`;
  return base;
}

function minijuegoDe(datos, indice) {
  const juegos = datos.minijuegos || {};
  if (indice === 2) return juegos.jardin;
  if (indice === 5) return juegos.bolsa;
  if (indice === 6) return juegos.panteon;
  if (indice === 7) return juegos.grimorio;
  return null;
}

function campo(etiqueta, valor, tipo, nota) {
  const item = { etiqueta, valor, tipo };
  if (nota) item.nota = nota;
  return item;
}

function filasLogros(bits) {
  const filas = [];
  const tira = bits || '';
  for (let i = 0; i < tira.length; i += 1) {
    const conseguido = tira[i] === '1';
    filas.push({
      id: i,
      nombre: logros[i] || `Logro desconocido #${i}`,
      estado: conseguido ? 'conseguido' : 'faltante',
    });
  }
  return filas;
}

function filasMejoras(bits) {
  const tira = bits || '';
  const pares = Math.floor(tira.length / 2);
  const filas = [];
  for (let i = 0; i < pares; i += 1) {
    const desbloqueada = tira[i * 2] === '1';
    const comprada = tira[i * 2 + 1] === '1';
    let estado = 'faltante';
    if (comprada) estado = 'comprada';
    else if (desbloqueada) estado = 'desbloqueada';
    filas.push({
      id: i,
      nombre: mejoras[i] || `Mejora desconocida #${i}`,
      estado,
      desbloqueada: desbloqueada ? 'sí' : 'no',
      comprada: comprada ? 'sí' : 'no',
    });
  }
  return filas;
}

const NOTAS_COOKIE = [
  'Los nombres de logros, mejoras y edificios salen de la traducción oficial al español. Si un id no está en esa lista, el nombre dice desconocido y conserva el número.',
  'Un logro está conseguido o faltante, según el bit del save.',
  'En el resumen, Desbloqueadas cuenta el bit de desbloqueada, compres o no. En la tabla, el estado desbloqueada es la que está a la vista y todavía no se compró. Comprada ya se consiguió. Faltante no tiene ese bit.',
  'El catálogo del lector puede tener nombres que este save no guarda, porque se agregaron en una versión posterior. Esos no figuran como faltantes: el bitfield no los trae.',
  'Las opciones del menú (partículas, sonido, pantalla) viajan en el save y este lector no las lista.',
  'El jardín, la bolsa, el panteón y el grimorio se leen del quinto campo del edificio, con la forma que escribe el fuente del juego. Si el texto no coincide, queda sin interpretar.',
  'El fondo queda entre los ids numéricos. El dibujo de cada sprite no está en el save.',
  'La leche, las auras y la etapa del dragón usan el nombre de la loc oficial. Si el id no está en esa lista, queda como desconocido. Varias etapas del dragón comparten título: las separa el índice y la acción.',
  'La apariencia de Tú son índices de genes. El nombre visual de cada opción no está en el save.',
  'La bóveda es la lista de mejoras escondidas. Cada id usa el mismo catálogo que las mejoras. Si no está en la lista, el nombre dice desconocida y conserva el número.',
  'La promesa a las ancianas es Game.pledges, la mejora Promesa a las ancianas. No es el Pacto de anciana.',
  'La investigación es el id de una mejora. El 0 es ninguna, no la primera del catálogo. El tiempo en -1 quiere decir que ya terminó.',
  'El sonido de la galleta dorada es una de las cinco opciones del selector. El terrón guarda cuándo empezó, en milisegundos. La espera para rellenarlo son fotogramas, no una fecha.',
  'Las fortunas son de esta ascensión: 0 es no y 1 es sí. Las galletas regaladas y recibidas suman los regalos. Solo el hard reset las pone en cero.',
  'Lo que venga después del campo de estadísticas 54 queda en Ids y campos sin nombre, con el texto crudo.',
  'El prestigio que se muestra es el guardado. Al importar, el juego lo vuelve a calcular con las galletas entregadas, así que puede diferir del número de acá.',
  'Las horneadas en total son la suma de las de esta ascensión y las entregadas al ascender. El juego las muestra así. No es un campo propio del save.',
];

export function armarExportacion(datos) {
  const temporada = datos.temporada || {};
  const filasDeLogros = filasLogros(datos.logros?.bits);
  const filasDeMejoras = filasMejoras(datos.mejoras?.bits);
  const faltanLogros = filasDeLogros.filter((fila) => fila.estado === 'faltante').length;
  const mejorasFaltantes = filasDeMejoras.filter((fila) => fila.estado === 'faltante').length;
  const notaCatalogoLogros = logros.length > filasDeLogros.length
    ? ` El catálogo tiene ${logros.length} nombres y el save trae ${filasDeLogros.length}. Los que no vienen en el bitfield no se listan como faltantes.`
    : '';
  const notaCatalogoMejoras = mejoras.length > filasDeMejoras.length
    ? ` El catálogo tiene ${mejoras.length} nombres y el save trae ${filasDeMejoras.length}. Los que no vienen en el bitfield no se listan como faltantes.`
    : '';

  const filasMods = [
    ...(datos.mods?.lista || []).map((mod) => ({
      nombre: mod.nombre,
      marca: mod.asterisco ? 'con asterisco' : 'en la lista',
      detalle: mod.asterisco
        ? 'Figura con * en META. Los tres mods de ejemplo oficiales, que el juego trae desactivados, se guardan así.'
        : 'Figura en META, sin asterisco.',
      version: '',
      caracteres: '',
    })),
    ...(datos.mods?.datos || []).map((mod) => ({
      nombre: mod.id,
      marca: 'datos propios',
      detalle: mod.jsonOmitido
        ? 'El bloque era demasiado grande o demasiado anidado. Se contó y no se interpretó.'
        : 'Datos propios del mod. Solo se lee la versión si el JSON trae lastVersion.',
      version: mod.version || '',
      caracteres: mod.caracteres,
    })),
  ];

  const extras = (datos.camposDesconocidos || []).map((campoExtra) => campo(
    `Estadística extra #${campoExtra.indice}`,
    campoExtra.valor,
    'texto',
    'Campo de más, después del 54. El número es el índice en la sección. Esta versión del lector no le pone nombre.',
  ));

  return {
    titulo: datos.nombre || 'partida',
    juego: 'Cookie Clicker',
    version: datos.version,
    notas: NOTAS_COOKIE,
    secciones: [
      {
        id: 'resumen',
        titulo: 'Resumen',
        nota: 'Cifras de la partida al momento de guardar. Salen del código tal como se escribió: no se recalculan contra el juego.',
        campos: [
          campo('Panadería', datos.nombre, 'texto', 'Nombre guardado de la panadería.'),
          campo('Versión', datos.version, 'texto', 'Game.version, la del save.'),
          campo('Semilla', datos.semilla, 'texto', 'Semilla del azar de esta partida.'),
          campo('Arranque de la partida', datos.fechas?.inicioPartida, 'fecha', 'Cuándo empezó la partida, todas las ascensiones juntas.'),
          campo('Arranque de esta ascensión', datos.fechas?.inicioAscension, 'fecha', 'Cuándo empezó la ascensión que está guardada.'),
          campo('Último guardado', datos.fechas?.ultimoGuardado, 'fecha', 'Cuándo se escribió este save.'),
          campo('Galletas en el banco', datos.galletas, 'numero', 'Las que había en el banco al guardar.'),
          campo('Horneadas esta ascensión', datos.galletasHorneadasAscension, 'numero', 'Galletas horneadas desde la última ascensión.'),
          campo('Entregadas al ascender', datos.galletasEntregadas, 'numero', 'Las que se entregaron en ascensiones anteriores.'),
          campo('Horneadas en total', datos.galletasHorneadasTotal, 'numero', 'Esta ascensión más las entregadas. Es la suma que muestra el juego.'),
          campo('Clics en la galleta', datos.clics, 'entero', 'En esta ascensión.'),
          campo('Galletas hechas a mano', datos.galletasHechasAMano, 'numero'),
          campo('Galletas doradas', datos.galletasDoradas, 'entero', 'En total, todas las ascensiones.'),
          campo('Galletas doradas esta ascensión', datos.galletasDoradasAscension, 'entero'),
          campo('Galletas doradas perdidas', datos.galletasDoradasPerdidas, 'entero', 'Clics de doradas que se escaparon. El panel no lo destaca.'),
          campo('Temporada', temporada.nombre, 'texto', temporada.id ? `Id guardado: ${temporada.id}.` : 'No había una temporada forzada.'),
          campo('Tiempo de temporada', temporada.fotogramas, 'entero', 'Fotogramas que quedaban, a 30 por segundo.'),
          campo('Tiempo de temporada, legible', formatearFotogramas(temporada.fotogramas), 'texto', 'Los mismos fotogramas, pasados a tiempo.'),
          campo('Veces que se cambió la temporada', temporada.usos, 'entero', 'Usos del cambiador de temporada.'),
          campo('Leche', datos.leche?.nombre, 'texto', datos.leche?.id == null ? 'El campo no es un id de la lista.' : `Id ${datos.leche?.id} de Game.AllMilks.`),
          campo('Terrones de azúcar', datos.terrones, 'entero', 'Los que había en el banco. -1 si todavía no se desbloquean.'),
          campo('Terrones cosechados', datos.terronesTotales, 'entero'),
          campo('Terrón en curso', datos.tipoTerron?.nombre, 'texto', `Id ${datos.tipoTerron?.id ?? ''}.`),
          campo('Edificios en total', datos.edificiosTotal, 'entero', 'La suma de las cantidades de cada edificio.'),
          campo('Mayor g/s crudo de esta ascensión', datos.cpsMaximo, 'numero', 'El pico de galletas por segundo que guardó el juego, sin reformatear.'),
          campo('Ira de las ancianas', datos.iraAnciana, 'entero', 'De 0 a 3.'),
          campo('Galletas celestiales', datos.galletasCelestiales, 'numero', 'Campo viejo del save (heavenlyCookies). El panel no lo muestra.'),
          campo('Efectos activos al guardar', datos.efectos?.length || 0, 'entero', 'El detalle está en la sección Efectos.'),
        ],
      },
      {
        id: 'edificios',
        titulo: 'Edificios',
        nota: 'Uno por fila, en el orden del juego. Cantidad es cuántos hay ahora. Comprados incluye los que se vendieron. Máximo es el pico de esta ascensión. Nivel es el de las mejoras de edificio. Galletas producidas es lo que ese edificio horneó, según el save. El minijuego de la granja, la banca, el templo y la torre mágica está en su propia sección.',
        tabla: {
          columnas: [
            { id: 'indice', etiqueta: 'Id', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'ingles', etiqueta: 'Nombre en inglés', tipo: 'texto' },
            { id: 'cantidad', etiqueta: 'Cantidad', tipo: 'entero' },
            { id: 'comprados', etiqueta: 'Comprados', tipo: 'entero' },
            { id: 'nivel', etiqueta: 'Nivel', tipo: 'entero' },
            { id: 'maximo', etiqueta: 'Máximo', tipo: 'entero' },
            { id: 'silenciado', etiqueta: 'Silenciado', tipo: 'texto' },
            { id: 'galletas', etiqueta: 'Galletas producidas', tipo: 'numero' },
          ],
          filas: (datos.edificios || []).map((edificio) => ({
            indice: edificio.indice,
            nombre: edificio.nombre,
            ingles: edificio.nombreIngles || '',
            cantidad: edificio.cantidad,
            comprados: edificio.comprados,
            nivel: edificio.nivel,
            maximo: edificio.maximo,
            silenciado: edificio.silenciado ? 'sí' : 'no',
            galletas: edificio.galletasProducidas,
          })),
        },
      },
      ...seccionesMinijuegos(datos.minijuegos),
      {
        id: 'logros',
        titulo: 'Logros',
        nota: `Cada id del bitfield, conseguido o faltante, con nombre.${notaCatalogoLogros}`,
        campos: [
          campo('Conseguidos', datos.logros?.obtenidos, 'entero'),
          campo('Faltantes', faltanLogros, 'entero'),
          campo('Total en el save', datos.logros?.total, 'entero', 'Largo del bitfield de logros.'),
          campo('Nombres en el catálogo del lector', logros.length, 'entero'),
        ],
        tabla: {
          columnas: [
            { id: 'id', etiqueta: 'Id', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'estado', etiqueta: 'Estado', tipo: 'texto' },
          ],
          filas: filasDeLogros,
        },
      },
      {
        id: 'mejoras',
        titulo: 'Mejoras',
        nota: `Cada id del bitfield. En la tabla, comprada es la conseguida y desbloqueada es la que está a la vista y sin comprar. Faltante no tiene el bit de desbloqueada. El resumen cuenta ese bit, compres o no.${notaCatalogoMejoras}`,
        campos: [
          campo('Compradas', datos.mejoras?.compradas, 'entero', 'Las conseguidas.'),
          campo('Desbloqueadas', datos.mejoras?.desbloqueadas, 'entero', 'Incluye las compradas y las que todavía no se compraron.'),
          campo('Faltantes', mejorasFaltantes, 'entero', 'Ni desbloqueadas ni compradas.'),
          campo('Total en el save', datos.mejoras?.total, 'entero', 'Cantidad de pares del bitfield.'),
          campo('Nombres en el catálogo del lector', mejoras.length, 'entero'),
        ],
        tabla: {
          columnas: [
            { id: 'id', etiqueta: 'Id', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'estado', etiqueta: 'Estado', tipo: 'texto' },
            { id: 'desbloqueada', etiqueta: 'Desbloqueada', tipo: 'texto' },
            { id: 'comprada', etiqueta: 'Comprada', tipo: 'texto' },
          ],
          filas: filasDeMejoras,
        },
      },
      {
        id: 'prestigio',
        titulo: 'Prestigio y ascensión',
        nota: 'Prestigio y pepitas son los valores guardados. Al importar, el juego vuelve a calcular el prestigio a partir de las galletas entregadas.',
        campos: [
          campo('Prestigio', datos.prestigio, 'numero'),
          campo('Pepitas celestiales', datos.chipsCelestiales, 'numero', 'Las que hay sin gastar. En inglés, heavenly chips.'),
          campo('Pepitas gastadas', datos.chipsCelestialesGastados, 'numero'),
          campo('Galletas celestiales', datos.galletasCelestiales, 'numero', 'Campo viejo. Queda por si el save lo trae.'),
          campo('Ascensiones', datos.ascensiones, 'entero'),
          campo('Modo de la ascensión', datos.modoAscension?.nombre, 'texto', `Id ${datos.modoAscension?.id ?? ''}.`),
          campo('Dragón', datos.nivelDragon?.nombre, 'texto', detalleDragon(datos.nivelDragon || {})),
          campo('Aura del dragón', datos.auraDragon?.nombre, 'texto', detalleAura(datos.auraDragon || {})),
          campo('Segunda aura del dragón', datos.auraDragon2?.nombre, 'texto', detalleAura(datos.auraDragon2 || {}, datos.nivelDragon?.id)),
          campo('Heraldos al guardar', datos.heraldos, 'entero', 'Al cargar, el juego pone los heraldos de ahora, no estos.'),
        ],
        tabla: {
          columnas: [
            { id: 'ranura', etiqueta: 'Ranura', tipo: 'entero' },
            { id: 'id', etiqueta: 'Id de mejora', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
          ],
          filas: (datos.mejorasPermanentes || []).map((ranura) => ({
            ranura: ranura.ranura,
            id: ranura.id,
            nombre: ranura.nombre,
          })),
        },
      },
      {
        id: 'promesa',
        titulo: 'Promesa, Papá Noel y devoradores',
        nota: 'La promesa, Papá Noel, los renos y los devoradores se ponen en cero al reencarnar. Los volúmenes son los deslizadores, de 0 a 100, y ni reencarnar ni el hard reset los tocan. Si el campo viene vacío, acá figura 0: al cargar, el juego pone 75 en el volumen y 50 en la música. Un 0 guardado se queda en 0.',
        campos: [
          campo('Promesas a las ancianas', datos.promesas, 'entero', 'Game.pledges. Veces que se compró Promesa a las ancianas en esta ascensión.'),
          campo('Tiempo de promesa', datos.promesaFotogramas, 'entero', 'Fotogramas que quedaban, a 30 por segundo.'),
          campo('Tiempo de promesa, legible', textoTiempo(datos.promesaFotogramas), 'texto', 'Los mismos fotogramas, pasados a tiempo.'),
          campo('Papá Noel', datos.santa?.nombre, 'texto', datos.santa?.id == null ? 'Sin índice.' : `Etapa ${datos.santa.id} de 0 a ${NIVELES_SANTA.length - 1}.`),
          campo('Renos', datos.renos, 'entero', 'Clickeados en esta ascensión. El save no guarda el nombre de cada uno.'),
          campo('Galletas absorbidas', datos.galletasAbsorbidas, 'numero', 'Las que se llevaron los devoradores en esta ascensión.'),
          campo('Devoradores explotados', datos.devoradoresExplotados, 'entero', 'En esta ascensión.'),
          campo('Devoradores con galletas', datos.devoradores?.cantidad, 'entero', 'SaveWrinklers().number. Cuenta también a los brillantes.'),
          campo('Galletas en devoradores', datos.devoradores?.galletas, 'numero', 'SaveWrinklers().amount. Solo los que no son brillantes.'),
          campo('Devoradores brillantes', datos.devoradores?.brillantes, 'entero', 'SaveWrinklers().shinies.'),
          campo('Galletas en brillantes', datos.devoradores?.galletasBrillantes, 'numero', 'SaveWrinklers().amountShinies.'),
          campo('Volumen', datos.volumen, 'entero', 'Porcentaje del deslizador, de 0 a 100. Vacío se muestra como 0 y el juego pone 75 al cargar. Un 0 guardado se queda en 0.'),
          campo('Volumen de la música', datos.volumenMusica, 'entero', 'Porcentaje. El deslizador está en la versión de escritorio. Vacío se muestra como 0 y el juego pone 50 al cargar. Un 0 guardado se queda en 0.'),
        ],
      },
      {
        id: 'extras',
        titulo: 'Investigación, sonido y regalos',
        nota: 'La investigación y las fortunas vuelven a cero al reencarnar. El sonido, el terrón y las galletas regaladas y recibidas no: esos solo se reinician en el hard reset. La espera del terrón son fotogramas. El rótulo viejo de WriteSave la llama fecha, y el código de ahora la descuenta un tick por vez.',
        campos: [
          campo('Investigación', datos.investigacion?.nombre, 'texto', datos.investigacion?.id == null ? 'El campo no es un id.' : `Id ${datos.investigacion?.id}. El 0 es ninguna, no la primera mejora.`),
          campo('Tiempo de investigación', datos.investigacion?.fotogramas, 'entero', 'Fotogramas. -1 quiere decir que ya terminó.'),
          campo('Tiempo de investigación, legible', textoInvestigacion(datos.investigacion?.fotogramas), 'texto', 'Los mismos fotogramas, o el centinela.'),
          campo('Sonido de la galleta dorada', datos.sonidoGalleta?.nombre, 'texto', datos.sonidoGalleta?.id == null ? 'Sin id.' : `Id ${datos.sonidoGalleta.id} de 0 a ${SONIDOS_GALLETA.length - 1}.`),
          campo('El terrón empezó', datos.arranqueTerron, 'fecha', 'Game.lumpT, en milisegundos. Vacío se muestra como desconocido: al cargar, el juego pone la hora. Un 0 guardado se queda en 0.'),
          campo('Espera para rellenar', datos.rellenoTerron, 'entero', 'Fotogramas que faltan. 0 quiere decir que ya se puede. En una versión anterior a la 2.022 el juego pone 1.800 y descarta lo guardado.'),
          campo('Espera para rellenar, legible', textoRelleno(datos.rellenoTerron), 'texto', 'Los mismos fotogramas, pasados a tiempo.'),
          campo('Fortuna de galleta dorada', datos.fortunaDorada?.texto, 'texto', '0 es no y 1 es sí. El cartel es «¡Hoy es tu día de suerte!».'),
          campo('Fortuna de g/s', datos.fortunaCps?.texto, 'texto', '0 es no y 1 es sí. El cartel es «Tus números de la suerte son:». Da una hora de g/s: el aviso dice el doble de la banca y el código topa en las galletas que ya tenés.'),
          campo('Galletas regaladas', datos.galletasRegaladas, 'entero', 'Suma de lo enviado. Cada regalo gasta entre 1 y 1.000. Solo el hard reset la pone en cero.'),
          campo('Galletas recibidas', datos.galletasRecibidas, 'entero', 'Suma de lo canjeado. Solo el hard reset la pone en cero.'),
        ],
      },
      {
        id: 'boveda',
        titulo: 'Bóveda',
        nota: datos.boveda?.omitida
          ? 'El texto era demasiado largo o traía demasiadas entradas. No se desplegó.'
          : 'Ids de mejoras escondidas, en el orden del save. Un id que no está en el catálogo queda como desconocido.',
        campos: [
          campo('Escondidas', datos.boveda?.entradas?.length || 0, 'entero', datos.boveda?.omitida ? 'No se desplegó.' : 'Las que tenían un id numérico.'),
          campo('Entradas ignoradas', datos.boveda?.invalidas || 0, 'entero', 'Texto que no era un id. No se muestra.'),
        ],
        tabla: {
          columnas: [
            { id: 'id', etiqueta: 'Id', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
          ],
          filas: (datos.boveda?.entradas || []).map((entrada) => ({
            id: entrada.id,
            nombre: entrada.nombre,
          })),
        },
      },
      {
        id: 'efectos',
        titulo: 'Efectos al guardar',
        nota: 'Buffs que estaban activos cuando se guardó. El tiempo está en fotogramas, a 30 por segundo. Si el nombre quedó en inglés, es el del fuente: no hay una entrada suelta en la traducción.',
        campos: [
          campo('Cantidad', datos.efectos?.length || 0, 'entero'),
        ],
        tabla: {
          columnas: [
            { id: 'id', etiqueta: 'Id', tipo: 'entero' },
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'tiempo', etiqueta: 'Tiempo restante', tipo: 'texto' },
            { id: 'fotogramas', etiqueta: 'Fotogramas restantes', tipo: 'entero' },
            { id: 'fotogramasMaximos', etiqueta: 'Fotogramas máximos', tipo: 'entero' },
            { id: 'argumento', etiqueta: 'Argumento', tipo: 'numero' },
          ],
          filas: (datos.efectos || []).map((efecto) => ({
            id: efecto.id,
            nombre: efecto.nombre,
            tiempo: formatearFotogramas(efecto.fotogramas),
            fotogramas: efecto.fotogramas,
            fotogramasMaximos: efecto.fotogramasMaximos,
            argumento: efecto.argumento,
          })),
        },
      },
      {
        id: 'mods',
        titulo: 'Mods',
        nota: 'META es la lista que agrega la versión de Steam. El asterisco no está explicado en el main.js público de la web: lo leemos como la marca de los mods de ejemplo que vienen apagados. De los datos propios solo se toma la versión, si el JSON trae lastVersion.',
        campos: [
          campo('En la lista', datos.mods?.lista?.length || 0, 'entero'),
          campo('Con datos propios', datos.mods?.datos?.length || 0, 'entero'),
        ],
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'marca', etiqueta: 'Marca', tipo: 'texto' },
            { id: 'version', etiqueta: 'Versión', tipo: 'texto' },
            { id: 'caracteres', etiqueta: 'Caracteres de datos', tipo: 'entero' },
            { id: 'detalle', etiqueta: 'Detalle', tipo: 'texto' },
          ],
          filas: filasMods,
        },
      },
      {
        id: 'sin-nombre',
        titulo: 'Ids y campos sin nombre',
        nota: 'Estos valores están en el save. El lector no les asigna un nombre visual: un nombre inventado cerraría peor que el id.',
        campos: [
          campo('Fondo', datos.fondoId, 'entero', 'Id de sprite. El dibujo no está mapeado.'),
          ...extras,
        ],
        tabla: {
          columnas: [
            { id: 'gen', etiqueta: 'Gen de Tú', tipo: 'texto' },
            { id: 'indice', etiqueta: 'Índice', tipo: 'entero' },
          ],
          filas: (datos.apariencia || []).map((gen) => ({
            gen: gen.id,
            indice: gen.indice,
          })),
        },
      },
    ],
  };
}
