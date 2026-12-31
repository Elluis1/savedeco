// Paneles del personaje y del mundo. El texto del save pasa por el núcleo, que lo escapa.
// Los ítems son ids: no hay un catálogo con licencia para los nombres.

import { filasBestiario } from './secciones.js';

const DIFICULTAD = ['clásico', 'mediumcore', 'hardcore', 'viaje'];
const MODO = ['normal', 'experto', 'maestro', 'viaje'];
const EQUIPO_PVP = { 1: 'rojo', 2: 'azul', 3: 'verde', 4: 'amarillo', 5: 'rosa' };
const EPOCH_NET = 621355968000000000n;
const MAX_PANTALLA = 400;
const MAX_EXPORT = 2_000;

const JEFES = [
  ['ojo', 'Ojo'],
  ['devorador', 'Devorador o Cerebro'],
  ['esqueleto', 'Esqueletrón'],
  ['abeja', 'Abeja reina'],
  ['destructor', 'Destructor'],
  ['gemelos', 'Gemelos'],
  ['esqueletoMayor', 'Esqueletrón mayor'],
  ['mecanico', 'Cualquier mecánico'],
  ['plantera', 'Plantera'],
  ['golem', 'Golem'],
  ['reySlime', 'Rey slime'],
  ['fishron', 'Fishron'],
  ['marcianos', 'Marcianos'],
  ['cultista', 'Cultista lunático'],
  ['senorLuna', 'Señor de la Luna'],
  ['reyCalabaza', 'Rey calabaza'],
  ['arbolLuto', 'Árbol de luto'],
  ['reinaHielo', 'Reina de hielo'],
  ['papaNk1', 'Papá-NK1'],
  ['arbolNavidad', 'Árbol de Navidad'],
  ['pilarSolar', 'Pilar solar'],
  ['pilarVortex', 'Pilar de vórtice'],
  ['pilarNebula', 'Pilar de nebulosa'],
  ['pilarStardust', 'Pilar de polvo de estrellas'],
  ['apocalipsis', 'Apocalipsis lunar'],
  ['arena', 'Tormenta de arena'],
  ['ejercito1', 'Ejército del Viejo, tier 1'],
  ['ejercito2', 'Ejército del Viejo, tier 2'],
  ['ejercito3', 'Ejército del Viejo, tier 3'],
  ['emperatriz', 'Emperatriz de la Luz'],
  ['reinaSlime', 'Reina slime'],
  ['deerclops', 'Deerclops'],
  ['invasionDuende', 'Invasión duende'],
  ['payaso', 'Payaso'],
  ['escarcha', 'Legión de escarcha'],
  ['piratas', 'Piratas'],
];

const SEMILLAS = [
  ['borracho', 'Borracho'],
  ['worthy', 'For the Worthy'],
  ['aniversario', 'Aniversario'],
  ['dontStarve', "Don't Starve"],
  ['notTheBees', 'Not the Bees'],
  ['remix', 'Remix'],
  ['sinTrampas', 'Sin trampas'],
  ['zenith', 'Zenith'],
  ['skyblock', 'Skyblock'],
  ['vampiro', 'Semilla vampiro'],
  ['infectada', 'Semilla infectada'],
  ['equipos', 'Semilla de equipos'],
  ['mazmorrasDobles', 'Mazmorras dobles'],
  ['masRayos', 'Más rayos'],
  ['sinRayos', 'Sin rayos'],
  ['noSpiders', 'NoSpiders'],
];

const PUEBLO = [
  ['duende', 'Duende rescatado'],
  ['mago', 'Mago rescatado'],
  ['mecanica', 'Mecánica rescatada'],
  ['estilista', 'Estilista'],
  ['recaudador', 'Recaudador'],
  ['golfista', 'Golfista'],
  ['tabernero', 'Tabernero'],
  ['gato', 'Gato'],
  ['perro', 'Perro'],
  ['conejo', 'Conejo'],
  ['mercader', 'Mercader desbloqueado'],
  ['demoledor', 'Demoledor desbloqueado'],
  ['fiesta', 'Chica de la fiesta desbloqueada'],
  ['tintorero', 'Tintorero desbloqueado'],
  ['trufa', 'Trufa desbloqueada'],
  ['armeria', 'Traficante de armas desbloqueado'],
  ['enfermera', 'Enfermera desbloqueada'],
  ['princesa', 'Princesa desbloqueada'],
  ['slimeAzul', 'Slime azul desbloqueado'],
  ['slimeVerde', 'Slime verde'],
  ['slimeViejo', 'Slime viejo'],
  ['slimePurpura', 'Slime púrpura'],
  ['slimeArcoiris', 'Slime arcoíris'],
  ['slimeRojo', 'Slime rojo'],
  ['slimeAmarillo', 'Slime amarillo'],
  ['slimeCobre', 'Slime de cobre'],
  ['libro', 'Libro de combate'],
  ['libro2', 'Segundo libro de combate'],
  ['alforja', 'Alforja del vendedor'],
  ['halloweenForzado', 'Halloween forzado'],
  ['navidadForzada', 'Navidad forzada'],
  ['halloweenSiempre', 'Halloween para siempre'],
  ['navidadSiempre', 'Navidad para siempre'],
  ['faroles', 'Noche de faroles'],
];

