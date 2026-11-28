// HU-04 · Ver solo los reportes a 2.5 km de mí (SCRUM-21)
// Pareja: Luis Humberto Ramírez Gutiérrez y Abraham Barrientos Esquivel
import { describe, it, expect } from 'vitest';
import { distanciaKm, filtrarCercanos } from '../../src/scripts/cercania.js';

const YO = { lat: 21.88, lon: -102.29 };
// 1 grado de latitud ≈ 111.195 km
const alNorte = (km) => ({ lat: YO.lat + km / 111.195, lon: YO.lon });

describe('HU-04 · filtro «Cerca de mí»', () => {
  it('calcula la distancia con Haversine (2.4 km al norte)', () => {
    expect(distanciaKm(YO, alNorte(2.4))).toBeCloseTo(2.4, 1);
  });

  it('CA3: muestra el reporte a 2.4 km y oculta el de 2.6 km', () => {
    const reportes = [
      { id: 'cerca', ...alNorte(2.4) },
      { id: 'lejos', ...alNorte(2.6) },
    ];
    expect(filtrarCercanos(reportes, YO).map((r) => r.id)).toEqual(['cerca']);
  });

  it('CA2: sin permiso de ubicación el mapa sigue mostrando todos los reportes', () => {
    const reportes = [{ id: 'a', ...alNorte(1) }, { id: 'b', ...alNorte(9) }];
    expect(filtrarCercanos(reportes, null)).toEqual(reportes);
  });
});
