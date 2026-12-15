import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import path from 'node:path';
import type { AnalyticsSummary, OperationsView } from '@/lib/api.ts';
import type { IncidentSummary, Telemetry } from '@/lib/types.ts';

/**
 * Fixture visual común de la matriz de capturas (#20 parte A, #25 parte B).
 * Reloj fijo, datos simulados y anonimizados, SSE simulado, teselas locales,
 * `document.fonts.ready` y movimiento reducido. Ninguna petición sale de la app:
 * todas las rutas `/api/**` se responden aquí, incluida `GET /api/analytics`.
 */
export const shots = path.join(import.meta.dirname, '..', '..', 'screenshots', 'ui-redesign');
export const now = '2026-12-08T15:59:49Z';
export const opened = '2026-12-08T15:41:07Z';
export const id = '11112222-1111-4111-8111-111122223333';
export const deviceId = 'TIVE-PRUEBA-OMNISOURCE-0142';
export const admin = {
  id: '11112222-1111-4111-8111-111122229999',
  email: 'guardia-admin@example.test',
  role: 'admin',
};
export const protocol = ['Verificar la última ubicación', 'Contactar al responsable'];

export const rows: IncidentSummary[] = [
  {
    id,
    status: 'open',
    openedAt: opened,
    closedAt: null,
    alertType: 'ShipmentStopped',
    deviceId,
    shipmentId: 'ENV-DE-PRUEBA-0142',
    alertId: 'AL-DE-PRUEBA-0142',
    severity: 'critica',
    protocolSteps: protocol,
    responseTargetMinutes: 5,
    catalogPending: false,
    simulation: false,
  },
  {
    id: '22223333-2222-4222-8222-222233334444',
    status: 'in_progress',
    openedAt: '2026-12-08T15:48:00Z',
    closedAt: null,
    alertType: 'ShipmentArriveDepart',
    deviceId: 'GPS-DE-PRUEBA-02',
    shipmentId: null,
    alertId: null,
    severity: 'relevante',
    protocolSteps: [],
    responseTargetMinutes: 10,
    catalogPending: false,
    simulation: false,
  },
  {
    id: '33334444-3333-4333-8333-333344445555',
    status: 'open',
    openedAt: '2026-12-08T15:52:00Z',
    closedAt: null,
    alertType: 'Light',
    deviceId: 'GPS-DE-PRUEBA-03',
    shipmentId: null,
    alertId: null,
    severity: 'ordinaria',
    protocolSteps: [],
    responseTargetMinutes: 15,
    catalogPending: false,
    simulation: true,
  },
];

const repeated = { deviceId, alertType: 'ShipmentStopped', count: 6, lastOpenedAt: opened };
export const analytics: AnalyticsSummary = {
  period: '7d',
  from: '2026-12-02T06:00:00Z',
  to: now,
  totalIncidents: 12,
  monitoredDeviceCount: 31,
  devicesWithIncidentsCount: 8,
  devicesWithoutIncidentsCount: 23,
  meanAttentionMinutes: 4,
  attentionRateWithinTarget: 75,
  repeatDeviceCount: 1,
  byType: [
    { alertType: 'ShipmentStopped', label: 'Envío detenido', count: 6 },
    { alertType: 'ShipmentArriveDepart', label: 'Llegada o salida del envío', count: 4 },
    { alertType: 'Light', label: 'Exposición a luz', count: 2 },
  ],
  bySeverity: { critica: 6, relevante: 4, ordinaria: 2 },
  hourly: [0, 0, 1, 3, 1, 2, 4, 1, 0].map((count, i) => ({
    hour: `2026-12-08T${10 + i}:00:00Z`,
    label: `${String(4 + i).padStart(2, '0')}:00`,
    count,
  })),
  topDevices: [repeated, { deviceId: 'GPS-DE-PRUEBA-02', alertType: null, count: 2, lastOpenedAt: opened }],
  repeatDevices: [repeated],
};

/** Lecturas de prueba del primer rastreador: cinco puntos de temperatura y batería. */
const readings: Telemetry['points'] = [21.8, 22.4, 23.1, 22.9, 23.4].map((temperatureCelsius, i) => ({
  entryTime: `2026-12-08T15:${String(15 + i * 10).padStart(2, '0')}:00Z`,
  temperatureCelsius,
  humidityPercent: 40 + i,
  lightLux: null,
  batteryPercent: 88 - i,
}));

