// HU-08 · Leer el aviso de privacidad al iniciar sesión (SCRUM-25)
// Pareja: Abraham Barrientos Esquivel y Ángel Garza Flores

export const VERSION_AVISO = 1;
const clave = (usuario) => `lostnet.aviso.v${VERSION_AVISO}.${usuario.sub}`;

/** El aviso se muestra hasta que esa cuenta lo acepte (CA1 y CA2). */
export function debeMostrarAviso(usuario, storage = globalThis.localStorage) {
  return storage.getItem(clave(usuario)) !== 'aceptado';
}

/** Guarda la aceptación solo para esa cuenta. */
export function aceptarAviso(usuario, storage = globalThis.localStorage) {
  storage.setItem(clave(usuario), 'aceptado');
}
