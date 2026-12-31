import assert from 'node:assert/strict';
import test from 'node:test';
import { cifrarPersonaje, escribirMundo, escribirPersonaje } from './armar-terraria.js';
import { Cursor } from '../js/lectores/terraria/cursor.js';
import { planArchivo, decodificarBinario } from '../js/lectores/terraria/index.js';
import { leerPersonaje } from '../js/lectores/terraria/personaje.js';
import { armarArchivo } from '../js/nucleo/exportar.js';
import { renderizarPaneles } from '../js/nucleo/paneles.js';
import '../js/lectores/indice.js';

const JUGADO = 3661n * 10_000_000n;
const CREACION = (BigInt(Date.UTC(2020, 0, 1)) * 10000n) + 621355968000000000n | (1n << 62n);

function mundoDe(opciones) {
  const armado = escribirMundo(opciones);
  return decodificarBinario({
    nombre: opciones?.magic === 'xindong' ? 'china.wld' : 'isla.wld',
    bytes: armado.archivo,
    tamano: armado.archivo.length,
    pie: armado.pie,
  });
}

test('un .plr 279 cifrado muestra el personaje y no los nombres de ítem', async () => {
  const plano = escribirPersonaje({
    nombre: 'Ada',
    dificultad: 3,
    jugado: JUGADO,
    vida: 100,
    vidaMax: 400,
    mana: 20,
    manaMax: 200,
    casco: 10,
    prefijoCasco: 2,
    item: { id: 42, cantidad: 3, prefijo: 5, favorito: true },
    buff: { id: 1, ticks: 120 },
    spawns: [{ x: 10, y: 20, id: 7, mundo: 'Cala' }],
    investigacion: [{ nombre: 'IronPickaxe', cantidad: 4 }],
    muertes: 2,
    muertesJugador: 3,
    vagoneta: 2,
    boveda: 1,
    golf: 15,
    pescador: 6,
  });
  assert.equal(plano[24], 3);
  assert.equal(new TextDecoder().decode(plano.subarray(25, 28)), 'Ada');

  const cifrado = await cifrarPersonaje(plano);
  assert.equal(cifrado.byteLength % 16, 0);
  const resultado = await decodificarBinario({ nombre: 'Ada.plr', bytes: cifrado, tamano: cifrado.length });
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.juego, 'terraria');
  assert.equal(resultado.datos.nombre, 'Ada');
  assert.equal(resultado.datos.dificultad, 3);
  assert.equal(resultado.datos.vida, 100);
  assert.equal(resultado.datos.vidaMax, 400);
  assert.equal(resultado.datos.muertes, 2);
  assert.equal(resultado.datos.muertesJugador, 3);
  assert.equal(resultado.datos.buffs.length, 44);
  assert.equal(resultado.datos.spawns[0].mundo, 'Cala');
  assert.equal(resultado.datos.investigacion[0].nombre, 'IronPickaxe');
  assert.equal(resultado.datos.vagoneta, 2);
  assert.equal(resultado.datos.bovedaInfo, 1);
  assert.equal(resultado.datos.loadouts.indice, 0);
  assert.equal(resultado.datos.mochila[0].id, 42);
  assert.equal(resultado.datos.mochila[0].favorito, true);
  assert.equal(resultado.datos.equipo[0].id, 10);
  assert.equal(resultado.datos.sobrante, 0);

  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.match(html, /viaje/);
  assert.match(html, /1 h/);
  assert.match(html, /ítem 42/);
  assert.match(html, /IronPickaxe/);
  assert.equal(html.includes('Iron Pickaxe'), false);
  assert.match(html, /2 s/);
});