export type Role = 'admin' | 'monitorista' | null;

/** Instala la fixture en la página. Devuelve los mandos del rol y del contador de KPIs. */
export async function fixture(page: Page, theme: 'dark' | 'light') {
  let user: Role = null;
  let summaryReads = 0;
  await page.clock.setFixedTime(new Date(now));
  await page.addInitScript((initialTheme) => {
    localStorage.setItem('tive.theme', initialTheme);
    // Congelar los segunderos visibles sin detener los frames de Leaflet y uPlot.
    const browser: Window = window;
    const liveInterval = browser.setInterval.bind(browser);
    browser.setInterval = (handler, delay, ...args) => (delay === 1000 ? 0 : liveInterval(handler, delay, ...args));
    class FixtureStream extends EventTarget {
      constructor() {
        super();
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('ready', { data: '{}' })));
        Object.defineProperty(window, 'redesignEvent', {
          configurable: true,
          value: (kind: string) => this.dispatchEvent(new MessageEvent(kind, { data: '{}' })),
        });
      }
      close() {}
    }
    Object.defineProperty(window, 'EventSource', { value: FixtureStream });
  }, theme);
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dce5d8"/><path d="M0 186L65 102 155 122 256 32M20 0l55 85 92 148 89 23M0 67l91 92 165 53" fill="none" stroke="white" stroke-width="5"/><path d="M0 212q114-52 256 6" fill="none" stroke="#a5c2cc" stroke-width="7"/></svg>',
    }),
  );
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const send = (json: unknown, status = 200) => route.fulfill({ json, status });
    switch (url.pathname) {
      case '/api/auth/me':
        return user === null ? send({ error: 'unauthorized' }, 401) : send({ ...admin, role: user });
      case '/api/auth/login':
        return send({ error: 'invalid_credentials' }, 401);
      case '/api/auth/users':
        return user === 'admin' ? send([admin, { email: 'guardia@example.test', role: 'monitorista' }]) : send({}, 403);
      case '/api/dashboard/webhook-status':
        return send({
          status: 'online',
          ageSeconds: 5,
          lastWebhookAt: '2026-12-08T15:59:44Z',
          evaluatedAt: now,
          silenceThresholdSeconds: 300,
        });
      case '/api/dashboard/incident-arrivals':
        return send({ items: [], nextCursor: '0', hasMore: false });
      case '/api/dashboard/kpis':
        summaryReads += 1;
        return send({
          openCount: 2,
          criticalCount: 1,
          criticalUnattendedCount: 1,
          relevantCount: 1,
          ordinaryCount: 0,
          resolvedInShiftCount: 2,
          oldestUnattended: { id, openedAt: opened, elapsedMinutes: 18, targetMinutes: 5, overTarget: true },
        });
      case '/api/dashboard/incidents':
        return send({
          items: rows.filter((row) => (url.searchParams.get('view') === 'simulations') === row.simulation),
          nextCursor: null,
        });
      case '/api/analytics':
        return send(analytics);
      case '/api/admin/audit-log':
        return send({
          items: [
            {
              id: 'evento-de-prueba-1',
              occurredAt: opened,
              actor: admin,
              incidentId: id,
              action: { code: 'resolved', label: 'Resolución de incidencia' },
              detail: { outcome: 'resolved_with_contact' },
            },
            {
              id: 'evento-de-prueba-2',
              occurredAt: now,
              actor: admin,
              incidentId: null,
              action: { code: 'export', label: 'Exportación a Excel' },
              detail: { rowCount: 12 },
            },
          ],
          nextCursor: 'pagina-de-prueba',
        });
      case '/api/alert-catalog':
        return send([
          {
            alertType: 'ShipmentStopped',
            label: 'Envío detenido',
            severity: 'critica',
            protocolSteps: protocol,
            responseTargetMinutes: 5,
            isDefaultPending: false,
          },
          {
            alertType: 'ShipmentArriveDepart',
            label: 'Llegada o salida del envío',
            severity: 'relevante',
            protocolSteps: ['Revisar el destino del envío'],
            responseTargetMinutes: 10,
            isDefaultPending: true,
          },
          {
            alertType: 'Light',
            label: 'Exposición a luz',
            severity: 'ordinaria',
            protocolSteps: [],
            responseTargetMinutes: 15,
            isDefaultPending: false,
          },
        ]);
      case '/api/reconciliation/status':
        return send({
          running: false,
          lastRun: {
            runId: 'ronda-de-prueba',
            reason: 'manual',
            status: 'partial',
            startedAt: opened,
            finishedAt: now,
            shipmentsProcessed: 7,
            shipmentsFailed: 1,
            readingsRecovered: 42,
            alertsRecovered: 3,
            incidentsAffected: 2,
            parkedShipments: ['ENV-DE-PRUEBA-09'],
            errors: [{ shipmentId: 'ENV-DE-PRUEBA-09', code: 'tive_unavailable' }],
            discrepancies: [],
          },
        });
    }
    const item = rows.find((row) => url.pathname.includes(row.id));
    if (item === undefined) return send({ error: 'not_found' }, 404);
    if (url.pathname.endsWith('/operations')) {
      if (user === null) return send({ error: 'unauthorized' }, 401);
      const operations: OperationsView = {
        incident: { id: item.id, status: item.status },
        attendedBy: null,
        sync: {
          operationId: null,
          targetStatus: null,
          state: 'not_applicable',
          nextAttemptAt: null,
          reasonCode: null,
          failedJobId: null,
        },
        events: [{ id: 'evento-operativo-1', kind: 'opened', occurredAt: item.openedAt, actor: null, detail: null }],
        nextCursor: null,
      };
      return send(operations);
    }
    if (url.pathname.endsWith('/telemetry'))
      return send({
        from: opened,
        to: now,
        points: item.id === id ? readings : [],
        truncated: false,
        location: item.alertId === null ? null : { latitude: 19.5, longitude: -99.1, address: null, entryTime: opened },
      });
    return send({ ...item, alerts: [{ alertType: item.alertType, isClosed: false, occurredAt: item.openedAt }] });
  });
  return {
    identify: (role: Role) => {
      user = role;
    },
    summaryReads: () => summaryReads,
  };
}

