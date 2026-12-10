// AES-128-CBC del .plr. La clave y el IV son "h3y_gUyZ" en UTF-16LE.
// Web Crypto exige PKCS#7 y lo saca solo. El juego, al guardar, lo escribe así.

import { MENSAJE_NO_PERSONAJE, MENSAJE_PLR_GRANDE } from './mensajes.js';

export const TOPE_PLR = 2 * 1024 * 1024;

export const CLAVE_PLR = new Uint8Array([
  0x68, 0x00, 0x33, 0x00, 0x79, 0x00, 0x5f, 0x00,
  0x67, 0x00, 0x55, 0x00, 0x79, 0x00, 0x5a, 0x00,
]);

let claveCripto = null;

async function clave() {
  if (!claveCripto) {
    claveCripto = await globalThis.crypto.subtle.importKey(
      'raw',
      CLAVE_PLR,
      { name: 'AES-CBC' },
      false,
      ['decrypt'],
    );
  }
  return claveCripto;
}

export async function descifrarPlr(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    return { ok: false, error: MENSAJE_NO_PERSONAJE };
  }
  if (bytes.byteLength > TOPE_PLR) {
    return { ok: false, error: MENSAJE_PLR_GRANDE };
  }
  if (bytes.byteLength % 16 !== 0) {
    return { ok: false, error: MENSAJE_NO_PERSONAJE };
  }
  if (!globalThis.crypto?.subtle) {
    return { ok: false, error: 'Este navegador no deja descifrar el personaje.' };
  }
  try {
    const plano = new Uint8Array(await globalThis.crypto.subtle.decrypt(
      { name: 'AES-CBC', iv: CLAVE_PLR },
      await clave(),
      bytes,
    ));
    return { ok: true, plano };
  } catch {
    return { ok: false, error: MENSAJE_NO_PERSONAJE };
  }
}
