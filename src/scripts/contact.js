export function enmascararTelefono(telefono) {
    return '*'.repeat(telefono.length - 4) + telefono.slice(-4);
}

export function enlaceWhatsApp(telefono, reporte) {
    return 'https://wa.me/52' + telefono + '?text=' +
        encodeURIComponent('Hola, te escribo por tu reporte "' + reporte.title + '" en LostNet.');
}

export function puedeContactar(reporte, usuario) {
    return Boolean(reporte.has_phone) && reporte.user_id !== usuario.id;
}