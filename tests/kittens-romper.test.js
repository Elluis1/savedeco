// Casos hostiles del lector de Kittens Game. Se arman en memoria: no hay fixtures pesados.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { MENSAJE_DANADO, MENSAJE_NO, decodificar, detectar } from '../js/lectores/kittens-game/formato.js';
import { decompressFromBase64 } from '../js/lectores/kittens-game/lz.js';
import { MENSAJE_DESCONOCIDO, decodificarAutomatico } from '../js/nucleo/decodificar.js';
import { renderizarPaneles } from '../js/nucleo/paneles.js';
import '../js/lectores/indice.js';

const fixtureCookie = fs.readFileSync(new URL('./fixtures/luigi-cookieclicker.txt', import.meta.url), 'utf8');

function exigir(entrada) {
  let resultado;
  assert.doesNotThrow(() => {
    resultado = decodificarAutomatico(entrada);
  });
  assert.equal(resultado.ok, false);
  assert.equal(typeof resultado.error, 'string');
  assert.ok(resultado.error.length > 20);
  assert.equal(resultado.error.includes('TypeError'), false);
  assert.equal(resultado.error.includes('SyntaxError'), false);
  return resultado;
}

test('vacío, truncado, corrupto y de otro juego no tiran', () => {
  const base = decodificar(JSON.stringify({
    saveVersion: 15,
    resources: [{ name: 'catnip', value: 1, unlocked: true }],
    village: { kittens: [] },
  }));
  assert.equal(base.ok, true, base.error);
  const mitad = JSON.stringify({ saveVersion: 15, resources: [{ name: 'catnip', value: 1 }], village: {} }).slice(0, 28);

  const entradas = [
    '',
    '   \n\t',
    null,
    undefined,
    'texto que no es una partida',
    '{',
    mitad,
    '{"saveVersion":15,"resources":[',
    'AAAA',
    Buffer.from([0, 1, 2, 255, 254]).toString('latin1'),
  ];
  for (const entrada of entradas) {
    const resultado = exigir(entrada);
    assert.ok(resultado.error.length > 20);
  }

  const danado = decodificar('{"saveVersion":15,"resources":[');
  assert.equal(danado.ok, false);
  assert.equal(danado.error, MENSAJE_DANADO);

  const cookie = decodificarAutomatico(fixtureCookie);
  assert.equal(cookie.ok, true, cookie.error);
  assert.equal(cookie.juego, 'cookie-clicker');
  assert.equal(detectar(fixtureCookie), 0);

  const otroJson = decodificarAutomatico('{"version":"2.0","resources":{}}');
  assert.equal(otroJson.ok, false);
  assert.equal(otroJson.error, MENSAJE_DESCONOCIDO);
  assert.equal(otroJson.juego, undefined);

  const trimps = decodificar(JSON.stringify({ global: { version: 5, stringVersion: '5.10.0' }, resources: { food: { owned: 1 } } }));
  assert.equal(trimps.ok, false);
  assert.equal(trimps.error, MENSAJE_NO);
});

test('un esquema distinto de 15 se avisa y se muestra igual', () => {
  const viejo = decodificar(JSON.stringify({
    saveVersion: 7,
    resources: [{ name: 'catnip', value: 2, unlocked: true }],
    village: { kittens: [] },
  }));
  assert.equal(viejo.ok, true, viejo.error);
  assert.equal(viejo.datos.recursos.visibles[0].valor, 2);
  assert.ok(viejo.advertencias.some((aviso) => aviso.includes('escalón 7')));

  const futuro = decodificar(JSON.stringify({
    saveVersion: 16,
    resources: [{ name: 'catnip', value: 1, unlocked: true }],
  }));
  assert.equal(futuro.ok, true, futuro.error);
  assert.ok(futuro.advertencias.some((aviso) => aviso.includes('más nuevo')));

  const sinVersion = decodificar(JSON.stringify({
    resources: [{ name: 'catnip', value: 1 }],
    village: { kittens: [] },
  }));
  assert.equal(sinVersion.ok, true, sinVersion.error);
  assert.ok(sinVersion.advertencias.some((aviso) => aviso.includes('no trae saveVersion')));
});

test('la población que no cierra se avisa, y un nombre con HTML no entra crudo al panel', () => {
  const resultado = decodificar(JSON.stringify({
    saveVersion: 15,
    resources: [{ name: 'kittens', value: 1, unlocked: true }],
    village: {
      kittens: [
        { name: '<img src=x onerror=alert(1)>', surname: 'Paws', age: 3, isLeader: true },
        { name: 'Otro', surname: 'Dust', age: 4 },
      ],
    },
  }));
  assert.equal(resultado.ok, true, resultado.error);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('no coinciden')));
  const html = renderizarPaneles(resultado.paneles, (valor) => String(valor));
  assert.equal(html.includes('<img'), false);
  assert.ok(html.includes('&lt;img'));
});