const NOTAS = [
  'Savedeco lee Terraria en el navegador y no modifica el archivo.',
  'Los ítems, prefijos y buffs van como número. No hay un catálogo de nombres con licencia para copiarlo.',
  'Del mundo no se leen los bloques. El tamaño de esa sección sale del puntero.',
  'Los cofres, los carteles, los NPCs, las casas y el bestiario se leen. Entidades, placas y poderes de viaje se informan por el tamaño de la sección.',
  'El texto del cartel y el nombre del NPC salen como están en el archivo. El id del NPC va como número.',
  'El bestiario muestra el nombre interno del NPC, el mismo que escribe el archivo. No se traduce.',
  'Un release anterior a la 1.4 (225) se reconoce y no se abre. Uno mayor que 318 se lee con las reglas conocidas y se avisa.',
  'La vagoneta suprema se muestra como el byte del archivo: el significado no está confirmado.',
  'Los toggles del constructor se saltean al leer y no se muestran: el orden no está contrastado con un .plr real.',
];

function siNo(valor) {
  return valor ? 'sí' : 'no';
}

function texto(valor) {
  return { texto: valor == null ? '' : String(valor) };
}

function filasSi(mapa, etiquetas) {
  const filas = [];
  for (const [clave, etiqueta] of etiquetas) {
    if (typeof mapa?.[clave] !== 'boolean') continue;
    filas.push({ nombre: texto(etiqueta), valor: texto(siNo(mapa[clave])) });
  }
  return filas;
}

