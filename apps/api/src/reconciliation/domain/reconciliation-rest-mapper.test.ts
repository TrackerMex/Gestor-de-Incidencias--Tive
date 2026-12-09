import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TrackerDataPoint } from '@/tive-api/domain/tive-types.ts';
import { mapTrackerReading } from './reconciliation-rest-mapper.ts';

describe('R7 (#24): la lectura api copia la ubicación del punto y guarda el JSON original', () => {
  test('copia latitud, longitud, dirección y método; raw es el original de Tive', () => {
    const original = { deviceId: 'D1', measurementTime: '2026-01-02T03:00:00Z', location: 'Calle 1' };
    const point: TrackerDataPoint = {
      deviceId: 'D1',
      entryTime: '2026-01-02T03:00:00Z',
      latitude: 0,
      longitude: 0,
      locationAddress: 'Calle 1',
      locationMethod: 'gps',
      raw: original,
    };
    const reading = mapTrackerReading(point, 'S1');
    assert.equal(reading?.latitude, 0);
    assert.equal(reading.longitude, 0);
    assert.equal(reading.locationAddress, 'Calle 1');
    assert.equal(reading.locationMethod, 'gps');
    assert.equal(reading.raw, original);
  });

  test('respaldo: sin original (dobles del puerto), raw es el punto mapeado y lo ausente es null', () => {
    const point: TrackerDataPoint = { deviceId: 'D1', entryTime: '2026-01-02T03:00:00Z', temperatureCelsius: 4 };
    const reading = mapTrackerReading(point, 'S1');
    assert.equal(reading?.raw, point);
    assert.equal(reading.latitude, null);
    assert.equal(reading.longitude, null);
    assert.equal(reading.locationAddress, null);
    assert.equal(reading.locationMethod, null);
    assert.equal(reading.temperatureCelsius, 4);
  });

  test('sin deviceId o sin fecha válida sigue siendo null', () => {
    assert.equal(mapTrackerReading({ entryTime: '2026-01-02T03:00:00Z', latitude: 1, longitude: 2 }, 'S1'), null);
    assert.equal(mapTrackerReading({ deviceId: 'D1', entryTime: 'no-fecha', latitude: 1, longitude: 2 }, 'S1'), null);
  });
});
