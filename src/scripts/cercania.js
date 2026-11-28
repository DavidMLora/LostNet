// HU-04 · Ver solo los reportes a 2.5 km de mí (SCRUM-21)
// Pareja: Luis Humberto Ramírez Gutiérrez y Abraham Barrientos Esquivel

export const RADIO_KM = 2.5;
const RADIO_TIERRA_KM = 6371;

const aRadianes = (grados) => (grados * Math.PI) / 180;

/** Distancia en km entre dos puntos { lat, lon } con la fórmula de Haversine. */
export function distanciaKm(origen, destino) {
  const dLat = aRadianes(destino.lat - origen.lat);
  const dLon = aRadianes(destino.lon - origen.lon);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(aRadianes(origen.lat)) * Math.cos(aRadianes(destino.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
}

/** Solo los reportes dentro del radio (CA3); sin ubicación se muestran todos (CA2). */
export function filtrarCercanos(reportes, ubicacion, radioKm = RADIO_KM) {
  if (!ubicacion) return reportes;
  return reportes.filter((reporte) => distanciaKm(ubicacion, reporte) <= radioKm);
}
