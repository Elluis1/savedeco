// Casos hostiles del lector de Terraria. Se arman en memoria: no hay fixtures pesados.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { cifrarPersonaje, escribirMundo, escribirPersonaje } from './armar-terraria.js';
import { planArchivo, decodificarBinario } from '../js/lectores/terraria/index.js';
import { TOPE_PLR } from '../js/lectores/terraria/cifrado.js';
import { leerPersonaje } from '../js/lectores/terraria/personaje.js';
import { MENSAJE_DESCONOCIDO, decodificarAutomatico } from '../js/nucleo/decodificar.js';
import { MENSAJE_BINARIO, decodificarBinario as decodificarDelNucleo } from '../js/nucleo/binario.js';
import { renderizarPaneles } from '../js/nucleo/paneles.js';
import '../js/lectores/indice.js';

const fixtureCookie = fs.readFileSync(new URL('./fixtures/luigi-cookieclicker.txt', import.meta.url), 'utf8');

function exigir(resultado) {
  assert.equal(typeof resultado?.error, 'string');
  assert.equal(resultado.ok, false);
  assert.equal(resultado.error.includes('TypeError'), false);
  assert.equal(resultado.error.includes('SyntaxError'), false);
  assert.ok(resultado.error.length > 15);
  return resultado;
}

test('vacío, truncado, corrupto y de otro juego no tiran', async () => {
  exigir(await decodificarBinario({ nombre: 'vacio.plr', bytes: new Uint8Array(), tamano: 0 }));
  exigir(await decodificarBinario({ nombre: 'corto.plr', bytes: new Uint8Array(15), tamano: 15 }));
  exigir(await decodificarBinario({ nombre: 'basura.plr', bytes: new Uint8Array(32), tamano: 32 }));
  exigir(await decodificarBinario({ nombre: 'mapa.map', bytes: new Uint8Array([1, 2, 3, 4]), tamano: 4 }));
  exigir(await decodificarBinario({ nombre: 'mods.tplr', bytes: Uint8Array.of(0x1f, 0x8b), tamano: 2 }));
  exigir(await decodificarBinario({ nombre: 'mods.twld', bytes: new Uint8Array(8), tamano: 8 }));

  const plano = escribirPersonaje({ nombre: 'Ada', spawns: [{ x: 1, y: 2, id: 3, mundo: 'Cala' }] });
  const cifrado = await cifrarPersonaje(plano);
  exigir(await decodificarBinario({
    nombre: 'cortado.plr',
    bytes: cifrado.subarray(0, 16),
    tamano: 16,
  }));

  const cookie = decodificarAutomatico(fixtureCookie);
  assert.equal(cookie.ok, true, cookie.error);
  assert.equal(cookie.juego, 'cookie-clicker');

  const comoTexto = await decodificarDelNucleo({
    nombre: 'export.txt',
    bytes: new TextEncoder().encode(fixtureCookie.slice(0, 200)),
    tamano: 200,
  });
  assert.equal(comoTexto.ok, false);
  assert.equal(comoTexto.error, MENSAJE_BINARIO);

  const disfraz = await decodificarBinario({
    nombre: 'no.wld',
    bytes: new TextEncoder().encode('hola esto no es un mundo'),
    tamano: 24,
  });
  exigir(disfraz);
  assert.match(disfraz.error, /no parece un mundo/);

  const pegado = decodificarAutomatico(fixtureCookie);
  assert.equal(pegado.juego, 'cookie-clicker');
  assert.equal(decodificarAutomatico('').error !== undefined, true);
  assert.equal(decodificarAutomatico('no es una partida').error, MENSAJE_DESCONOCIDO);
});

