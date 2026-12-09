import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { TiveApiClient } from '@/tive-api/domain/tive-api-client.ts';
import type { ShipmentStatus, TiveAlert } from '@/tive-api/domain/tive-types.ts';
import { GetTiveLive } from './get-tive-live.use-case.ts';

const SHIPMENT = 'muestra-200';
const ALERT = 'muestra-215';

/** Puerto de Tive con el estado y las alertas ya mapeados por el adaptador compartido. */
const lookup = (status: ShipmentStatus, alerts: TiveAlert[] = []) => {
  const calls: string[] = [];
  const boom = (name: string) => (): Promise<never> => {
    calls.push(name);
    return Promise.reject(new Error(`${name} no debe llamarse`));
  };
  const tive: TiveApiClient = {
    listAccounts: boom('listAccounts'),
    listShipments: boom('listShipments'),
    getShipment: boom('getShipment'),
    getShipmentStatus: (id) => {
      calls.push(`getShipmentStatus:${id}`);
      return Promise.resolve(status);
    },
    getShipmentTrackerData: boom('getShipmentTrackerData'),
    getShipmentAlerts: (id) => {
      calls.push(`getShipmentAlerts:${id}`);
      return Promise.resolve(alerts);
    },
    listDevices: boom('listDevices'),
    getDevice: boom('getDevice'),
    getDeviceStatus: boom('getDeviceStatus'),
    getDeviceAlerts: boom('getDeviceAlerts'),
    updateAlertStatus: boom('updateAlertStatus'),
  };
  const useCase = new GetTiveLive({
    tive,
    reader: { find: () => Promise.resolve({ shipmentId: SHIPMENT, alertId: ALERT }) },
    timeoutMs: 8000,
    now: () => Date.parse('2026-12-09T12:00:00Z'),
  });
  return { calls, run: () => useCase.execute('incidencia', 'actor') };
};

const ADDRESS = 'muestra-210, muestra-211, muestra-212, muestra-213';

/** `shipment-status.json` tal como lo expone el cliente (R5). */
const REAL_STATUS: ShipmentStatus = {
  lastUpdatedAt: '2025-11-04T19:19:38Z',
  temperatureCelsius: 20109.5,
  humidityPercent: 20110,
  lightLux: 20111.5,
  currentLocation: { latitude: 10.027, longitude: -20.019, address: ADDRESS },
};

const alertOf = (ids: { shipmentId?: string; publicShipmentId?: string }): TiveAlert => ({
  alertId: ALERT,
  ...ids,
  isClosed: false,
  details: [
    { dateTime: '2025-11-04T16:59:22Z', reasons: ['Created'] },
    { dateTime: '2025-11-04T17:39:39Z', reasons: ['Latest'] },
  ],
});

describe('R18 (#24): «Consultar en Tive» devuelve medidas y ubicación del envío', () => {
  test('con la forma real trae medidas y ubicación, sin tive_no_data ni peticiones adicionales', async () => {
    const { calls, run } = lookup(REAL_STATUS, [alertOf({ shipmentId: 'muestra-216', publicShipmentId: SHIPMENT })]);
    const view = await run();
    assert.deepEqual(view.shipment, {
      lastUpdatedAt: '2025-11-04T19:19:38.000Z',
      temperatureCelsius: 20109.5,
      humidityPercent: 20110,
      pressurePsi: null,
      lightLux: 20111.5,
      location: { latitude: 10.027, longitude: -20.019, address: ADDRESS },
    });
    assert.deepEqual(view.issues, []);
    assert.deepEqual(calls, [`getShipmentStatus:${SHIPMENT}`, `getShipmentAlerts:${SHIPMENT}`]);
  });

  test('un estado con solo ubicación da un shipment no nulo con las medidas a null', async () => {
    const view = await lookup({ currentLocation: { latitude: 0, longitude: 0 } }).run();
    assert.deepEqual(view.shipment, {
      lastUpdatedAt: null,
      temperatureCelsius: null,
      humidityPercent: null,
      pressurePsi: null,
      lightLux: null,
      location: { latitude: 0, longitude: 0, address: null },
    });
    assert.ok(!view.issues.some((issue) => issue.code === 'tive_no_data'));
  });

  test('sin medidas ni ubicación responde tive_no_data como hoy', async () => {
    const view = await lookup({ lastUpdatedAt: '2025-11-04T19:19:38Z', currentLocation: {} }).run();
    assert.equal(view.shipment, null);
    assert.deepEqual(
      view.issues.filter((issue) => issue.part === 'shipment'),
      [{ part: 'shipment', code: 'tive_no_data' }],
    );
  });

  test('coordenadas fuera de rango o incompletas son null; sin coordenadas válidas ni dirección, location es null', async () => {
    const outOfRange = await lookup({
      temperatureCelsius: 4,
      currentLocation: { latitude: 91, longitude: 10, address: 'Calle 1' },
    }).run();
    assert.deepEqual(outOfRange.shipment?.location, { latitude: null, longitude: null, address: 'Calle 1' });
    const badLongitude = await lookup({
      temperatureCelsius: 4,
      currentLocation: { latitude: 10, longitude: -181 },
    }).run();
    assert.equal(badLongitude.shipment?.location, null);
    const incomplete = await lookup({ temperatureCelsius: 4, currentLocation: { latitude: 10 } }).run();
    assert.equal(incomplete.shipment?.location, null);
    const none = await lookup({ temperatureCelsius: 4 }).run();
    assert.equal(none.shipment?.location, null);
  });
});

describe('R19 (#24): selección de la alerta con shipmentId o publicShipmentId', () => {
  test('la alerta cuyo publicShipmentId es el envío consultado se acepta (forma real, E2)', async () => {
    const view = await lookup(REAL_STATUS, [alertOf({ shipmentId: 'muestra-216', publicShipmentId: SHIPMENT })]).run();
    assert.deepEqual(view.alert, {
      condition: 'active',
      observedAt: '2025-11-04T17:39:39.000Z',
      resolutionStatus: null,
    });
  });

  test('con shipmentId igual al consultado se sigue aceptando', async () => {
    const view = await lookup(REAL_STATUS, [alertOf({ shipmentId: SHIPMENT, publicShipmentId: 'otro' })]).run();
    assert.equal(view.alert?.condition, 'active');
  });

  test('con los dos identificadores distintos del envío se descarta: tive_alert_not_found', async () => {
    const view = await lookup(REAL_STATUS, [alertOf({ shipmentId: 'muestra-216', publicShipmentId: 'otro' })]).run();
    assert.equal(view.alert, null);
    assert.deepEqual(view.issues, [{ part: 'alert', code: 'tive_alert_not_found' }]);
  });

  test('sin ninguno de los dos identificadores se acepta', async () => {
    const view = await lookup(REAL_STATUS, [alertOf({})]).run();
    assert.equal(view.alert?.condition, 'active');
  });
});
