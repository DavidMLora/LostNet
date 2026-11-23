// HU-03 · Confirmar que recuperé mi objeto (SCRUM-20) · Tarea T3.2
// Pareja 2: Abraham Barrientos Esquivel y Ángel Garza Flores (con Miguel Valdivia, responsable de HU-03)
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { puedeMarcarRecuperado, confirmarRecuperacion, ocultarRecuperados } from '../../src/scripts/recovery.js';

const API = 'https://lostnet.test/api';
const peticiones = [];
const server = setupServer(
  // Endpoint a confirmar con el backend (tarea T3.1): PUT /reportes/{id} con el nuevo estado
  http.put(`${API}/reportes/:id`, async ({ params, request }) => {
    const body = await request.json();
    peticiones.push({ id: params.id, ...body });
    if (body.user_id !== 'u1') return HttpResponse.json({ error: 'No es tu reporte' }, { status: 403 });
    return HttpResponse.json({ id: params.id, status: body.status });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { server.resetHandlers(); peticiones.length = 0; });
afterAll(() => server.close());

const propio = { id: 'r1', user_id: 'u1', status: 'ACTIVO' };
const ajeno = { id: 'r2', user_id: 'u2', status: 'ACTIVO' };

describe('HU-03 · confirmar recuperación', () => {
  // Ciclo 1 · CA1 · Conductor: Abraham · Copiloto: Ángel
  it('CA1: al confirmar, el reporte pasa a RECUPERADO y deja de mostrarse en el mapa', async () => {
    const resultado = await confirmarRecuperacion(propio, { id: 'u1' }, { baseUrl: API, confirmar: () => true });
    expect(peticiones).toEqual([{ id: 'r1', status: 'RECUPERADO', user_id: 'u1' }]);
    expect(resultado.status).toBe('RECUPERADO');
    expect(ocultarRecuperados([{ ...propio, status: 'RECUPERADO' }, ajeno])).toEqual([ajeno]);
  });

  // Ciclo 2 · CA2 · Conductor: Ángel · Copiloto: Abraham
  it('CA2: la opción no aparece en reportes de otra persona', () => {
    expect(puedeMarcarRecuperado(propio, { id: 'u1' })).toBe(true);
    expect(puedeMarcarRecuperado(ajeno, { id: 'u1' })).toBe(false);
  });

  // Ciclo 3 · CA3 · Conductor: Abraham · Copiloto: Ángel
  it('CA3: si cancela la confirmación, no se envía nada y el reporte sigue activo', async () => {
    const resultado = await confirmarRecuperacion(propio, { id: 'u1' }, { baseUrl: API, confirmar: () => false });
    expect(peticiones).toHaveLength(0);
    expect(resultado.status).toBe('ACTIVO');
  });
});