test('un nombre con HTML sale escapado', async () => {
  const nombre = '<script>alert(1)</script>';
  const armado = escribirMundo({
    nombre,
    semilla: '<img src=x onerror=alert(1)>',
    cofres: [{ x: 1, y: 2, nombre: '<svg onload=alert(1)>', items: [] }],
    carteles: [{ texto: '<img src=cartel onerror=alert(1)>', x: 3, y: 4 }],
    npcs: { pueblo: [{ id: 22, nombre: '<b>GuiaHostil</b>', x: 1, y: 2, casaX: 3, casaY: 4 }] },
    casas: [{ id: 22, x: 3, y: 4 }],
    bestiario: { muertes: [{ nombre: '<b>NPC</b>', cantidad: 1 }], vistos: [], hablados: [] },
  });
  const resultado = await decodificarBinario({
    nombre: 'trampa.wld',
    bytes: armado.archivo,
    tamano: armado.archivo.length,
    pie: armado.pie,
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.nombre, nombre);
  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('<svg'), false);
  assert.equal(html.includes('<b>'), false);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('&lt;svg'));
  assert.ok(html.includes('&lt;b&gt;'));
  assert.ok(html.includes('&lt;img src=x'));
  assert.ok(html.includes('&lt;img src=cartel'));
  assert.ok(html.includes('&lt;b&gt;GuiaHostil'));
  assert.equal(html.includes('<img src=cartel'), false);
  assert.equal(html.includes('<b>GuiaHostil'), false);

  const plano = escribirPersonaje({
    nombre,
    investigacion: [{ nombre: '<b>Iron</b>', cantidad: 1 }],
    spawns: [{ x: 1, y: 1, id: 1, mundo: '<i>Cala</i>' }],
  });
  const personaje = leerPersonaje(plano);
  assert.equal(personaje.ok, true, personaje.advertencias.join(' | '));
  const panel = renderizarPaneles(
    (await decodificarBinario({
      nombre: 'Ada.plr',
      bytes: await cifrarPersonaje(plano),
      tamano: 1,
    })).paneles,
    (n) => String(n),
  );
  assert.equal(panel.includes('<script>'), false);
  assert.equal(panel.includes('<b>'), false);
  assert.ok(panel.includes('&lt;b&gt;'));
});

test('una investigación desmedida no se lee y lo de antes queda', () => {
  const plano = escribirPersonaje({
    nombre: 'Ada',
    vida: 80,
    spawns: [{ x: 5, y: 6, id: 9, mundo: 'Cala' }],
    investigacionFalsa: 100_001,
  });
  const resultado = leerPersonaje(plano);
  assert.equal(resultado.ok, true, resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.nombre, 'Ada');
  assert.equal(resultado.datos.vida, 80);
  assert.equal(resultado.datos.spawns[0].mundo, 'Cala');
  assert.equal(resultado.datos.investigacion, null);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('demasiado grande')));
});

test('un string que pide cientos de miles de bytes no se materializa', () => {
  const e = new Uint8Array(40);
  const vista = new DataView(e.buffer);
  vista.setInt32(0, 279, true);
  e.set(new TextEncoder().encode('relogic'), 4);
  e[11] = 3;
  // Entero de 7 bits de 5 bytes, por encima del tope de un string.
  e.set([0x80, 0x80, 0x80, 0x80, 0x0f], 24);
  const antes = process.memoryUsage().heapUsed;
  const resultado = leerPersonaje(e);
  const despues = process.memoryUsage().heapUsed;
  assert.equal(resultado.ok, false);
  assert.ok(despues - antes < 5_000_000);
});

test('la cabecera que se pasa del puntero no muestra jefes', async () => {
  const armado = escribirMundo({ nombre: 'Isla', ojo: true, deerclops: true });
  const bytes = armado.archivo.slice();
  new DataView(bytes.buffer).setInt32(30, 80, true);
  const resultado = await decodificarBinario({
    nombre: 'corrido.wld',
    bytes: bytes.subarray(0, 80),
    tamano: bytes.length,
  });
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.datos.cabeceraOk, false);
  assert.equal(resultado.datos.jefes, undefined);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('No muestro jefes')));
  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.equal(html.includes('Deerclops'), false);
});

test('muchas secciones o un personaje enorme se rechazan antes de leerlos', () => {
  const muestra = new Uint8Array(64);
  const vista = new DataView(muestra.buffer);
  vista.setInt32(0, 279, true);
  muestra.set(new TextEncoder().encode('relogic'), 4);
  muestra[11] = 2;
  vista.setInt16(24, 30000, true);
  const plan = planArchivo('mucho.wld', 50_000_000, muestra);
  assert.equal(plan.modo, 'error');
  assert.match(plan.error, /secciones/);

  const grande = planArchivo('grande.plr', TOPE_PLR + 1);
  assert.equal(grande.modo, 'error');
  assert.match(grande.error, /2 MB/);
  assert.equal(planArchivo('save.txt', 100).modo, 'texto');
});

