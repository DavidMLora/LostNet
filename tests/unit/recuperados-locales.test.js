// HU-03 · recuperación guardada en el navegador mientras el servidor no acepta RECUPERADO (B2)
import { describe, it, expect, beforeEach } from 'vitest';
import { idsRecuperados, marcarRecuperadoLocal, ocultarRecuperadosLocales } from '../../src/scripts/recuperados-locales.js';

const memoria = () => {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)) };
};

describe('HU-03 · recuperación local', () => {
  let storage;
  beforeEach(() => { storage = memoria(); });

  it('al marcar un reporte como recuperado deja de verse en el mapa', () => {
    const yo = { sub: 'u1' };
    marcarRecuperadoLocal(yo, 7, storage);
    const visibles = ocultarRecuperadosLocales([{ id: 7, status: 'LOST' }, { id: 8, status: 'LOST' }], yo, storage);
    expect(visibles.map((r) => r.id)).toEqual([8]);
  });

  it('también oculta los que el servidor ya marca como RECUPERADO', () => {
    const visibles = ocultarRecuperadosLocales([{ id: 1, status: 'RECUPERADO' }, { id: 2, status: 'FOUND' }], { sub: 'u1' }, storage);
    expect(visibles.map((r) => r.id)).toEqual([2]);
  });

  it('la recuperación es por cuenta y no se duplica', () => {
    marcarRecuperadoLocal({ sub: 'u1' }, 'a', storage);
    marcarRecuperadoLocal({ sub: 'u1' }, 'a', storage);
    expect([...idsRecuperados({ sub: 'u1' }, storage)]).toEqual(['a']);
    expect(idsRecuperados({ sub: 'u2' }, storage).size).toBe(0);
  });
});
