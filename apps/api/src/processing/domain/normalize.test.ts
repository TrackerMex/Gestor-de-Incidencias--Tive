import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAlert, normalizeReading } from './normalize.ts';
import { WorkerError } from './worker-error.ts';
import type { RawEvent } from './worker-event.ts';

const receivedAt = new Date('2026-12-07T12:00:00.000Z');

const rawEvent = (payload: unknown): RawEvent => ({
  id: 7,
  receiptId: '11111111-2222-3333-4444-555555555555',
  receivedAt,
  source: 'webhook',
  payload,
  attempts: 0,
});

const trackerPayload = () => ({
  EntityName: 'Tracker X',
  DeviceId: 'D-1',
  EntryTimeEpoch: 1700000000000,
  EntryTimeUtc: '2023-11-14 22:13:20.0000000',
  ShipmentId: 'S-9',
  Temperature: { Celsius: 21.5, Fahrenheit: 70.7 },
  Humidity: { Percentage: 55 },
  Pressure: { Psi: 14.7, Atmospheric: 1 },
  Light: { Lux: 300 },
  Battery: { Percentage: 87, IsCharging: true },
  Location: { Latitude: 40.1, Longitude: -3.7, FormattedAddress: 'Madrid', LocationMethod: 'GPS' },
  Cellular: { SignalStrength: 'buena', Dbm: -70 },
  Accelerometer: { G: 1, X: 0, Y: 0, Z: 1 },
  ProbeTemperature: { Celsius: 22 },
  MinLight: { Lux: null },
});

describe('R3: normaliza lecturas con mapeo, fallbacks e id de dispositivo', () => {
  test('mapea telemetría, ignora lo desconocido y conserva raw íntegro', () => {
    const payload = trackerPayload();
    const reading = normalizeReading(rawEvent(payload));
    assert.equal(reading.deviceId, 'D-1');
    assert.equal(reading.entryTime.toISOString(), '2023-11-14T22:13:20.000Z');
    assert.equal(reading.shipmentId, 'S-9');
    assert.equal(reading.source, 'webhook');
    assert.equal(reading.temperatureCelsius, 21.5);
    assert.equal(reading.humidityPercent, 55);
    assert.equal(reading.pressurePsi, 14.7);
    assert.equal(reading.lightLux, 300);
    assert.equal(reading.batteryPercent, 87);
    assert.equal(reading.isCharging, true);
    assert.equal(reading.latitude, 40.1);
    assert.equal(reading.locationAddress, 'Madrid');
    assert.deepEqual(reading.raw, payload);
  });

  test('faltantes quedan en null y shipment ausente es null', () => {
    const reading = normalizeReading(rawEvent({ DeviceId: 'D-2', EntryTimeEpoch: 1700000000000 }));
    assert.equal(reading.shipmentId, null);
    assert.equal(reading.temperatureCelsius, null);
    assert.equal(reading.isCharging, null);
    assert.equal(reading.latitude, null);
  });

  test('entry_time: EntryTimeEpoch, si no EntryTimeUtc, si no received_at', () => {
    const byUtc = normalizeReading(rawEvent({ DeviceId: 'D-3', EntryTimeUtc: '2026-12-01T10:00:00' }));
    assert.equal(byUtc.entryTime.toISOString(), '2026-12-01T10:00:00.000Z');
    const byReceived = normalizeReading(rawEvent({ DeviceId: 'D-4' }));
    assert.deepEqual(byReceived.entryTime, receivedAt);
  });

  test('sin DeviceId lanza error permanente de validación', () => {
    for (const payload of [{ EntryTimeEpoch: 1 }, { DeviceId: '' }, { DeviceId: 7 }]) {
      assert.throws(
        () => normalizeReading(rawEvent(payload)),
        (error: unknown) => {
          assert.ok(error instanceof WorkerError);
          assert.equal(error.reason, 'missing-device-id');
          return true;
        },
      );
    }
  });
});