test('la página pide rangos y no lee el mundo entero como texto', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /file\.slice\(desde, hasta\)/);
  assert.match(app, /decodificarBinario/);
  assert.equal(app.includes('lectores/terraria'), false);
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /\.plr/);
  assert.match(html, /\.wld/);
});

test('un .bak de mundo se anuncia como copia y un .plr de 1.2 no se abre', async () => {
  const armado = escribirMundo({ nombre: 'Copia' });
  const resultado = await decodificarBinario({
    nombre: 'Copia.wld.bak',
    bytes: armado.archivo,
    tamano: armado.archivo.length,
    pie: armado.pie,
  });
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.datos.nombre, 'Copia');
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('.bak')));

  const viejo = escribirPersonaje({ release: 102, nombre: 'Uno' });
  const leido = leerPersonaje(viejo);
  assert.equal(leido.ok, false);
  assert.match(leido.error, /1\.2/);
});

test('cofres y bestiario vacíos, truncados, gigantes o de otro juego no tiran', async () => {
  const vacio = escribirMundo({ nombre: 'Nada' });
  const leidoVacio = await decodificarBinario({
    nombre: 'nada.wld',
    bytes: vacio.archivo,
    tamano: vacio.archivo.length,
    pie: vacio.pie,
  });
  assert.equal(leidoVacio.ok, true, leidoVacio.error);
  assert.equal(leidoVacio.datos.cofres.length, 0);
  assert.equal(leidoVacio.datos.bestiario.vistos.length, 0);

  const cortado = escribirMundo({
    nombre: 'Corte',
    cofresCrudos: Uint8Array.of(2, 0),
  });
  const leidoCorte = await decodificarBinario({
    nombre: 'corte.wld',
    bytes: cortado.archivo,
    tamano: cortado.archivo.length,
    pie: cortado.pie,
  });
  assert.equal(leidoCorte.ok, true, leidoCorte.error);
  assert.equal(leidoCorte.datos.nombre, 'Corte');
  assert.equal(leidoCorte.datos.cofres, null);
  assert.ok(leidoCorte.advertencias.some((aviso) => aviso.includes('cofres')));

  const gigante = new Uint8Array(4);
  new DataView(gigante.buffer).setInt16(0, 8001, true);
  new DataView(gigante.buffer).setInt16(2, 40, true);
  const muchos = escribirMundo({ nombre: 'Muchos', cofresCrudos: gigante });
  const leidoMuchos = await decodificarBinario({
    nombre: 'muchos.wld',
    bytes: muchos.archivo,
    tamano: muchos.archivo.length,
    pie: muchos.pie,
  });
  assert.equal(leidoMuchos.ok, true, leidoMuchos.error);
  assert.equal(leidoMuchos.datos.cofres, null);
  assert.ok(leidoMuchos.advertencias.some((aviso) => aviso.includes('8000') || aviso.includes('cofres')));

  const ranuras = new Uint8Array(4);
  new DataView(ranuras.buffer).setInt16(0, 1, true);
  new DataView(ranuras.buffer).setInt16(2, 500, true);
  const huecos = escribirMundo({ nombre: 'Huecos', cofresCrudos: ranuras });
  const leidoHuecos = await decodificarBinario({
    nombre: 'huecos.wld',
    bytes: huecos.archivo,
    tamano: huecos.archivo.length,
    pie: huecos.pie,
  });
  assert.equal(leidoHuecos.ok, true, leidoHuecos.error);
  assert.equal(leidoHuecos.datos.cofres, null);
  assert.ok(leidoHuecos.advertencias.some((aviso) => aviso.includes('ranuras')));

  const bestia = new Uint8Array(4);
  new DataView(bestia.buffer).setInt32(0, 50_000, true);
  const libro = escribirMundo({ nombre: 'Libro', bestiarioCrudo: bestia });
  const leidoLibro = await decodificarBinario({
    nombre: 'libro.wld',
    bytes: libro.archivo,
    tamano: libro.archivo.length,
    pie: libro.pie,
  });
  assert.equal(leidoLibro.ok, true, leidoLibro.error);
  assert.equal(leidoLibro.datos.bestiario, null);
  assert.ok(leidoLibro.advertencias.some((aviso) => aviso.includes('bestiario')));

  const cookie = decodificarAutomatico(fixtureCookie);
  assert.equal(cookie.juego, 'cookie-clicker');
  const comoMundo = await decodificarBinario({
    nombre: 'export.wld',
    bytes: new TextEncoder().encode(fixtureCookie.slice(0, 80)),
    tamano: 80,
  });
  exigir(comoMundo);

  const pila = escribirMundo({
    nombre: 'Pila',
    cofres: [{ x: 3, y: 4, nombre: 'Rara', items: [{ ranura: 0, id: 9, cantidad: -2, prefijo: 1 }] }],
  });
  const leidoPila = await decodificarBinario({
    nombre: 'pila.wld',
    bytes: pila.archivo,
    tamano: pila.archivo.length,
    pie: pila.pie,
  });
  assert.equal(leidoPila.ok, true, leidoPila.error || leidoPila.advertencias.join(' | '));
  assert.equal(leidoPila.datos.cofres[0].items[0].cantidad, -2);
  assert.equal(leidoPila.datos.cofres[0].items[0].id, 9);
  assert.ok(leidoPila.advertencias.some((aviso) => aviso.includes('negativa')));

  const muchasPilas = escribirMundo({
    nombre: 'Muchas',
    cofres: Array.from({ length: 30 }, (_, i) => ({
      x: i,
      y: i,
      nombre: `C${i}`,
      items: [{ ranura: 0, id: 1, cantidad: -1, prefijo: 0 }],
    })),
    bestiario: {
      muertes: [
        { nombre: 'BlueSlime', cantidad: -4 },
        { nombre: 'Guide', cantidad: -2 },
      ],
      vistos: [],
      hablados: [],
    },
  });
  const leidoMuchas = await decodificarBinario({
    nombre: 'muchas.wld',
    bytes: muchasPilas.archivo,
    tamano: muchasPilas.archivo.length,
    pie: muchasPilas.pie,
  });
  assert.equal(leidoMuchas.ok, true, leidoMuchas.error);
  assert.equal(leidoMuchas.datos.cofres[0].items[0].cantidad, -1);
  assert.equal(leidoMuchas.advertencias.filter((aviso) => aviso.includes('pila negativa')).length, 1);
  assert.equal(leidoMuchas.advertencias.filter((aviso) => aviso.includes('conteo negativo')).length, 1);
});

