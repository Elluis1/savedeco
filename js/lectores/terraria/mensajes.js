export const MENSAJE_MOD = 'Ese archivo es de tModLoader: guarda los datos de los mods. Para ver el personaje subí el .plr, y para el mundo el .wld. En el .plr, los ítems de un mod quedan vacíos.';
export const MENSAJE_MAPA = 'Ese archivo es el minimapa (.map). Esta versión no lo lee.';
export const MENSAJE_VACIO = 'El archivo está vacío.';
export const MENSAJE_NO_PERSONAJE = 'No pude abrir este archivo como personaje de Terraria. Si es un .plr, puede estar cortado o regrabado.';
export const MENSAJE_PLR_GRANDE = 'Ese personaje pasa de 2 MB. No lo descifro, para no trabar el navegador.';
export const MENSAJE_NO_MUNDO = 'Este archivo no parece un mundo de Terraria.';
export const MENSAJE_CORTO = 'El archivo está cortado: no llega ni a la cabecera.';
export const MENSAJE_SECCIONES = 'La cantidad de secciones no es la de un mundo que podamos leer.';
export const MENSAJE_PUNTEROS = 'Los punteros del mundo no cierran. No leo la cabecera, para no mostrar jefes corridos.';
export const MENSAJE_CABECERA_GRANDE = 'La cabecera del mundo es demasiado grande para leerla en esta máquina. Los bloques no se leen igual.';
export const MENSAJE_CHINO_PLR = 'Este personaje trae la cabecera xindong. En el .plr solo está confirmado relogic, y no lo abro.';
export const MENSAJE_INESPERADO = 'No pude leer este archivo de Terraria. La página sigue en pie.';

export function mensajeViejo(release) {
  if (release >= 67 && release <= 102) {
    return 'Reconocemos un save de Terraria 1.2. Esta versión del lector no lo abre.';
  }
  return `Reconocemos un save de Terraria anterior a la 1.4 (release ${release}). Esta versión del lector no lo abre.`;
}

export function mensajeCorte(motivo, extra) {
  if (motivo === 'poder') {
    return `Apareció un poder de viaje con clave ${extra}. No sé qué bytes le siguen, así que el resto del archivo no se leyó. Lo de antes sí.`;
  }
  if (motivo === 'spawns') {
    return 'Hay más de 200 puntos de aparición. No leo lo que sigue, para no correrme.';
  }
  if (motivo === 'desmedido') {
    return 'Un listado del archivo es demasiado grande. No leo eso ni lo que sigue.';
  }
  if (motivo === 'cortado') {
    return 'El archivo se corta antes de terminar. Lo que no llegó no se muestra.';
  }
  return 'No pude seguir leyendo este archivo. Lo que no cierra no se muestra.';
}
