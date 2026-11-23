// HU-03 · Confirmar que recuperé mi objeto (SCRUM-20)
// Pareja 2: Abraham Barrientos Esquivel y Ángel Garza Flores, con Miguel Sebastián Valdivia Flores

export const ACTIVO = 'ACTIVO';
export const RECUPERADO = 'RECUPERADO';

/** «Lo recuperé» solo aparece en reportes propios y activos (CA2). */
export function puedeMarcarRecuperado(reporte, usuario) {
  return reporte.user_id === usuario.id && reporte.status === ACTIVO;
}

/** Pide confirmación y, si el usuario acepta, cambia el estado en la API (CA1 y CA3). */
export async function confirmarRecuperacion(reporte, usuario, { baseUrl, confirmar }) {
  if (!puedeMarcarRecuperado(reporte, usuario) || !confirmar()) {
    return reporte;
  }
  const respuesta = await fetch(`${baseUrl}/reportes/${reporte.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: RECUPERADO, user_id: usuario.id }),
  });
  if (!respuesta.ok) {
    throw new Error(`No se pudo marcar como recuperado (HTTP ${respuesta.status})`);
  }
  return { ...reporte, ...(await respuesta.json()) };
}

/** Quita del mapa los reportes recuperados (CA1). */
export function ocultarRecuperados(reportes) {
  return reportes.filter((reporte) => reporte.status !== RECUPERADO);
}
