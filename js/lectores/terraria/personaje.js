// Personaje .plr ya descifrado. El orden es el de terra-plr 0.3.0 (read.rs).
// Esta versión abre de la 1.4 en adelante (release 225). Antes, avisa y no parsea.
// Los ítems quedan como número: no hay catálogo con licencia.

import { Cursor } from './cursor.js';
import {
  MENSAJE_CHINO_PLR,
  MENSAJE_NO_PERSONAJE,
  mensajeCorte,
  mensajeViejo,
} from './mensajes.js';
import { RELEASE_AVISO, RELEASE_MINIMO, esReleasePlausible, versionVisible } from './versiones.js';

const MAX_INVESTIGACION = 10_000;
const MAX_REEMBOLSOS = 1_000;
const MAX_DIALOGOS = 1_000;
const MAX_PODERES = 64;

const LUGARES_ARMADURA = ['Casco', 'Pechera', 'Pantalones'];
const LUGARES_SUELTOS = ['Mascota', 'Luz', 'Vagoneta', 'Montura', 'Gancho'];

function pieza(c) {
  const id = c.i32();
  const prefijo = c.u8();
  return { id, prefijo, vacio: id === 0 };
}

function ranura(c, conFavorito) {
  const id = c.i32();
  const cantidad = c.i32();
  const prefijo = c.u8();
  const favorito = conFavorito ? c.bool() : false;
  return {
    id,
    cantidad,
    prefijo,
    favorito,
    vacio: id === 0 || cantidad <= 0,
  };
}

function repetirPiezas(c, lugares) {
  return lugares.map((lugar) => ({ lugar, ...pieza(c) }));
}

function repetirRanuras(c, n, lugar, conFavorito) {
  const salida = [];
  for (let i = 0; i < n; i += 1) {
    salida.push({ lugar: `${lugar} ${i + 1}`, ...ranura(c, conFavorito) });
  }
  return salida;
}