/**
 * Regla de axe que incumple la fila de la cola por A-01, fuera de alcance de #25: el nombre accesible de
 * cada `a.q-row` es su UUID y no contiene el resto del texto visible (requirements.md, «Fuera de alcance»).
 */
export const A01_ROW_NAME = 'label-content-name-mismatch';

/** Evidencia de un estado: fuentes cargadas, sin desbordes, axe sin `serious`/`critical` y captura completa. */
export async function verify(page: Page, file: string, options: { disableRules?: string[] } = {}) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    file,
  ).toBeLessThanOrEqual(1);
  const violations = (
    await new AxeBuilder({ page }).disableRules(options.disableRules ?? []).analyze()
  ).violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
  expect(
    violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
    file,
  ).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));
  // La captura de página completa deja la ventana en 1 × 1 px un instante. El mapa encoge y vuelve, y su
  // ResizeObserver (sin `pan`) y el `resize` de ventana de Leaflet (con `pan`) compiten: a veces la captura salía
  // con el mapa desplazado, una banda gris y sin pin. Mientras dura la captura, cada mapa conserva su tamaño, así
  // que ninguno de los dos ve un cambio. Fuera de la captura el estilo vuelve a ser el de antes.
  await page.evaluate(() => {
    for (const map of document.querySelectorAll<HTMLElement>('.leaflet-container')) {
      const { width, height } = getComputedStyle(map);
      map.dataset.heldStyle = map.getAttribute('style') ?? '';
      map.style.width = width;
      map.style.height = height;
    }
  });
  try {
    await page.screenshot({
      path: path.join(shots, `${file}.png`),
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
    });
  } finally {
    await page.evaluate(() => {
      for (const map of document.querySelectorAll<HTMLElement>('.leaflet-container[data-held-style]')) {
        const style = map.dataset.heldStyle ?? '';
        if (style === '') map.removeAttribute('style');
        else map.setAttribute('style', style);
        delete map.dataset.heldStyle;
      }
    });
  }
}
