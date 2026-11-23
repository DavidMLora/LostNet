export const FOTO_GENERICA = '/img/sin-foto.svg';
export const MENSAJE_NO_DISPONIBLE = 'Este reporte ya no está disponible';

export function buscarReporte(reportes, id) {
    return reportes.find((r) => r.id === id) ?? null;
}

export function armarDetalle(reporte, hoy) {
    const dias = 10 - Math.floor((hoy - new Date(reporte.created_at)) / 86400000);
    if (dias <= 0) return { disponible: false, mensaje: MENSAJE_NO_DISPONIBLE };
    return {
        titulo: reporte.title, descripcion: reporte.description, categoria: reporte.category,
        tipo: reporte.type === 'FOUND' ? 'Encontrado' : 'Perdido',
        foto: reporte.photo_url || FOTO_GENERICA,
        lat: reporte.lat, lon: reporte.lon, diasRestantes: dias,
    };
}