function color(c) {
  const r = c.u8();
  const g = c.u8();
  const b = c.u8();
  const hex = (n) => n.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function leerLoadout(c) {
  const piezas = [
    ...LUGARES_ARMADURA.map((lugar) => ({ lugar, ...ranura(c, false) })),
    ...repetirRanuras(c, 7, 'Accesorio', false),
    ...['Vanidad del casco', 'Vanidad de la pechera', 'Vanidad de los pantalones'].map((lugar) => ({ lugar, ...ranura(c, false) })),
    ...repetirRanuras(c, 7, 'Vanidad del accesorio', false),
    ...['Tinte del casco', 'Tinte de la pechera', 'Tinte de los pantalones'].map((lugar) => ({ lugar, ...ranura(c, false) })),
    ...repetirRanuras(c, 7, 'Tinte del accesorio', false),
  ];
  // Tres bools que terra-plr tira, y siete de accesorio oculto. No van a un panel:
  // el sentido está invertido en ese lector y no lo contrastamos con un save.
  for (let i = 0; i < 10; i += 1) c.bool();
  return piezas;
}

function listaAcotada(c, cantidad, maximo) {
  if (cantidad < 0 || cantidad > maximo) {
    c.fallar('desmedido');
    return null;
  }
  return cantidad;
}

export function leerPersonaje(bytes) {
  const avisos = [];
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) {
    return { ok: false, error: MENSAJE_NO_PERSONAJE, advertencias: [] };
  }
  const c = new Cursor(bytes);
  const release = c.i32();
  if (!esReleasePlausible(release)) {
    return { ok: false, error: MENSAJE_NO_PERSONAJE, advertencias: [] };
  }
  if (release < RELEASE_MINIMO) {
    return { ok: false, error: mensajeViejo(release), advertencias: [] };
  }

  let magic = '';
  let revision = 0;
  let favorito = 0n;
  if (release >= 135) {
    magic = c.ascii(7);
    const tipo = c.u8();
    revision = c.u32();
    favorito = c.u64();
    if (c.corte) return { ok: false, error: MENSAJE_NO_PERSONAJE, advertencias: [] };
    if (magic === 'xindong') return { ok: false, error: MENSAJE_CHINO_PLR, advertencias: [] };
    if (magic !== 'relogic' || tipo !== 3) {
      return { ok: false, error: MENSAJE_NO_PERSONAJE, advertencias: [] };
    }
  }

  const nombre = c.texto();
  const dificultad = c.u8();
  const jugado = release >= 138 ? c.i64() : null;
  const pelo = c.i32();
  const tintePelo = release >= 83 ? c.u8() : null;
  const equipoPvp = release >= 283 ? c.u8() : null;
  if (release >= 83) {
    if (release >= 124) c.u16();
    else c.u8();
  }
  if (release >= 119) c.u8();
  const estilo = c.u8();
  const vida = c.i32();
  const vidaMax = c.i32();
  const mana = c.i32();
  const manaMax = c.i32();
  const corazon = release >= 125 ? c.bool() : null;
  const antorchas = release >= 229 ? c.bool() : null;
  if (release >= 229) c.bool();
  const pan = release >= 256 ? c.bool() : null;
  const mejoras = release >= 260
    ? {
      cristalAegis: c.bool(),
      frutaAegis: c.bool(),
      cristalArcano: c.bool(),
      perlaGalaxia: c.bool(),
      gummyWorm: c.bool(),
      ambrosia: c.bool(),
    }
    : null;
  const ejercito = release >= 182 ? c.bool() : null;
  const recaudador = release >= 128 ? c.i32() : null;
  const muertes = release >= 254 ? c.i32() : null;
  const muertesJugador = release >= 254 ? c.i32() : null;
  const colores = {
    pelo: color(c),
    piel: color(c),
    ojos: color(c),
    remera: color(c),
    debajo: color(c),
    pantalones: color(c),
    zapatos: color(c),
  };

  const equipo = c.corte ? null : [
    ...repetirPiezas(c, LUGARES_ARMADURA),
    ...Array.from({ length: release >= 124 ? 7 : 5 }, (_, i) => ({ lugar: `Accesorio ${i + 1}`, ...pieza(c) })),
    ...(release >= 6 ? repetirPiezas(c, ['Vanidad del casco', 'Vanidad de la pechera', 'Vanidad de los pantalones']) : []),
    ...Array.from({ length: release >= 124 ? 7 : 5 }, (_, i) => ({ lugar: `Vanidad del accesorio ${i + 1}`, ...pieza(c) })),
    ...(release >= 47 ? repetirPiezas(c, ['Tinte del casco', 'Tinte de la pechera', 'Tinte de los pantalones']) : []),
    ...Array.from({ length: release >= 124 ? 7 : 5 }, (_, i) => ({ lugar: `Tinte del accesorio ${i + 1}`, ...pieza(c) })),
  ];

  const filasMochila = release >= 58 ? 5 : 4;
  const mochila = c.corte ? null : repetirRanuras(c, filasMochila * 10, 'Mochila', release >= 114);
  const monedas = c.corte ? null : repetirRanuras(c, 4, 'Monedas', release >= 114);
  const municion = release >= 15 && !c.corte ? repetirRanuras(c, 4, 'Munición', release >= 114) : null;

  let sueltos = null;
  if (!c.corte) {
    sueltos = [];
    if (release >= 136) {
      sueltos.push({ lugar: 'Mascota', ...pieza(c) }, { lugar: 'Tinte de la mascota', ...pieza(c) });
    }
    if (release >= 117) {
      for (const lugar of LUGARES_SUELTOS.slice(1)) {
        sueltos.push({ lugar, ...pieza(c) }, { lugar: `Tinte de ${lugar.toLowerCase()}`, ...pieza(c) });
      }
    }
  }

  const chanchito = c.corte ? null : repetirRanuras(c, (release >= 58 ? 10 : 5) * 4, 'Chanchito', false);
  const caja = release >= 20 && !c.corte ? repetirRanuras(c, (release >= 58 ? 10 : 5) * 4, 'Caja fuerte', false) : null;
  const forja = release >= 182 && !c.corte ? repetirRanuras(c, (release >= 58 ? 10 : 5) * 4, 'Forja', false) : null;
  let vacio = null;
  let bovedaInfo = null;
  if (release >= 198 && !c.corte) {
    vacio = repetirRanuras(c, 40, 'Vacío', release >= 255);
    if (release >= 199) bovedaInfo = c.u8();
  }

  let buffs = null;
  if (!c.corte && release >= 11) {
    const n = release >= 252 ? 44 : release >= 74 ? 22 : 10;
    buffs = [];
    for (let i = 0; i < n; i += 1) {
      buffs.push({ id: c.i32(), ticks: c.i32() });
    }
  }

  let spawns = null;
  let spawnsCortados = false;
  if (!c.corte) {
    spawns = [];
    for (let i = 0; i < 200; i += 1) {
      const x = c.i32();
      if (c.corte) {
        spawns = null;
        break;
      }
      if (x === -1) break;
      const y = c.i32();
      const mundoId = c.i32();
      const mundo = c.texto();
      if (c.corte) {
        spawns = null;
        break;
      }
      spawns.push({ x, y, mundoId, mundo });
      if (i === 199) {
        c.fallar('spawns');
        spawnsCortados = true;
      }
    }
  }

  const barraBloqueada = release >= 16 && !c.corte ? c.bool() : null;
  let pescador = null;
  if (release >= 115 && !c.corte) {
    for (let i = 0; i < 13; i += 1) c.bool();
    pescador = c.i32();
  }
  let atajos = null;
  if (release >= 164 && !c.corte) {
    atajos = [c.i32(), c.i32(), c.i32(), c.i32()];
    const toggles = (release >= 230 ? 12 : release >= 197 ? 11 : release >= 167 ? 10 : 8);
    for (let i = 0; i < toggles; i += 1) c.i32();
  }
  const tabernero = release >= 181 && !c.corte ? c.i32() : null;
  let muerto = null;
  let respawnTicks = null;
  if (release >= 200 && !c.corte) {
    muerto = c.bool();
    if (muerto) respawnTicks = c.i32();
  }
  const guardado = release >= 202 && !c.corte ? c.i64() : null;
  const golf = release >= 206 && !c.corte ? c.i32() : null;
  if (release >= 282 && !c.corte) c.bool();

  let investigacion = null;
  if (release >= 218 && !c.corte) {
    const n = c.i32();
    if (listaAcotada(c, n, MAX_INVESTIGACION) == null) {
      investigacion = null;
    } else {
      investigacion = [];
      for (let i = 0; i < n; i += 1) {
        const item = c.texto();
        const cantidad = c.i32();
        if (c.corte) {
          investigacion = null;
          break;
        }
        investigacion.push({ nombre: item, cantidad });
      }
    }
  }

  let temporales = null;
  if (release >= 214 && !c.corte) {
    const flags = c.u8();
    const lugares = ['mouse', 'investigación', 'guía', 'duende de reforge'];
    temporales = [];
    for (let bit = 0; bit < 4; bit += 1) {
      if (flags & (1 << bit)) temporales.push({ lugar: lugares[bit], ...ranura(c, false) });
    }
  }

  let poderes = null;
  let poderRaro = null;
  if (release >= 220 && !c.corte) {
    poderes = [];
    let vueltas = 0;
    while (c.bool()) {
      if (c.corte) break;
      vueltas += 1;
      if (vueltas > MAX_PODERES) {
        c.fallar('desmedido');
        poderes = null;
        break;
      }
      const clave = c.i16();
      if (clave === 5) poderes.push({ clave, tipo: 'dios', valor: c.bool() });
      else if (clave === 11) poderes.push({ clave, tipo: 'lejos', valor: c.bool() });
      else if (clave === 14) poderes.push({ clave, tipo: 'aparicion', valor: c.f32() });
      else {
        poderRaro = clave;
        c.fallar('poder');
        break;
      }
    }
  }

  const vagoneta = release >= 253 && !c.corte ? c.u8() : null;
  let loadouts = null;
  if (release >= 262 && !c.corte) {
    const indice = c.i32();
    loadouts = {
      indice,
      conjuntos: [leerLoadout(c), leerLoadout(c), leerLoadout(c)],
    };
    if (c.corte) loadouts = null;
  }
  const voz = release >= 280 && !c.corte ? c.u8() : null;
  const tono = release >= 281 && !c.corte ? c.f32() : null;

  let reembolsos = null;
  if (release >= 300 && !c.corte) {
    const n = c.i32();
    if (listaAcotada(c, n, MAX_REEMBOLSOS) == null) reembolsos = null;
    else {
      reembolsos = [];
      for (let i = 0; i < n; i += 1) reembolsos.push(ranura(c, false));
      if (c.corte) reembolsos = null;
    }
  }
  let dialogos = null;
  if (release >= 310 && !c.corte) {
    const n = c.i32();
    if (listaAcotada(c, n, MAX_DIALOGOS) == null) dialogos = null;
    else {
      dialogos = [];
      for (let i = 0; i < n; i += 1) dialogos.push(c.texto());
      if (c.corte) dialogos = null;
    }
  }

  if (c.corte && nombre === '' && c.i < 30) {
    return { ok: false, error: MENSAJE_NO_PERSONAJE, advertencias: [] };
  }
  if (c.corte) avisos.push(mensajeCorte(c.corte, poderRaro));
  else if (c.i < bytes.length) {
    const resto = bytes.length - c.i;
    avisos.push(release > RELEASE_AVISO
      ? `Quedaron ${resto} bytes después de lo conocido. No los interpreto.`
      : `Quedaron ${resto} bytes. Puede ser un campo que esta versión no separa.`);
  }
  if (release > RELEASE_AVISO) {
    avisos.push(`El release ${release} es más nuevo que el 318. Lo leemos con las reglas conocidas: si el juego metió un campo en el medio, algo puede quedar corrido.`);
  }
  if (dificultad > 3) avisos.push(`La dificultad ${dificultad} no está en 0 a 3.`);

  return {
    ok: true,
    advertencias: avisos,
    datos: {
      clase: 'personaje',
      release,
      version: versionVisible(release),
      nombre,
      dificultad,
      jugado,
      pelo,
      tintePelo,
      equipoPvp,
      estilo,
      vida,
      vidaMax,
      mana,
      manaMax,
      corazon,
      antorchas,
      pan,
      mejoras,
      ejercito,
      recaudador,
      muertes,
      muertesJugador,
      colores,
      equipo: c.corte && !equipo ? null : equipo,
      mochila,
      monedas,
      municion,
      sueltos,
      chanchito,
      caja,
      forja,
      vacio,
      bovedaInfo,
      buffs,
      spawns,
      spawnsCortados,
      barraBloqueada,
      pescador,
      atajos,
      tabernero,
      muerto,
      respawnTicks,
      guardado,
      golf,
      investigacion,
      temporales,
      poderes,
      vagoneta,
      loadouts,
      voz,
      tono,
      reembolsos,
      dialogos,
      revision,
      favorito,
      sobrante: c.corte ? null : bytes.length - c.i,
    },
  };
}
