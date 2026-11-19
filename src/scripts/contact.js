// HU-02 · Contactar a quien publicó por WhatsApp (SCRUM-19)
// Pareja 2: Ángel Garza Flores y Abraham Barrientos Esquivel

const DIGITOS_VISIBLES = 4;
const LADA_MEXICO = '52';

/** Deja visibles solo los últimos 4 dígitos (CA1). */
export function enmascararTelefono(telefono) {
  const visibles = telefono.slice(-DIGITOS_VISIBLES);
  return '*'.repeat(telefono.length - DIGITOS_VISIBLES) + visibles;
}

/** Enlace de WhatsApp con un mensaje que menciona el reporte (CA1). */
export function enlaceWhatsApp(telefono, reporte) {
  const mensaje = `Hola, te escribo por tu reporte "${reporte.title}" en LostNet.`;
  return `https://wa.me/${LADA_MEXICO}${telefono}?text=${encodeURIComponent(mensaje)}`;
}

/** El botón aparece solo si hay teléfono y quien mira no es el autor (CA2 y CA3). */
export function puedeContactar(reporte, usuario) {
  return Boolean(reporte.has_phone) && reporte.user_id !== usuario.id;
}
