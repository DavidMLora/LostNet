export function puedeMarcarRecuperado(reporte, usuario) {
    return reporte.user_id === usuario.id && reporte.status === 'ACTIVO';
}

export async function confirmarRecuperacion(reporte, usuario, { baseUrl, confirmar }) {
    if (!confirmar()) return reporte;
    const res = await fetch(baseUrl + '/reportes/' + reporte.id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'RECUPERADO', user_id: usuario.id }),
    });
    return { ...reporte, ...(await res.json()) };
}

export function ocultarRecuperados(reportes) {
    return reportes.filter((r) => r.status !== 'RECUPERADO');
}