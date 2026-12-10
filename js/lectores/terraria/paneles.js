// Paneles del personaje y del mundo. El texto del save pasa por el núcleo, que lo escapa.
// Los ítems son ids: no hay un catálogo con licencia para los nombres.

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
  'Cofres, carteles, bestiario y casas se informan por el tamaño de la sección. El contenido no se abre en esta versión.',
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
      ? `Los bloques ocupan ${textoBytes(bloques.bytes)} y no los leímos. El resto tampoco se abre: alcanza con el tamaño.`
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
  return [resumen, jefes, pueblo, semillas, secciones];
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
