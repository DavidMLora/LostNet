// HU-02 · Contactar a quien publicó por WhatsApp (SCRUM-19) · Tarea T2.1
// Pareja 2: Abraham Barrientos Esquivel y Ángel Garza Flores
import { describe, it, expect } from 'vitest';
import { enmascararTelefono, enlaceWhatsApp, puedeContactar } from '../../src/scripts/contact.js';

const reporte = { id: 'r1', user_id: 'u1', title: 'Cartera café', phone_masked: '******4567', has_phone: true };

describe('HU-02 · contacto por WhatsApp', () => {
  // Ciclo 1 · CA1 · Conductor: Ángel · Copiloto: Abraham
  it('CA1: el número se ve enmascarado y el enlace abre WhatsApp con un mensaje del reporte', () => {
    expect(enmascararTelefono('4491234567')).toBe('******4567');
    const url = enlaceWhatsApp('4491234567', reporte);
    expect(url.startsWith('https://wa.me/524491234567?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toContain('Cartera café');
  });

  // Ciclo 2 · CA2 · Conductor: Abraham · Copiloto: Ángel
  it('CA2: si el reporte no tiene teléfono, no se ofrece el botón', () => {
    expect(puedeContactar({ ...reporte, has_phone: false }, { id: 'u9' })).toBe(false);
  });

  // Ciclo 3 · CA3 · Conductor: Ángel · Copiloto: Abraham
  it('CA3: el autor no ve el botón para contactarse a sí mismo', () => {
    expect(puedeContactar(reporte, { id: 'u1' })).toBe(false);
    expect(puedeContactar(reporte, { id: 'u9' })).toBe(true);
  });
});