function textoBytes(n) {
  if (!Number.isFinite(n) || n < 0) return 'desconocido';
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (n < 1024 * 1024) return `${kb.toFixed(1).replace('.', ',')} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function textoJugado(ticks) {
  if (typeof ticks !== 'bigint') return 'desconocido';
  if (ticks < 0n) return 'un tiempo desmedido';
  const segundo = 10_000_000n;
  if (ticks / segundo > 1_000_000_000_000n) return 'un tiempo desmedido';
  let s = ticks / segundo;
  const dias = s / 86400n;
  s %= 86400n;
  const horas = s / 3600n;
  s %= 3600n;
  const min = s / 60n;
  const seg = s % 60n;
  const partes = [];
  if (dias > 0n) partes.push(`${dias} d`);
  if (horas > 0n || dias > 0n) partes.push(`${horas} h`);
  partes.push(`${min} min ${seg} s`);
  return partes.join(' ');
}

function textoFecha(bin) {
  if (typeof bin !== 'bigint') return 'desconocida';
  const kind = Number((bin >> 62n) & 3n);
  const ticks = bin & 0x3fffffffffffffffn;
  if (kind === 2) return 'fecha local de .NET, sin convertir la zona';
  if (ticks <= 0n) return 'desconocida';
  const ms = (ticks - EPOCH_NET) / 10000n;
  if (ms < 0n || ms > 8_640_000_000_000_000n) return 'desconocida';
  const fecha = new Date(Number(ms));
  if (Number.isNaN(fecha.getTime())) return 'desconocida';
  try {
    const armado = new Intl.DateTimeFormat('es-AR', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(fecha);
    return kind === 1 ? `${armado} UTC` : `${armado} UTC (el archivo no marca la zona)`;
  } catch {
    return 'desconocida';
  }
}

function textoCofre(cofre) {
  if (!cofre?.items?.length) return 'vacío';
  return cofre.items.map((item) => {
    let salida = `ítem ${item.id} × ${item.cantidad}`;
    if (item.prefijo) salida += `, prefijo ${item.prefijo}`;
    return salida;
  }).join('; ');
}

function textoPieza(item) {
  if (!item) return 'vacío';
  if (item.vacio) {
    if (item.id) return `vacío (id ${item.id}, cantidad ${item.cantidad ?? '—'})`;
    return 'vacío';
  }
  let salida = `ítem ${item.id}`;
  if (item.cantidad != null) salida += ` × ${item.cantidad}`;
  if (item.prefijo) salida += `, prefijo ${item.prefijo}`;
  if (item.favorito) salida += ', favorito';
  return salida;
}

function filasOcupadas(items) {
  return (items || []).filter((item) => item && !item.vacio).map((item) => ({
    lugar: texto(item.lugar),
    detalle: texto(textoPieza(item)),
  }));
}

function claseMundo(ancho, alto) {
  if (ancho === 4200 && alto === 1200) return 'chico';
  if (ancho === 6400 && alto === 1800) return 'mediano';
  if (ancho === 6300 && alto === 1800) return 'mediano, ancho de autocreate';
  if (ancho === 8400 && alto === 2400) return 'grande';
  return '';
}

function dificultadDe(n) {
  if (n >= 0 && n < DIFICULTAD.length) return DIFICULTAD[n];
  return `desconocida (${n})`;
}

function modoDe(n) {
  if (n >= 0 && n < MODO.length) return MODO[n];
  return `desconocido (${n})`;
}

function favoritoSi(valor) {
  if (typeof valor !== 'bigint') return 'no';
  return (valor & 1n) === 1n ? 'sí' : 'no';
}

function panelesPersonaje(datos) {
  const resumen = {
    id: 'resumen',
    tipo: 'tarjetas',
    titulo: 'Resumen',
    nota: 'El release es el entero del archivo. El tiempo son ticks de TimeSpan, 10 000 000 por segundo.',
    items: [
      { etiqueta: 'Nombre', ...texto(datos.nombre || 'sin nombre') },
      { etiqueta: 'Dificultad', ...texto(dificultadDe(datos.dificultad)) },
      { etiqueta: 'Tiempo jugado', ...texto(textoJugado(datos.jugado)) },
      { etiqueta: 'Vida', ...texto(`${datos.vida} / ${datos.vidaMax}`) },
      { etiqueta: 'Maná', ...texto(`${datos.mana} / ${datos.manaMax}`) },
      { etiqueta: 'Release', ...texto(datos.version) },
      { etiqueta: 'Peinado', ...texto(String(datos.pelo)) },
      { etiqueta: 'Estilo', ...texto(String(datos.estilo)) },
      { etiqueta: 'Pelo', ...texto(datos.colores?.pelo || '') },
      { etiqueta: 'Piel', ...texto(datos.colores?.piel || '') },
      { etiqueta: 'Ojos', ...texto(datos.colores?.ojos || '') },
      { etiqueta: 'Favorito', ...texto(favoritoSi(datos.favorito)) },
    ],
  };
  if (datos.muerto != null) resumen.items.push({ etiqueta: 'Muerto', ...texto(siNo(datos.muerto)) });
  if (datos.equipoPvp != null) {
    const nombre = EQUIPO_PVP[datos.equipoPvp];
    resumen.items.push({
      etiqueta: 'Equipo de PvP',
      ...texto(nombre ? `${nombre} (${datos.equipoPvp})` : String(datos.equipoPvp)),
      detalle: 'El color sale de terra-plr. No lo contrastamos con un .plr de 1.4.5.',
    });
  }

  const equipoFilas = filasOcupadas([...(datos.equipo || []), ...(datos.sueltos || [])]);
  const equipo = {
    id: 'equipo',
    tipo: 'tabla',
    titulo: 'Equipo',
    nota: 'Ids y prefijos. Una ranura vacía no se lista. El nombre del ítem no está en el archivo.',
    columnas: [
      { id: 'lugar', etiqueta: 'Lugar' },
      { id: 'detalle', etiqueta: 'Qué hay' },
    ],
    filas: equipoFilas,
  };

  const mochilaFilas = filasOcupadas([...(datos.mochila || []), ...(datos.monedas || []), ...(datos.municion || [])]);
  const mochila = {
    id: 'mochila',
    tipo: 'tabla',
    titulo: 'Mochila',
    nota: mochilaFilas.length
      ? 'Inventario, monedas y munición. El favorito va pegado al prefijo desde el release 114.'
      : 'No hay ítems en la mochila, las monedas ni la munición.',
    columnas: [
      { id: 'lugar', etiqueta: 'Ranura' },
      { id: 'detalle', etiqueta: 'Qué hay' },
    ],
    filas: mochilaFilas,
  };

  const baulFilas = filasOcupadas([
    ...(datos.chanchito || []),
    ...(datos.caja || []),
    ...(datos.forja || []),
    ...(datos.vacio || []),
  ]);
  const baules = {
    id: 'baules',
    tipo: 'tabla',
    titulo: 'Baúles',
    nota: datos.bovedaInfo == null
      ? 'Chanchito, caja fuerte, forja y bóveda del vacío. Solo las ranuras con ítem.'
      : `Chanchito, caja fuerte, forja y bóveda del vacío. El byte de la bóveda es ${datos.bovedaInfo}: terra-plr lo toma como desbloqueada si no es cero, y cada bit queda sin abrir.`,
    columnas: [
      { id: 'lugar', etiqueta: 'Ranura' },
      { id: 'detalle', etiqueta: 'Qué hay' },
    ],
    filas: baulFilas,
  };

  const lugar = {
    id: 'lugar',
    tipo: 'tabla',
    titulo: 'Dónde aparece',
    nota: datos.spawnsCortados ? 'Hay más de 200. Mostramos esos y no seguimos.' : 'Cada spawn trae la posición, el id del mundo y el nombre.',
    columnas: [
      { id: 'mundo', etiqueta: 'Mundo' },
      { id: 'x', etiqueta: 'X' },
      { id: 'y', etiqueta: 'Y' },
      { id: 'id', etiqueta: 'Id' },
    ],
    filas: (datos.spawns || []).map((spawn) => ({
      mundo: texto(spawn.mundo),
      x: { numero: spawn.x },
      y: { numero: spawn.y },
      id: { numero: spawn.mundoId },
    })),
  };

  const hitos = {
    id: 'hitos',
    tipo: 'tarjetas',
    titulo: 'Hitos',
    nota: 'Mejoras permanentes y contadores del personaje. Los toggles del constructor no se muestran.',
    items: [],
  };
  const sumar = (etiqueta, valor) => {
    if (valor == null) return;
    hitos.items.push({ etiqueta, ...texto(typeof valor === 'boolean' ? siNo(valor) : String(valor)) });
  };
  sumar('Corazón de demonio', datos.corazon);
  sumar('Antorchas de bioma desbloqueadas', datos.antorchas);
  sumar('Pan del artesano', datos.pan);
  if (datos.mejoras) {
    sumar('Cristal aegis', datos.mejoras.cristalAegis);
    sumar('Fruta aegis', datos.mejoras.frutaAegis);
    sumar('Cristal arcano', datos.mejoras.cristalArcano);
    sumar('Perla de la galaxia', datos.mejoras.perlaGalaxia);
    sumar('Gummy worm', datos.mejoras.gummyWorm);
    sumar('Ambrosía', datos.mejoras.ambrosia);
  }
  sumar('Ejército del Viejo', datos.ejercito);
  if (datos.recaudador != null) sumar('Recaudador, monedas de cobre', datos.recaudador);
  if (datos.muertes != null) sumar('Muertes no causadas por otro jugador', datos.muertes);
  if (datos.muertesJugador != null) sumar('Muertes causadas por otro jugador', datos.muertesJugador);
  if (datos.pescador != null) sumar('Misiones del pescador', datos.pescador);
  if (datos.golf != null) sumar('Puntaje de golf', datos.golf);
  if (datos.tabernero != null) sumar('Habló con el tabernero', datos.tabernero === 1);
  if (datos.barraBloqueada != null) sumar('Barra de acceso bloqueada', datos.barraBloqueada);
  if (datos.vagoneta != null) sumar('Vagoneta suprema, byte', datos.vagoneta);
  if (datos.guardado != null) sumar('Último guardado', textoFecha(datos.guardado));

  const buffsVisibles = (datos.buffs || []).filter((buff) => buff.id !== 0);
  const buffs = {
    id: 'buffs',
    tipo: 'tabla',
    titulo: 'Buffs',
    nota: 'El id es el del archivo. El tiempo está en ticks del juego, 60 por segundo. Los ceros no se listan.',
    columnas: [
      { id: 'id', etiqueta: 'Id' },
      { id: 'tiempo', etiqueta: 'Tiempo' },
    ],
    filas: buffsVisibles.map((buff) => ({
      id: { numero: buff.id },
      tiempo: texto(buff.ticks % 60 === 0 ? `${buff.ticks / 60} s` : `${buff.ticks} ticks`),
    })),
  };

  const investigados = datos.investigacion || [];
  const muestra = investigados.slice(0, MAX_PANTALLA);
  const viaje = {
    id: 'viaje',
    tipo: 'tabla',
    titulo: 'Viaje',
    nota: investigados.length > muestra.length
      ? `Investigó ${investigados.length}. En pantalla van ${muestra.length}. El nombre es el interno del ítem.`
      : 'El nombre es el string interno del archivo, no el id numérico. No se traduce.',
    columnas: [
      { id: 'nombre', etiqueta: 'Nombre interno' },
      { id: 'cantidad', etiqueta: 'Cantidad' },
    ],
    filas: muestra.map((fila) => ({
      nombre: texto(fila.nombre),
      cantidad: { numero: fila.cantidad },
    })),
  };

  const paneles = [resumen, equipo, mochila, baules, lugar, hitos, buffs, viaje];
  if (datos.poderes?.length) {
    paneles.push({
      id: 'poderes',
      tipo: 'tabla',
      titulo: 'Poderes de viaje',
      nota: 'Solo las claves que terra-plr conoce: 5, 11 y 14. El 14 es el float del archivo, sin remapear.',
      columnas: [
        { id: 'clave', etiqueta: 'Clave' },
        { id: 'valor', etiqueta: 'Valor' },
      ],
      filas: datos.poderes.map((poder) => ({
        clave: texto(poder.tipo),
        valor: texto(typeof poder.valor === 'boolean' ? siNo(poder.valor) : String(poder.valor)),
      })),
    });
  }
  if (datos.loadouts) {
    const filas = [];
    datos.loadouts.conjuntos.forEach((piezas, indice) => {
      for (const pieza of piezas) {
        if (pieza.vacio) continue;
        filas.push({
          conjunto: texto(indice === datos.loadouts.indice ? `${indice} (elegido)` : String(indice)),
          lugar: texto(pieza.lugar),
          detalle: texto(textoPieza(pieza)),
        });
      }
    });
    paneles.push({
      id: 'loadouts',
      tipo: 'tabla',
      titulo: 'Loadouts',
      nota: `Índice elegido: ${datos.loadouts.indice}. El equipo puesto está en el otro panel. Acá van los tres conjuntos como están en el archivo.`,
      columnas: [
        { id: 'conjunto', etiqueta: 'Conjunto' },
        { id: 'lugar', etiqueta: 'Lugar' },
        { id: 'detalle', etiqueta: 'Qué hay' },
      ],
      filas,
    });
  }
  return paneles;
}

function panelesMundo(datos) {
  const clase = datos.cabeceraOk ? claseMundo(datos.ancho, datos.alto) : '';
  const resumen = {
    id: 'resumen',
    tipo: 'tarjetas',
    titulo: 'Resumen',
    nota: datos.cabeceraOk
      ? 'El alto y el ancho alcanzan para el tamaño. Los bloques no se leyeron.'
      : 'No se muestra el detalle de la cabecera.',
    items: [
      { etiqueta: 'Release', ...texto(datos.version) },
      { etiqueta: 'Archivo', ...texto(textoBytes(datos.tamano)) },
      { etiqueta: 'Favorito', ...texto(favoritoSi(datos.favorito)) },
      { etiqueta: 'Revisión', ...texto(String(datos.revision)) },
    ],
  };
  if (datos.cabeceraOk) {
    resumen.items.unshift(
      { etiqueta: 'Mundo', ...texto(datos.nombre || 'sin nombre') },
      { etiqueta: 'Semilla', ...texto(datos.semilla || '') },
      { etiqueta: 'Ancho', ...texto(String(datos.ancho)) },
      { etiqueta: 'Alto', ...texto(String(datos.alto)) },
      { etiqueta: 'Tamaño', ...texto(clase || 'otro') },
      { etiqueta: 'Modo', ...texto(modoDe(datos.modo)) },
      { etiqueta: 'Lado', ...texto(datos.carmesi ? 'carmesí' : 'corrupción') },
      { etiqueta: 'Hardmode', ...texto(siNo(datos.duro)) },
      { etiqueta: 'Momento', ...texto(datos.dia ? 'de día' : 'de noche') },
    );
    if (datos.creacion != null) resumen.items.push({ etiqueta: 'Creación', ...texto(textoFecha(datos.creacion)) });
    if (datos.ultimo != null) resumen.items.push({ etiqueta: 'Última vez', ...texto(textoFecha(datos.ultimo)) });
  }

  const bloques = (datos.secciones || []).find((seccion) => seccion.indice === 1);
  const secciones = {
    id: 'secciones',
    tipo: 'tabla',
    titulo: 'Secciones',
    nota: bloques
      ? `Los bloques ocupan ${textoBytes(bloques.bytes)} y no los leímos. Cofres, carteles, NPCs, casas y bestiario sí se abren, si la sección entra.`
      : 'Tamaño de cada puntero. Los bloques no se leen.',
    columnas: [
      { id: 'nombre', etiqueta: 'Sección' },
      { id: 'bytes', etiqueta: 'Tamaño' },
    ],
    filas: (datos.secciones || []).map((seccion) => ({
      nombre: texto(seccion.nombre),
      bytes: texto(textoBytes(seccion.bytes)),
    })),
  };

  if (!datos.cabeceraOk) return [resumen, secciones];

  const jefes = {
    id: 'jefes',
    tipo: 'tabla',
    titulo: 'Jefes y eventos',
    nota: 'Bools de la cabecera. Deerclops entra desde el release 240.',
    columnas: [
      { id: 'nombre', etiqueta: 'Qué' },
      { id: 'valor', etiqueta: 'Derrotado' },
    ],
    filas: filasSi(datos.jefes, JEFES),
  };
  const pueblo = {
    id: 'pueblo',
    tipo: 'tabla',
    titulo: 'Pueblo',
    nota: 'NPCs rescatados o desbloqueados, y un par de mejoras del mundo.',
    columnas: [
      { id: 'nombre', etiqueta: 'Qué' },
      { id: 'valor', etiqueta: 'Sí' },
    ],
    filas: filasSi(datos.pueblo, PUEBLO),
  };
  const semillas = {
    id: 'semillas',
    tipo: 'tabla',
    titulo: 'Semillas secretas',
    nota: 'Cada bool desde el release en que entró. NoSpiders se lee desde el 328, antes del manifest.',
    columnas: [
      { id: 'nombre', etiqueta: 'Semilla' },
      { id: 'valor', etiqueta: 'Activa' },
    ],
    filas: filasSi(datos.semillas, SEMILLAS),
  };
  if (datos.partyOfDoom != null) {
    semillas.filas.push({ nombre: texto('PartyOfDoom'), valor: texto(siNo(datos.partyOfDoom)) });
  }

  const cofresLeidos = Array.isArray(datos.cofres) ? datos.cofres : [];
  const cofresMuestra = cofresLeidos.slice(0, MAX_PANTALLA);
  const cofres = {
    id: 'cofres',
    tipo: 'tabla',
    titulo: 'Cofres',
    nota: datos.cofres == null
      ? 'No se abrió la sección de cofres. El tamaño sigue en el otro panel.'
      : cofresLeidos.length > cofresMuestra.length
        ? `Hay ${cofresLeidos.length} cofres. En pantalla van ${cofresMuestra.length}. Los ítems van como número.`
        : 'Posición en tiles, nombre del cofre e ítems como número. Un cofre vacío también entra.',
    columnas: [
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'posicion', etiqueta: 'Dónde' },
      { id: 'contenido', etiqueta: 'Qué hay' },
    ],
    filas: cofresMuestra.map((cofre) => ({
      nombre: texto(cofre.nombre || 'sin nombre'),
      posicion: texto(`${cofre.x}, ${cofre.y}`),
      contenido: texto(textoCofre(cofre)),
    })),
  };

  const cartelesLeidos = Array.isArray(datos.carteles) ? datos.carteles : [];
  const cartelesMuestra = cartelesLeidos.slice(0, MAX_PANTALLA);
  const carteles = {
    id: 'carteles',
    tipo: 'tabla',
    titulo: 'Carteles',
    nota: datos.carteles == null
      ? 'No se abrió la sección de carteles. El tamaño sigue en el otro panel.'
      : cartelesLeidos.length > cartelesMuestra.length
        ? `Hay ${cartelesLeidos.length} carteles. En pantalla van ${cartelesMuestra.length}. El texto es el del archivo.`
        : 'Posición en tiles y el texto tal cual. Un cartel vacío también entra.',
    columnas: [
      { id: 'posicion', etiqueta: 'Dónde' },
      { id: 'texto', etiqueta: 'Texto' },
    ],
    filas: cartelesMuestra.map((cartel) => ({
      posicion: texto(`${cartel.x}, ${cartel.y}`),
      texto: texto(cartel.texto || ''),
    })),
  };

  const puebloNpcs = datos.npcs?.pueblo || [];
  const sueltosNpcs = datos.npcs?.sueltos || [];
  const shimmerNpcs = datos.npcs?.shimmer || [];
  const npcsFilas = [
    ...puebloNpcs.map((npc) => ({
      clase: 'pueblo',
      id: npc.id,
      nombre: npc.nombre || '',
      donde: `${npc.x}, ${npc.y}`,
      casa: npc.sinCasa ? 'sin casa' : `${npc.casaX}, ${npc.casaY}`,
      extra: [
        npc.variacion == null ? '' : `variación ${npc.variacion}`,
        npc.despawn == null ? '' : (npc.despawn ? 'homelessDespawn sí' : 'homelessDespawn no'),
      ].filter(Boolean).join(', '),
    })),
    ...sueltosNpcs.map((npc) => ({
      clase: 'suelto',
      id: npc.id,
      nombre: '',
      donde: `${npc.x}, ${npc.y}`,
      casa: '',
      extra: '',
    })),
  ];
  const npcsMuestra = npcsFilas.slice(0, MAX_PANTALLA);
  const npcs = {
    id: 'npcs',
    tipo: 'tabla',
    titulo: 'NPCs del mundo',
    nota: datos.npcs == null
      ? 'No se abrió la sección de NPCs. El tamaño sigue en el otro panel.'
      : [
        npcsFilas.length > npcsMuestra.length
          ? `Hay ${npcsFilas.length} NPCs. En pantalla van ${npcsMuestra.length}.`
          : 'El id es el del archivo. El nombre es el que le pusieron, si lo trae. La posición va en píxeles; la casa, en tiles.',
        shimmerNpcs.length ? `Shimmer: ${shimmerNpcs.join(', ')}.` : '',
      ].filter(Boolean).join(' '),
    columnas: [
      { id: 'clase', etiqueta: 'Lista' },
      { id: 'id', etiqueta: 'Id' },
      { id: 'nombre', etiqueta: 'Nombre' },
      { id: 'donde', etiqueta: 'Dónde' },
      { id: 'casa', etiqueta: 'Casa' },
      { id: 'extra', etiqueta: 'Más' },
    ],
    filas: npcsMuestra.map((fila) => ({
      clase: texto(fila.clase),
      id: { numero: fila.id },
      nombre: texto(fila.nombre),
      donde: texto(fila.donde),
      casa: texto(fila.casa),
      extra: texto(fila.extra),
    })),
  };

  const casasLeidas = Array.isArray(datos.casas) ? datos.casas : [];
  const casasMuestra = casasLeidas.slice(0, MAX_PANTALLA);
  const casas = {
    id: 'casas',
    tipo: 'tabla',
    titulo: 'Casas',
    nota: datos.casas == null
      ? 'No se abrió la sección de casas. El tamaño sigue en el otro panel.'
      : casasLeidas.length > casasMuestra.length
        ? `Hay ${casasLeidas.length} casas. En pantalla van ${casasMuestra.length}. El id del NPC va como número.`
        : 'Cada casa guarda el id del NPC y la posición en tiles, aunque el NPC no esté en el mundo.',
    columnas: [
      { id: 'id', etiqueta: 'NPC' },
      { id: 'posicion', etiqueta: 'Dónde' },
    ],
    filas: casasMuestra.map((casa) => ({
      id: { numero: casa.id },
      posicion: texto(`${casa.x}, ${casa.y}`),
    })),
  };

  const bestiarioFilas = filasBestiario(datos.bestiario);
  const bestiarioMuestra = bestiarioFilas.slice(0, MAX_PANTALLA);
  const bestiario = {
    id: 'bestiario',
    tipo: 'tabla',
    titulo: 'Bestiario',
    nota: datos.bestiario == null
      ? 'No se abrió la sección del bestiario. El tamaño sigue en el otro panel.'
      : bestiarioFilas.length > bestiarioMuestra.length
        ? `Hay ${bestiarioFilas.length} entradas. En pantalla van ${bestiarioMuestra.length}. El nombre es el interno del archivo.`
        : 'Nombre interno del NPC, muertes, si se vio y si se habló. No se traduce.',
    columnas: [
      { id: 'nombre', etiqueta: 'NPC' },
      { id: 'muertes', etiqueta: 'Muertes' },
      { id: 'visto', etiqueta: 'Visto' },
      { id: 'hablado', etiqueta: 'Hablado' },
    ],
    filas: bestiarioMuestra.map((fila) => ({
      nombre: texto(fila.nombre || 'sin nombre'),
      muertes: { numero: fila.muertes },
      visto: texto(siNo(fila.visto)),
      hablado: texto(siNo(fila.hablado)),
    })),
  };

  return [resumen, jefes, pueblo, semillas, cofres, carteles, npcs, casas, bestiario, secciones];
}

export function armarPaneles(datos) {
  if (!datos) return [];
  if (datos.clase === 'mundo') return panelesMundo(datos);
  if (datos.clase === 'personaje') return panelesPersonaje(datos);
  return [];
}

function campo(etiqueta, valor, tipo = 'texto', nota) {
  const item = { etiqueta, valor, tipo };
  if (nota) item.nota = nota;
  return item;
}

export function armarExportacion(datos) {
  if (!datos) return null;
  const titulo = datos.clase === 'mundo' ? (datos.nombre || 'Terraria') : (datos.nombre || 'Terraria');
  if (datos.clase === 'mundo') {
    return {
      titulo,
      juego: 'Terraria',
      version: datos.version,
      notas: NOTAS,
      secciones: [
        {
          id: 'resumen',
          titulo: 'Resumen',
          campos: [
            campo('Release', datos.release, 'entero'),
            campo('Nombre', datos.cabeceraOk ? datos.nombre : '', 'texto'),
            campo('Semilla', datos.semilla || '', 'texto'),
            campo('Ancho', datos.ancho, 'entero'),
            campo('Alto', datos.alto, 'entero'),
            campo('Modo', datos.cabeceraOk ? modoDe(datos.modo) : '', 'texto'),
            campo('Hardmode', datos.duro == null ? '' : siNo(datos.duro), 'texto'),
            campo('Bytes de cabecera sin nombre', datos.desconocidos, 'entero'),
          ],
        },
        {
          id: 'cofres',
          titulo: 'Cofres',
          nota: datos.cofres == null
            ? 'La sección no se abrió.'
            : (datos.cofres.length > MAX_EXPORT
              ? `Hay ${datos.cofres.length}. En este archivo van ${MAX_EXPORT}.`
              : 'Ítems como número. El nombre es el del cofre.'),
          tabla: {
            columnas: [
              { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
              { id: 'x', etiqueta: 'X', tipo: 'entero' },
              { id: 'y', etiqueta: 'Y', tipo: 'entero' },
              { id: 'contenido', etiqueta: 'Qué hay', tipo: 'texto' },
            ],
            filas: (datos.cofres || []).slice(0, MAX_EXPORT).map((cofre) => ({
              nombre: cofre.nombre || '',
              x: cofre.x,
              y: cofre.y,
              contenido: textoCofre(cofre),
            })),
          },
        },
        {
          id: 'carteles',
          titulo: 'Carteles',
          nota: datos.carteles == null
            ? 'La sección no se abrió.'
            : (datos.carteles.length > MAX_EXPORT
              ? `Hay ${datos.carteles.length}. En este archivo van ${MAX_EXPORT}.`
              : 'Texto del archivo y posición en tiles.'),
          tabla: {
            columnas: [
              { id: 'x', etiqueta: 'X', tipo: 'entero' },
              { id: 'y', etiqueta: 'Y', tipo: 'entero' },
              { id: 'texto', etiqueta: 'Texto', tipo: 'texto' },
            ],
            filas: (datos.carteles || []).slice(0, MAX_EXPORT).map((cartel) => ({
              x: cartel.x,
              y: cartel.y,
              texto: cartel.texto || '',
            })),
          },
        },
        {
          id: 'npcs',
          titulo: 'NPCs del mundo',
          nota: datos.npcs == null
            ? 'La sección no se abrió.'
            : 'Id numérico. El nombre es el del archivo.',
          tabla: {
            columnas: [
              { id: 'clase', etiqueta: 'Lista', tipo: 'texto' },
              { id: 'id', etiqueta: 'Id', tipo: 'entero' },
              { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
              { id: 'x', etiqueta: 'X', tipo: 'numero' },
              { id: 'y', etiqueta: 'Y', tipo: 'numero' },
              { id: 'casa', etiqueta: 'Casa', tipo: 'texto' },
            ],
            filas: [
              ...(datos.npcs?.pueblo || []).slice(0, MAX_EXPORT).map((npc) => ({
                clase: 'pueblo',
                id: npc.id,
                nombre: npc.nombre || '',
                x: npc.x,
                y: npc.y,
                casa: npc.sinCasa ? 'sin casa' : `${npc.casaX}, ${npc.casaY}`,
              })),
              ...(datos.npcs?.sueltos || []).slice(0, MAX_EXPORT).map((npc) => ({
                clase: 'suelto',
                id: npc.id,
                nombre: '',
                x: npc.x,
                y: npc.y,
                casa: '',
              })),
            ],
          },
        },
        {
          id: 'casas',
          titulo: 'Casas',
          nota: datos.casas == null
            ? 'La sección no se abrió.'
            : (datos.casas.length > MAX_EXPORT
              ? `Hay ${datos.casas.length}. En este archivo van ${MAX_EXPORT}.`
              : 'Id del NPC y posición en tiles.'),
          tabla: {
            columnas: [
              { id: 'id', etiqueta: 'NPC', tipo: 'entero' },
              { id: 'x', etiqueta: 'X', tipo: 'entero' },
              { id: 'y', etiqueta: 'Y', tipo: 'entero' },
            ],
            filas: (datos.casas || []).slice(0, MAX_EXPORT).map((casa) => ({
              id: casa.id,
              x: casa.x,
              y: casa.y,
            })),
          },
        },
        {
          id: 'bestiario',
          titulo: 'Bestiario',
          nota: datos.bestiario == null
            ? 'La sección no se abrió.'
            : 'Nombre interno del NPC.',
          tabla: {
            columnas: [
              { id: 'nombre', etiqueta: 'NPC', tipo: 'texto' },
              { id: 'muertes', etiqueta: 'Muertes', tipo: 'entero' },
              { id: 'visto', etiqueta: 'Visto', tipo: 'texto' },
              { id: 'hablado', etiqueta: 'Hablado', tipo: 'texto' },
            ],
            filas: filasBestiario(datos.bestiario).slice(0, MAX_EXPORT).map((fila) => ({
              nombre: fila.nombre,
              muertes: fila.muertes,
              visto: siNo(fila.visto),
              hablado: siNo(fila.hablado),
            })),
          },
        },
        {
          id: 'secciones',
          titulo: 'Secciones',
          nota: 'Los bloques no se parsean.',
          tabla: {
            columnas: [
              { id: 'nombre', etiqueta: 'Sección', tipo: 'texto' },
              { id: 'bytes', etiqueta: 'Bytes', tipo: 'entero' },
            ],
            filas: (datos.secciones || []).map((seccion) => ({ nombre: seccion.nombre, bytes: seccion.bytes })),
          },
        },
      ],
    };
  }

  const investigados = (datos.investigacion || []).slice(0, MAX_EXPORT);
  return {
    titulo,
    juego: 'Terraria',
    version: datos.version,
    notas: NOTAS,
    secciones: [
      {
        id: 'resumen',
        titulo: 'Resumen',
        campos: [
          campo('Release', datos.release, 'entero'),
          campo('Nombre', datos.nombre, 'texto'),
          campo('Dificultad', dificultadDe(datos.dificultad), 'texto'),
          campo('Vida', datos.vida, 'entero'),
          campo('Vida máxima', datos.vidaMax, 'entero'),
          campo('Maná', datos.mana, 'entero'),
          campo('Maná máximo', datos.manaMax, 'entero'),
          campo('Tiempo jugado', textoJugado(datos.jugado), 'texto', 'Ticks de TimeSpan, ya pasados a días y horas.'),
        ],
      },
      {
        id: 'investigacion',
        titulo: 'Investigación',
        nota: (datos.investigacion || []).length > investigados.length
          ? `Hay ${(datos.investigacion || []).length}. En este archivo van ${investigados.length}.`
          : 'Nombre interno del ítem.',
        tabla: {
          columnas: [
            { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto' },
            { id: 'cantidad', etiqueta: 'Cantidad', tipo: 'entero' },
          ],
          filas: investigados.map((fila) => ({ nombre: fila.nombre, cantidad: fila.cantidad })),
        },
      },
    ],
  };
}
