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
  const armado = escribirMundo({ nombre, semilla: '<img src=x onerror=alert(1)>' });
  const resultado = await decodificarBinario({
    nombre: 'trampa.wld',
    bytes: armado.archivo.subarray(0, armado.hasta),
    tamano: armado.archivo.length,
    pie: armado.pie,
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.nombre, nombre);
  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('<img'), false);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;img'));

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
    bytes: armado.archivo.subarray(0, armado.hasta),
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