test('un save enorme de recursos se recorta y uno de basura no se descomprime', () => {
  const recursos = [];
  for (let i = 0; i < 5_000; i += 1) recursos.push({ name: `recurso${i}`, value: i === 0 ? 1 : 0, unlocked: false });
  const inicio = performance.now();
  const resultado = decodificar(JSON.stringify({ saveVersion: 15, resources: recursos }));
  const ms = performance.now() - inicio;
  assert.equal(resultado.ok, true, resultado.error);
  assert.ok(resultado.datos.recursos.visibles.length <= 400);
  assert.ok(resultado.datos.recursos.visibles.some((fila) => fila.name === 'recurso0'));
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('descarga')));
  assert.ok(ms < 2_000, `tardó ${ms.toFixed(0)} ms`);

  const basura = 'A'.repeat(2_000_000);
  const t0 = performance.now();
  assert.equal(detectar(basura), 0);
  const rechazado = decodificar(basura);
  const t1 = performance.now() - t0;
  assert.equal(rechazado.ok, false);
  assert.ok(t1 < 500, `la basura tardó ${t1.toFixed(0)} ms`);
});

test('miles de gatitos se cuentan todos y el detalle se corta', () => {
  const kittens = [];
  for (let i = 0; i < 4_000; i += 1) {
    kittens.push({ name: `Gato${i}`, surname: 'Paws', age: 1, job: 'farmer', exp: 0.5, isLeader: i === 10 });
  }
  const inicio = performance.now();
  const resultado = decodificar(JSON.stringify({
    saveVersion: 15,
    resources: [{ name: 'kittens', value: 4_000, unlocked: true }],
    village: { kittens, maxKittens: 4_000 },
  }));
  const ms = performance.now() - inicio;
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.datos.gatitosAldea, 4_000);
  assert.equal(resultado.datos.aldea.lider.nombre, 'Gato10');
  assert.ok(resultado.datos.aldea.muestra.length < 4_000);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('4000') || aviso.includes('4.000') || aviso.includes('primeros')));
  assert.ok(ms < 2_000, `tardó ${ms.toFixed(0)} ms`);
  const html = renderizarPaneles(resultado.paneles, (valor) => String(valor));
  assert.ok(html.includes('Gato10'));
  assert.equal(html.includes('Gato3999'), false);
});

test('un Base64 inflado devuelve null antes de armar un string enorme', () => {
  const inicio = performance.now();
  const plano = decompressFromBase64('A'.repeat(200_000));
  const ms = performance.now() - inicio;
  assert.ok(plano == null || plano.length < 6_000_000);
  assert.ok(ms < 2_000, `tardó ${ms.toFixed(0)} ms`);
});

test('un sí/no o un número que no lo es queda marcado y no pasa a cero', () => {
  const resultado = decodificar(JSON.stringify({
    saveVersion: 15,
    resources: [
      { name: 'kittens', value: 'dos', unlocked: 'sí' },
      { name: 'catnip', value: 4, unlocked: true },
    ],
    village: { kittens: [{ name: 'Uno', surname: 'Paws' }] },
    buildings: [{ name: 'field', val: 2, on: 'prendido', stage: 'alto' }],
  }));
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.datos.recursos.visibles[0].unlockedRaro, true);
  assert.equal(resultado.datos.recursos.visibles[0].unlocked, false);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('no es un número') && aviso.includes('no coinciden')));
  assert.equal(resultado.advertencias.some((aviso) => aviso.includes('vale null')), false);
  const html = renderizarPaneles(resultado.paneles, (valor) => String(valor));
  assert.ok(html.includes('no es un sí/no'));
  assert.ok(html.includes('no es un número'));
  assert.equal(html.includes('>prendido<'), false);
});

test('un catálogo que no entra entero avisa el recorte de la descarga', () => {
  const stats = [];
  for (let i = 0; i < 2_500; i += 1) stats.push({ name: `stat${i}`, val: 1 });
  const resultado = decodificar(JSON.stringify({ saveVersion: 15, stats }));
  assert.equal(resultado.ok, true, resultado.error);
  assert.equal(resultado.datos.stats.filas.length, 2_000);
  assert.ok(resultado.advertencias.some((aviso) => aviso.includes('Las estadísticas') && aviso.includes('descarga')));
  const html = renderizarPaneles(resultado.paneles, (valor) => String(valor));
  assert.equal(html.includes('stat2499'), false);
  assert.ok(html.includes('descarga'));
});

test('un objeto vacío y un save mínimo no se confunden', () => {
  assert.equal(detectar('{}'), 0);
  assert.equal(decodificarAutomatico('{}').error, MENSAJE_DESCONOCIDO);
  const minimo = decodificar('{"saveVersion":15}');
  assert.equal(minimo.ok, true, minimo.error);
  assert.equal(minimo.datos.gatitosAldea, null);
  assert.equal(minimo.version, '15');
});
