// HU-01 · Ver el detalle completo de un reporte (SCRUM-18)
// Pareja 1: David Menchaca Lora y Luis Humberto Ramírez Gutiérrez

export const FOTO_GENERICA = '/img/sin-foto.svg';
export const MENSAJE_NO_DISPONIBLE = 'Este reporte ya no está disponible';
export const VIGENCIA_DIAS = 10;

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const TIPOS = { LOST: 'Perdido', FOUND: 'Encontrado' };

/** Devuelve el reporte con ese id o null si no está (CA3). */
export function buscarReporte(reportes, id) {
  return reportes.find((reporte) => reporte.id === id) ?? null;
}

/** Días que le quedan al reporte antes de vencer. */
export function diasRestantes(creadoEn, hoy = new Date()) {
  const diasTranscurridos = Math.floor((hoy - new Date(creadoEn)) / MS_POR_DIA);
  return VIGENCIA_DIAS - diasTranscurridos;
}

/** Arma lo que muestra la pantalla de detalle (CA1, CA2 y CA3). */
export function armarDetalle(reporte, hoy = new Date()) {
  const dias = reporte ? diasRestantes(reporte.created_at, hoy) : 0;
  if (!reporte || dias <= 0) {
    return { disponible: false, mensaje: MENSAJE_NO_DISPONIBLE };
  }
  return {
    disponible: true,
    titulo: reporte.title,
    descripcion: reporte.description,
    categoria: reporte.category,
    tipo: TIPOS[reporte.type] ?? 'Perdido',
    foto: reporte.photo_url || FOTO_GENERICA,
    fecha: reporte.created_at,
    diasRestantes: dias,
    lat: reporte.lat,
    lon: reporte.lon,
  };
}