test('carteles, NPCs y casas vacíos, truncados, gigantes o de otro juego no tiran', async () => {
  const vacio = escribirMundo({ nombre: 'Nada' });
  const leidoVacio = await decodificarBinario({
    nombre: 'nada.wld',
    bytes: vacio.archivo,
    tamano: vacio.archivo.length,
    pie: vacio.pie,
  });
  assert.equal(leidoVacio.ok, true, leidoVacio.error);
  assert.equal(leidoVacio.datos.carteles.length, 0);
  assert.equal(leidoVacio.datos.npcs.pueblo.length, 0);
  assert.equal(leidoVacio.datos.casas.length, 0);

  const cortado = escribirMundo({
    nombre: 'Corte',
    cartelesCrudos: Uint8Array.of(2, 0),
  });
  const leidoCorte = await decodificarBinario({
    nombre: 'corte.wld',
    bytes: cortado.archivo,
    tamano: cortado.archivo.length,
    pie: cortado.pie,
  });
  assert.equal(leidoCorte.ok, true, leidoCorte.error);
  assert.equal(leidoCorte.datos.nombre, 'Corte');
  assert.equal(leidoCorte.datos.carteles, null);
  assert.ok(leidoCorte.advertencias.some((aviso) => aviso.includes('carteles')));

  const gigante = new Uint8Array(2);
  new DataView(gigante.buffer).setInt16(0, 1001, true);
  const muchos = escribirMundo({ nombre: 'Muchos', cartelesCrudos: gigante });
  const leidoMuchos = await decodificarBinario({
    nombre: 'muchos.wld',
    bytes: muchos.archivo,
    tamano: muchos.archivo.length,
    pie: muchos.pie,
  });
  assert.equal(leidoMuchos.ok, true, leidoMuchos.error);
  assert.equal(leidoMuchos.datos.carteles, null);
  assert.ok(leidoMuchos.advertencias.some((aviso) => aviso.includes('1000') || aviso.includes('carteles')));

  const casasGigantes = new Uint8Array(4);
  new DataView(casasGigantes.buffer).setInt32(0, 50_000, true);
  const pueblo = escribirMundo({ nombre: 'Pueblo', casasCrudas: casasGigantes });
  const leidoPueblo = await decodificarBinario({
    nombre: 'pueblo.wld',
    bytes: pueblo.archivo,
    tamano: pueblo.archivo.length,
    pie: pueblo.pie,
  });
  assert.equal(leidoPueblo.ok, true, leidoPueblo.error);
  assert.equal(leidoPueblo.datos.casas, null);
  assert.ok(leidoPueblo.advertencias.some((aviso) => aviso.includes('casas')));

  const shimmer = new Uint8Array(8);
  new DataView(shimmer.buffer).setInt32(0, 50_000, true);
  const brillo = escribirMundo({ nombre: 'Brillo', npcsCrudos: shimmer });
  const leidoBrillo = await decodificarBinario({
    nombre: 'brillo.wld',
    bytes: brillo.archivo,
    tamano: brillo.archivo.length,
    pie: brillo.pie,
  });
  assert.equal(leidoBrillo.ok, true, leidoBrillo.error);
  assert.equal(leidoBrillo.datos.npcs, null);
  assert.ok(leidoBrillo.advertencias.some((aviso) => aviso.includes('shimmer') || aviso.includes('NPCs')));

  const largo = escribirMundo({
    nombre: 'Largo',
    carteles: [{ texto: 'a'.repeat(2_500), x: 1, y: 2 }],
  });
  const leidoLargo = await decodificarBinario({
    nombre: 'largo.wld',
    bytes: largo.archivo,
    tamano: largo.archivo.length,
    pie: largo.pie,
  });
  assert.equal(leidoLargo.ok, true, leidoLargo.error);
  assert.equal(leidoLargo.datos.carteles[0].texto.length, 2_000);
  assert.equal(leidoLargo.datos.carteles[0].recortado, true);
  assert.ok(leidoLargo.advertencias.some((aviso) => aviso.includes('2000') || aviso.includes('2.000')));

  const cookie = decodificarAutomatico(fixtureCookie);
  assert.equal(cookie.juego, 'cookie-clicker');
  const comoMundo = await decodificarBinario({
    nombre: 'export.wld',
    bytes: new TextEncoder().encode(fixtureCookie.slice(0, 80)),
    tamano: 80,
  });
  exigir(comoMundo);
});