test('un personaje 225 no lee las muertes ni 44 buffs', () => {
  const plano = escribirPersonaje({
    release: 225,
    spawns: [{ x: 3, y: 4, id: 1, mundo: 'Cala' }],
    buff: { id: 8, ticks: 60 },
    investigacion: [{ nombre: 'Wood', cantidad: 1 }],
  });
  const resultado = leerPersonaje(plano);
  assert.equal(resultado.ok, true, resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.spawns[0].mundo, 'Cala');
  assert.equal(resultado.datos.muertes, null);
  assert.equal(resultado.datos.buffs.length, 22);
  assert.equal(resultado.datos.buffs[0].id, 8);
  assert.equal(resultado.datos.loadouts, null);
  assert.equal(resultado.datos.vagoneta, null);
  assert.equal(resultado.datos.antorchas, null);
  assert.equal(resultado.datos.investigacion[0].nombre, 'Wood');
  assert.equal(resultado.datos.sobrante, 0);
});

test('un .wld 279 cae en el puntero y no lee bloques', async () => {
  const armado = escribirMundo({
    nombre: 'Isla',
    semilla: 'abc',
    modo: 1,
    ancho: 4200,
    alto: 1200,
    carmesi: true,
    duro: true,
    ojo: true,
    deerclops: true,
    relojLunar: 9,
    anglers: ['a'.repeat(130)],
    creacion: CREACION,
    favorito: 1n,
  });
  assert.equal(armado.archivo[72], 4);
  assert.equal(new TextDecoder().decode(armado.archivo.subarray(73, 77)), 'Isla');

  const resultado = await mundoDe({
    nombre: 'Isla',
    semilla: 'abc',
    modo: 1,
    ancho: 4200,
    alto: 1200,
    carmesi: true,
    duro: true,
    ojo: true,
    deerclops: true,
    relojLunar: 9,
    anglers: ['a'.repeat(130)],
    creacion: CREACION,
    favorito: 1n,
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.cabeceraOk, true, resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.desconocidos, 0);
  assert.equal(resultado.datos.nombre, 'Isla');
  assert.equal(resultado.datos.semilla, 'abc');
  assert.equal(resultado.datos.ancho, 4200);
  assert.equal(resultado.datos.alto, 1200);
  assert.equal(resultado.datos.modo, 1);
  assert.equal(resultado.datos.carmesi, true);
  assert.equal(resultado.datos.duro, true);
  assert.equal(resultado.datos.jefes.ojo, true);
  assert.equal(resultado.datos.jefes.deerclops, true);
  assert.equal(resultado.datos.relojLunar, 9);
  assert.equal(resultado.datos.angler[0].length, 130);
  assert.equal(resultado.datos.ultimo, null);
  assert.equal(resultado.datos.manifest, null);
  assert.equal(resultado.datos.pie.coincide, true);
  assert.equal(resultado.datos.secciones[1].bytes, 0);
  assert.equal(resultado.datos.cofres.length, 0);
  assert.equal(resultado.datos.carteles.length, 0);
  assert.equal(resultado.datos.npcs.pueblo.length, 0);
  assert.equal(resultado.datos.casas.length, 0);
  assert.equal(resultado.datos.bestiario.muertes.length, 0);
  assert.match(resultado.version, /1\.4\.4\.9/);

  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.match(html, /Isla/);
  assert.match(html, /chico/);
  assert.match(html, /experto/);
  assert.match(html, /carmesí/);
  assert.match(html, /Deerclops/);
  assert.match(html, /no los leímos/);
  assert.match(html, /2020/);

  const archivo = armarArchivo(resultado, 'texto', { ahora: new Date('2026-12-10T00:00:00Z') });
  assert.match(archivo.contenido, /Isla/);
  assert.match(archivo.nombre, /Isla/);
  assert.equal(archivo.contenido.includes('<script'), false);
});

test('un mundo con cofres y bestiario muestra el contenido y el nombre interno', async () => {
  const resultado = await mundoDe({
    nombre: 'Isla',
    cofres: [
      {
        x: 100,
        y: 200,
        nombre: 'Menas',
        items: [{ ranura: 0, id: 11, cantidad: 50, prefijo: 0 }, { ranura: 3, id: 1, cantidad: 1, prefijo: 4 }],
      },
      { x: 8, y: 9, nombre: '', items: [] },
    ],
    bestiario: {
      muertes: [{ nombre: 'BlueSlime', cantidad: 12 }],
      vistos: ['BlueSlime', 'Guide'],
      hablados: ['Guide'],
    },
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.cofres.length, 2);
  assert.equal(resultado.datos.cofres[0].nombre, 'Menas');
  assert.equal(resultado.datos.cofres[0].x, 100);
  assert.equal(resultado.datos.cofres[0].items[0].id, 11);
  assert.equal(resultado.datos.cofres[0].items[0].cantidad, 50);
  assert.equal(resultado.datos.cofres[0].items[1].ranura, 3);
  assert.equal(resultado.datos.cofres[0].items[1].prefijo, 4);
  assert.equal(resultado.datos.cofres[1].items.length, 0);
  assert.equal(resultado.datos.bestiario.muertes[0].nombre, 'BlueSlime');
  assert.equal(resultado.datos.bestiario.muertes[0].cantidad, 12);
  assert.deepEqual(resultado.datos.bestiario.vistos, ['BlueSlime', 'Guide']);
  assert.deepEqual(resultado.datos.bestiario.hablados, ['Guide']);

  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.match(html, /Menas/);
  assert.match(html, /ítem 11/);
  assert.match(html, /BlueSlime/);
  assert.match(html, /Guide/);
  assert.equal(html.includes('Blue Slime'), false);

  const archivo = armarArchivo(resultado, 'json', { ahora: new Date('2026-12-24T00:00:00Z') });
  assert.match(archivo.contenido, /BlueSlime/);
  assert.match(archivo.contenido, /Menas/);
});

test('la cabecera sola, con los rangos de las secciones chicas, abre el contenido', async () => {
  const armado = escribirMundo({
    nombre: 'Isla',
    tiles: new Uint8Array(24),
    cofres: [{ x: 100, y: 200, nombre: 'Menas', items: [{ ranura: 0, id: 11, cantidad: 50, prefijo: 0 }] }],
    carteles: [{ texto: 'Cuidado', x: 12, y: 34 }],
    npcs: {
      shimmer: [22],
      pueblo: [{ id: 22, nombre: 'Andrew', x: 100.5, y: 200.25, casaX: 10, casaY: 20, variacion: 1 }],
      sueltos: [{ id: 46, x: 8, y: 9 }],
    },
    casas: [{ id: 22, x: 10, y: 20 }],
    bestiario: {
      muertes: [{ nombre: 'BlueSlime', cantidad: 12 }],
      vistos: ['Guide'],
      hablados: ['Guide'],
    },
  });
  const plan = planArchivo('isla.wld', armado.archivo.length, armado.archivo.subarray(0, Math.min(4096, armado.archivo.length)));
  assert.equal(plan.modo, 'mundo');
  assert.equal(plan.hasta, armado.hasta);
  assert.ok(plan.rangos.cofres);
  assert.ok(plan.rangos.carteles);
  assert.ok(plan.rangos.npcs);
  assert.ok(plan.rangos.casas);
  assert.ok(plan.rangos.bestiario);

  const resultado = await decodificarBinario({
    nombre: 'isla.wld',
    bytes: armado.archivo.subarray(0, plan.hasta),
    tamano: armado.archivo.length,
    pie: armado.pie,
    rangos: {
      cofres: armado.archivo.subarray(plan.rangos.cofres.desde, plan.rangos.cofres.hasta),
      carteles: armado.archivo.subarray(plan.rangos.carteles.desde, plan.rangos.carteles.hasta),
      npcs: armado.archivo.subarray(plan.rangos.npcs.desde, plan.rangos.npcs.hasta),
      casas: armado.archivo.subarray(plan.rangos.casas.desde, plan.rangos.casas.hasta),
      bestiario: armado.archivo.subarray(plan.rangos.bestiario.desde, plan.rangos.bestiario.hasta),
    },
    omitidos: plan.omitidos,
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.cofres[0].nombre, 'Menas');
  assert.equal(resultado.datos.cofres[0].items[0].id, 11);
  assert.equal(resultado.datos.carteles[0].texto, 'Cuidado');
  assert.equal(resultado.datos.npcs.pueblo[0].nombre, 'Andrew');
  assert.equal(resultado.datos.casas[0].id, 22);
  assert.equal(resultado.datos.bestiario.muertes[0].nombre, 'BlueSlime');
  assert.deepEqual(resultado.datos.bestiario.hablados, ['Guide']);

  const sinRangos = await decodificarBinario({
    nombre: 'isla.wld',
    bytes: armado.archivo.subarray(0, plan.hasta),
    tamano: armado.archivo.length,
    pie: armado.pie,
  });
  assert.equal(sinRangos.ok, true, sinRangos.error);
  assert.equal(sinRangos.datos.cofres, null);
  assert.equal(sinRangos.datos.carteles, null);
  assert.equal(sinRangos.datos.npcs, null);
  assert.equal(sinRangos.datos.casas, null);
  assert.equal(sinRangos.datos.bestiario, null);
  assert.ok(sinRangos.advertencias.some((aviso) => aviso.includes('cofres')));
  assert.ok(sinRangos.advertencias.some((aviso) => aviso.includes('carteles')));
});

test('un mundo 315 lee las ranuras por cofre, no el Int16 compartido', async () => {
  const resultado = await mundoDe({
    release: 315,
    manifest: 'fin',
    cofres: [{ x: 1, y: 2, nombre: 'Viaje', ranuras: 40, items: [{ ranura: 1, id: 22, cantidad: 3, prefijo: 1 }] }],
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.cabeceraOk, true, resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.cofres[0].ranuras, 40);
  assert.equal(resultado.datos.cofres[0].items[0].id, 22);
  assert.equal(resultado.datos.cofres[0].items[0].ranura, 1);
});

test('un mundo 315 trae manifest y el 329 trae NoSpiders', async () => {
  const v315 = await mundoDe({
    release: 315,
    manifest: 'hola',
    infectada: true,
    meteoros: 3,
    monedas: 4,
    mazmorrasDobles: true,
    ultimo: CREACION,
  });
  assert.equal(v315.ok, true, v315.error || v315.advertencias.join(' | '));
  assert.equal(v315.datos.cabeceraOk, true, v315.advertencias.join(' | '));
  assert.equal(v315.datos.manifest, 'hola');
  assert.equal(v315.datos.semillas.infectada, true);
  assert.equal(v315.datos.meteoros, 3);
  assert.equal(v315.datos.monedas, 4);
  assert.equal(v315.datos.semillas.mazmorrasDobles, true);
  assert.equal(v315.datos.semillas.noSpiders, undefined);
  assert.equal(v315.datos.desconocidos, 0);
  assert.equal(v315.advertencias.some((aviso) => aviso.includes('318')), false);

  const v329 = await mundoDe({
    release: 329,
    manifest: 'fin',
    noSpiders: true,
  });
  assert.equal(v329.ok, true, v329.error || v329.advertencias.join(' | '));
  assert.equal(v329.datos.cabeceraOk, true, v329.advertencias.join(' | '));
  assert.equal(v329.datos.manifest, 'fin');
  assert.equal(v329.datos.semillas.noSpiders, true);
  assert.match(v329.version, /1\.4\.6/);
  assert.ok(v329.advertencias.some((aviso) => aviso.includes('318')));

  const v325 = await mundoDe({ release: 325, manifest: 'medio' });
  assert.equal(v325.ok, true, v325.error || v325.advertencias.join(' | '));
  assert.equal(v325.datos.cabeceraOk, true, v325.advertencias.join(' | '));
  assert.match(v325.version, /1\.4\.5\.7/);
  assert.equal(v325.datos.semillas.noSpiders, undefined);
  assert.ok(v325.advertencias.some((aviso) => aviso.includes('318')));
});

test('un subarray lee el entero en el mismo lugar que el byte', () => {
  const buf = new Uint8Array(16);
  new DataView(buf.buffer).setInt32(8, 16909060, true);
  buf[12] = 0x41;
  const c = new Cursor(buf.subarray(8, 13));
  assert.equal(c.i32(), 16909060);
  assert.equal(c.u8(), 0x41);
  assert.equal(c.corte, null);
});

test('xindong se lee como mundo y un 1.2 no se abre', async () => {
  const china = await mundoDe({ magic: 'xindong', nombre: 'Sur' });
  assert.equal(china.ok, true, china.error);
  assert.equal(china.datos.nombre, 'Sur');
  assert.ok(china.advertencias.some((aviso) => aviso.includes('xindong')));

  const viejo = await decodificarBinario({
    nombre: 'viejo.wld',
    bytes: Uint8Array.of(102, 0, 0, 0),
    tamano: 4,
  });
  assert.equal(viejo.ok, false);
  assert.match(viejo.error, /1\.2/);

  const unoTres = escribirMundo({ release: 146, nombre: 'Media' });
  const resultado = await decodificarBinario({
    nombre: 'media.wld',
    bytes: unoTres.archivo.subarray(0, 32),
    tamano: unoTres.archivo.length,
  });
  assert.equal(resultado.ok, false);
  assert.match(resultado.error, /anterior a la 1\.4/);
});

test('un mundo con carteles, NPCs y casas muestra el texto y el id', async () => {
  const resultado = await mundoDe({
    nombre: 'Isla',
    carteles: [
      { texto: 'Entrada', x: 40, y: 50 },
      { texto: '', x: 1, y: 2 },
    ],
    npcs: {
      shimmer: [17],
      pueblo: [{
        id: 17,
        nombre: 'Andrew',
        x: 640.5,
        y: 320.25,
        sinCasa: false,
        casaX: 40,
        casaY: 50,
        variacion: 0,
      }],
      sueltos: [{ id: 46, x: 12, y: 34 }],
    },
    casas: [{ id: 17, x: 40, y: 50 }],
  });
  assert.equal(resultado.ok, true, resultado.error || resultado.advertencias.join(' | '));
  assert.equal(resultado.datos.carteles.length, 2);
  assert.equal(resultado.datos.carteles[0].texto, 'Entrada');
  assert.equal(resultado.datos.carteles[0].x, 40);
  assert.equal(resultado.datos.carteles[1].texto, '');
  assert.equal(resultado.datos.npcs.pueblo[0].id, 17);
  assert.equal(resultado.datos.npcs.pueblo[0].nombre, 'Andrew');
  assert.equal(resultado.datos.npcs.pueblo[0].casaX, 40);
  assert.equal(resultado.datos.npcs.pueblo[0].variacion, 0);
  assert.equal(resultado.datos.npcs.sueltos[0].id, 46);
  assert.deepEqual(resultado.datos.npcs.shimmer, [17]);
  assert.equal(resultado.datos.casas[0].id, 17);
  assert.equal(resultado.datos.casas[0].x, 40);

  const html = renderizarPaneles(resultado.paneles, (n) => String(n));
  assert.match(html, /Entrada/);
  assert.match(html, /Andrew/);
  assert.match(html, /Carteles/);
  assert.match(html, /NPCs del mundo/);
  assert.match(html, /Casas/);
  assert.equal(html.includes('Merchant'), false);

  const archivo = armarArchivo(resultado, 'json', { ahora: new Date('2026-12-31T00:00:00Z') });
  assert.match(archivo.contenido, /Entrada/);
  assert.match(archivo.contenido, /Andrew/);
});

test('un mundo 315 lee homelessDespawn y un 225 no pide la lista de shimmer', async () => {
  const v315 = await mundoDe({
    release: 315,
    manifest: 'fin',
    npcs: {
      shimmer: [22],
      pueblo: [{ id: 22, nombre: 'Guía', x: 1, y: 2, casaX: 3, casaY: 4, variacion: 1, despawn: true }],
    },
    carteles: [{ texto: 'Hola', x: 5, y: 6 }],
    casas: [{ id: 22, x: 3, y: 4 }],
  });
  assert.equal(v315.ok, true, v315.error || v315.advertencias.join(' | '));
  assert.equal(v315.datos.npcs.pueblo[0].despawn, true);
  assert.equal(v315.datos.npcs.pueblo[0].variacion, 1);
  assert.deepEqual(v315.datos.npcs.shimmer, [22]);

  const v225 = await mundoDe({
    release: 225,
    npcs: {
      pueblo: [{ id: 17, nombre: 'Viejo', x: 8, y: 9, casaX: 1, casaY: 2, variacion: 0 }],
      sueltos: [{ id: 46, x: 3, y: 4 }],
    },
  });
  assert.equal(v225.ok, true, v225.error || v225.advertencias.join(' | '));
  assert.equal(v225.datos.cabeceraOk, true, v225.advertencias.join(' | '));
  assert.deepEqual(v225.datos.npcs.shimmer, []);
  assert.equal(v225.datos.npcs.pueblo[0].nombre, 'Viejo');
  assert.equal(v225.datos.npcs.pueblo[0].despawn, null);
  assert.equal(v225.datos.npcs.sueltos[0].id, 46);

  const sinVariacion = await mundoDe({
    npcs: {
      pueblo: [
        { id: 17, nombre: 'Uno', x: 1, y: 2, casaX: 3, casaY: 4, bitsVariacion: 0 },
        { id: 18, nombre: 'Dos', x: 5, y: 6, casaX: 7, casaY: 8, variacion: 2 },
      ],
    },
  });
  assert.equal(sinVariacion.ok, true, sinVariacion.error || sinVariacion.advertencias.join(' | '));
  assert.equal(sinVariacion.datos.npcs.pueblo[0].variacion, null);
  assert.equal(sinVariacion.datos.npcs.pueblo[1].nombre, 'Dos');
  assert.equal(sinVariacion.datos.npcs.pueblo[1].variacion, 2);
});

test('el plan de un mundo grande pide la cabecera, los cofres, el bestiario y un pedazo del pie', () => {
  const punteros = [
    72,
    5000,
    60_000_000,
    60_010_000,
    60_011_000,
    60_012_000,
    60_013_000,
    60_014_000,
    60_020_000,
    60_021_000,
    70_000_000,
  ];
  const e = new Uint8Array(80);
  const vista = new DataView(e.buffer);
  vista.setInt32(0, 279, true);
  e.set(new TextEncoder().encode('relogic'), 4);
  e[11] = 2;
  vista.setInt16(24, 11, true);
  punteros.forEach((puntero, indice) => vista.setInt32(26 + indice * 4, puntero, true));
  const plan = planArchivo('grande.wld', 80_000_000, e);
  assert.equal(plan.modo, 'mundo');
  assert.equal(plan.hasta, 5000);
  assert.equal(plan.pie.desde, 70_000_000);
  assert.equal(plan.pie.hasta - plan.pie.desde, 4096);
  assert.equal(plan.rangos.cofres.desde, 60_000_000);
  assert.equal(plan.rangos.cofres.hasta, 60_010_000);
  assert.equal(plan.rangos.carteles.desde, 60_010_000);
  assert.equal(plan.rangos.carteles.hasta, 60_011_000);
  assert.equal(plan.rangos.npcs.desde, 60_011_000);
  assert.equal(plan.rangos.npcs.hasta, 60_012_000);
  assert.equal(plan.rangos.casas.desde, 60_014_000);
  assert.equal(plan.rangos.casas.hasta, 60_020_000);
  assert.equal(plan.rangos.bestiario.desde, 60_020_000);
  assert.equal(plan.rangos.bestiario.hasta, 60_021_000);
  assert.equal(plan.hasta < plan.rangos.cofres.desde, true);

  const enorme = new Uint8Array(e);
  new DataView(enorme.buffer).setInt32(30, 2_000_000_000, true);
  const rechazado = planArchivo('enorme.wld', 3_000_000_000, enorme);
  assert.equal(rechazado.modo, 'error');
  assert.equal(rechazado.hasta, undefined);
});
