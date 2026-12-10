// Nombres de release que cierran con una fila del formato. El resto se muestra
// como número: entre dos filas el juego exacto no está en la tabla.

const EXACTOS = new Map([
  [67, '1.2'],
  [102, '1.2.4.1'],
  [146, '1.3.0.1'],
  [194, '1.3.5.3'],
  [225, '1.4.0.1'],
  [230, '1.4.0.5'],
  [234, '1.4.1.2'],
  [242, '1.4.3'],
  [248, '1.4.3.6'],
  [269, '1.4.4'],
  [279, '1.4.4.9'],
  [315, '1.4.5.0 a 1.4.5.2'],
  [318, '1.4.5.5'],
  [319, '1.4.5.6'],
  [325, '1.4.5.7'],
  [326, '1.4.5.8'],
  // versions.json de TEdit, mirado el 2026-12-10. Las tres apuntan al 329.
  [329, '1.4.6.0 a 1.4.6.2'],
]);

export const RELEASE_MINIMO = 225;
export const RELEASE_AVISO = 318;
export const RELEASE_MAX = 400;

export function nombreRelease(release) {
  return EXACTOS.get(release) || null;
}

export function versionVisible(release) {
  const nombre = nombreRelease(release);
  return nombre ? `${nombre} (release ${release})` : `release ${release}`;
}

export function esReleasePlausible(release) {
  return Number.isInteger(release) && release >= 1 && release <= RELEASE_MAX;
}