const alertPayload = (overrides: Record<string, unknown> = {}) => ({
  AlertDate: '2026-12-01T11:00:00Z',
  RealDate: '2026-12-01T10:00:00Z',
  AlertName: 'Temperatura alta',
  AlertType: 'temperature',
  DeviceId: 'D-9',
  ShipmentId: 'S-9',
  Alert: {
    AlertId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    IsClosed: false,
    DeviceId: 'D-9',
    ShipmentId: null,
    AlertType: 'temperature',
    ...overrides,
  },
});

describe('R4: normaliza alertas con identidad (alert_id, is_closed)', () => {
  test('mapea identidad, ocurrido y tipo con fallbacks', () => {
    const alert = normalizeAlert(rawEvent(alertPayload()));
    assert.equal(alert.alertId, 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    assert.equal(alert.isClosed, false);
    assert.equal(alert.deviceId, 'D-9');
    assert.equal(alert.shipmentId, 'S-9');
    assert.equal(alert.occurredAt?.toISOString(), '2026-12-01T10:00:00.000Z');
    assert.equal(alert.alertType, 'temperature');
    assert.equal(alert.source, 'webhook');
  });

  test('occurred_at: RealDate, si no AlertDate, si no received_at', () => {
    const noReal = alertPayload();
    delete (noReal as Record<string, unknown>)['RealDate'];
    assert.equal(normalizeAlert(rawEvent(noReal)).occurredAt?.toISOString(), '2026-12-01T11:00:00.000Z');
    const noDates = alertPayload();
    delete (noDates as Record<string, unknown>)['RealDate'];
    delete (noDates as Record<string, unknown>)['AlertDate'];
    assert.deepEqual(normalizeAlert(rawEvent(noDates)).occurredAt, receivedAt);
  });

  test('deviceId cae a DeviceId de nivel superior; sin ambos es error', () => {
    const top = alertPayload({ DeviceId: undefined });
    delete (top.Alert as Record<string, unknown>)['DeviceId'];
    const alert = normalizeAlert(rawEvent({ ...top, DeviceId: 'D-top' }));
    assert.equal(alert.deviceId, 'D-top');
    delete (top as Record<string, unknown>)['DeviceId'];
    assert.throws(
      () => normalizeAlert(rawEvent(top)),
      (error: unknown) => {
        assert.ok(error instanceof WorkerError);
        assert.equal(error.reason, 'missing-device-id');
        return true;
      },
    );
  });

  test('AlertId ausente o IsClosed no booleano son errores permanentes', () => {
    const noId = alertPayload();
    delete (noId.Alert as Record<string, unknown>)['AlertId'];
    assert.throws(
      () => normalizeAlert(rawEvent(noId)),
      (error: unknown) => {
        assert.ok(error instanceof WorkerError && error.reason === 'missing-alert-id');
        return true;
      },
    );
    for (const isClosed of [undefined, 'no', 1, null]) {
      const bad = alertPayload({ IsClosed: isClosed });
      assert.throws(
        () => normalizeAlert(rawEvent(bad)),
        (error: unknown) => {
          assert.ok(error instanceof WorkerError && error.reason === 'invalid-is-closed');
          return true;
        },
      );
    }
  });
});

describe('R12: desconocidos se ignoran, faltantes son null y raw queda íntegro', () => {
  test('bloques de contenedor/vía aérea y nulos no llegan a columnas', () => {
    const payload = {
      DeviceId: 'D-7',
      EntryTimeEpoch: 1700000000000,
      Container: { ContainerId: 'C-1', Seals: ['a', 'b'] },
      AirTransport: { FlightNumber: 'XX123' },
      Mystery: null,
      Temperature: null,
    };
    const reading = normalizeReading(rawEvent(payload));
    assert.equal(reading.temperatureCelsius, null);
    assert.deepEqual(reading.raw, payload);
    assert.ok(!('Container' in (reading as unknown as Record<string, unknown>)));
  });
});
