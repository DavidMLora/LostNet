// HU-08 · Leer el aviso de privacidad al iniciar sesión (SCRUM-25)
// Pareja: Abraham Barrientos Esquivel y Ángel Garza Flores
import { describe, it, expect, beforeEach } from 'vitest';
import { debeMostrarAviso, aceptarAviso } from '../../src/scripts/aviso-privacidad.js';

const memoria = () => {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, String(v)) };
};

describe('HU-08 · aviso de privacidad', () => {
  let storage;
  beforeEach(() => { storage = memoria(); });

  it('CA1: en el primer inicio de sesión se muestra el aviso', () => {
    expect(debeMostrarAviso({ sub: 'u1' }, storage)).toBe(true);
  });

  it('CA2: si ya lo aceptó, entra directo', () => {
    aceptarAviso({ sub: 'u1' }, storage);
    expect(debeMostrarAviso({ sub: 'u1' }, storage)).toBe(false);
  });

  it('la aceptación es por cuenta: otra cuenta sí ve el aviso', () => {
    aceptarAviso({ sub: 'u1' }, storage);
    expect(debeMostrarAviso({ sub: 'u2' }, storage)).toBe(true);
  });
});
