// HU-01 · Ver el detalle completo de un reporte (SCRUM-18) · Tarea T1.1
// Pareja 1: David Menchaca Lora y Luis Humberto Ramírez Gutiérrez
import { describe, it, expect } from 'vitest';
import { buscarReporte, armarDetalle, FOTO_GENERICA, MENSAJE_NO_DISPONIBLE } from '../../src/scripts/report-detail.js';

const reportes = [
  { id: 'r1', user_id: 'u1', title: 'Cartera café', description: 'Cartera de piel con credencial',
    category: 'Cartera', type: 'LOST', lat: 21.9135, lon: -102.3150,
    photo_url: 'https://lostnet.test/fotos/r1.jpg', created_at: '2026-11-15T10:00:00Z', status: 'ACTIVO' },
  { id: 'r2', user_id: 'u2', title: 'Llaves', description: 'Llavero azul con tres llaves',
    category: 'Llaves', type: 'FOUND', lat: 21.88, lon: -102.29,
    photo_url: null, created_at: '2026-11-17T10:00:00Z', status: 'ACTIVO' },
];
const HOY = new Date('2026-11-18T10:00:00Z');

describe('HU-01 · detalle del reporte', () => {
  // Ciclo 1 · CA1 · Conductor: David · Copiloto: Luis
  it('CA1: muestra todos los datos del reporte y los días de vigencia restantes', () => {
    const detalle = armarDetalle(buscarReporte(reportes, 'r1'), HOY);
    expect(detalle).toMatchObject({
      titulo: 'Cartera café', descripcion: 'Cartera de piel con credencial',
      categoria: 'Cartera', tipo: 'Perdido', foto: 'https://lostnet.test/fotos/r1.jpg',
      lat: 21.9135, lon: -102.3150,
    });
    expect(detalle.diasRestantes).toBe(7); // vigencia de 10 días, publicado hace 3
  });

  // Ciclo 2 · CA2 · Conductor: Luis · Copiloto: David
  it('CA2: usa la imagen genérica cuando el reporte no tiene foto', () => {
    const detalle = armarDetalle(buscarReporte(reportes, 'r2'), HOY);
    expect(detalle.foto).toBe(FOTO_GENERICA);
    expect(detalle.tipo).toBe('Encontrado');
  });

  // Ciclo 3 · CA3 · Conductor: David · Copiloto: Luis
  it('CA3: si el reporte no existe o venció, devuelve el mensaje de no disponible', () => {
    expect(buscarReporte(reportes, 'no-existe')).toBeNull();
    const vencido = { ...reportes[0], created_at: '2026-11-01T10:00:00Z' };
    expect(armarDetalle(vencido, HOY)).toEqual({ disponible: false, mensaje: MENSAJE_NO_DISPONIBLE });
    expect(MENSAJE_NO_DISPONIBLE).toBe('Este reporte ya no está disponible');
  });
});
