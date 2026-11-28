// HU-03 · Confirmar que recuperé mi objeto (SCRUM-20)
// El servidor todavía no acepta el estado RECUPERADO (bloqueo B2), así que la
// recuperación se guarda en el navegador de quien publicó el reporte.

const clave = (usuario) => `lostnet.recuperados.${usuario.sub}`;

function leer(usuario, storage) {
  try {
    const lista = JSON.parse(storage.getItem(clave(usuario)) ?? '[]');
    return Array.isArray(lista) ? lista.map(String) : [];
  } catch {
    return [];
  }
}

/** Ids que esta cuenta marcó como recuperados. */
export function idsRecuperados(usuario, storage = globalThis.localStorage) {
  if (!usuario?.sub) return new Set();
  return new Set(leer(usuario, storage));
}

/** Guarda la recuperación de un reporte para esta cuenta. */
export function marcarRecuperadoLocal(usuario, id, storage = globalThis.localStorage) {
  if (!usuario?.sub || id == null) return;
  const lista = leer(usuario, storage);
  if (!lista.includes(String(id))) lista.push(String(id));
  storage.setItem(clave(usuario), JSON.stringify(lista));
}

/** Quita del mapa los reportes recuperados en el servidor o en este navegador (CA1). */
export function ocultarRecuperadosLocales(reportes, usuario, storage = globalThis.localStorage) {
  const locales = idsRecuperados(usuario, storage);
  return reportes.filter((r) => r.status !== 'RECUPERADO' && !locales.has(String(r.id)));
}