test('una sección de carteles enorme no se pide, y el mundo igual abre', () => {
  const punteros = [
    72,
    5000,
    6000,
    7000,
    7000 + 9_000_000,
    9_008_000,
    9_009_000,
    9_009_500,
    9_010_000,
    9_011_000,
    9_012_000,
  ];
  const e = new Uint8Array(80);
  const vista = new DataView(e.buffer);
  vista.setInt32(0, 279, true);
  e.set(new TextEncoder().encode('relogic'), 4);
  e[11] = 2;
  vista.setInt16(24, 11, true);
  punteros.forEach((puntero, indice) => vista.setInt32(26 + indice * 4, puntero, true));
  const plan = planArchivo('gordo.wld', 10_000_000, e);
  assert.equal(plan.modo, 'mundo');
  assert.equal(plan.hasta, 5000);
  assert.equal(plan.rangos.carteles, undefined);
  assert.ok(plan.omitidos.includes('carteles'));
  assert.equal(plan.rangos.cofres.desde, 6000);
  assert.equal(plan.rangos.bestiario.desde, 9_010_000);
});

test('una sección de cofres enorme no se pide, y el mundo igual abre', () => {
  const punteros = [
    72,
    5000,
    6000,
    6000 + 9_000_000,
    9_007_000,
    9_008_000,
    9_009_000,
    9_009_500,
    9_010_000,
    9_011_000,
    9_012_000,
  ];
  const e = new Uint8Array(80);
  const vista = new DataView(e.buffer);
  vista.setInt32(0, 279, true);
  e.set(new TextEncoder().encode('relogic'), 4);
  e[11] = 2;
  vista.setInt16(24, 11, true);
  punteros.forEach((puntero, indice) => vista.setInt32(26 + indice * 4, puntero, true));
  const plan = planArchivo('gordo.wld', 10_000_000, e);
  assert.equal(plan.modo, 'mundo');
  assert.equal(plan.hasta, 5000);
  assert.equal(plan.rangos.cofres, undefined);
  assert.ok(plan.omitidos.includes('cofres'));
  assert.equal(plan.rangos.bestiario.desde, 9_010_000);
});
