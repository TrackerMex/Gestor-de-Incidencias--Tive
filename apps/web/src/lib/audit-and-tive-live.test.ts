import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditPagePath, formatAuditDetail } from './audit-log-view.ts';
import { liveLocationText, liveMessage, retryAfterSeconds } from './tive-live-view.ts';
import { LatestRequest } from './latest-request.ts';

test('R5 (componente): la búsqueda reinicia el cursor y el detalle solo presenta metadatos conocidos', () => {
  assert.equal(auditPagePath(' correo+prueba ', null), '/api/admin/audit-log?q=correo%2Bprueba');
  assert.equal(auditPagePath('', 'curso+r'), '/api/admin/audit-log?cursor=curso%2Br');
  assert.deepEqual(
    formatAuditDetail('incidencia-ficticia', { outcome: 'false_alarm', truncated: false, password: 'MARKER' }),
    ['Incidencia: incidencia-ficticia', 'Resultado: Falsa alarma', 'Exportación truncada: No'],
  );
});

test('R5 R12 (componentes): una petición reemplazada o cancelada no puede actualizar la vista', () => {
  const requests = new LatestRequest();
  const first = requests.begin();
  const second = requests.begin();
  assert.ok(first.aborted);
  assert.ok(!requests.current(first));
  assert.ok(requests.current(second));
  requests.cancel();
  assert.ok(second.aborted);
  assert.ok(!requests.current(second));
});

test('R12 (componente): errores legibles y espera segura sin exponer el código recibido', () => {
  assert.match(liveMessage('tive_link_missing'), /no tiene un envío vinculado/);
  assert.match(liveMessage('tive_not_configured'), /no está configurada/);
  assert.match(liveMessage('tive_rate_limited', 12), /12 s/);
  assert.doesNotMatch(liveMessage('MARKER'), /MARKER/);
  assert.equal(retryAfterSeconds('60'), 60);
  assert.equal(retryAfterSeconds('garbage'), 1);
  assert.equal(retryAfterSeconds(null), 1);
});

test('R5 R12 (cliente): las dos lecturas son locales, arrastran la sesión y usan Retry-After', async (context) => {
  const { getAuditLog, getTiveLive, TiveLiveRequestError } = await import('./api.ts');
  const signal = new AbortController().signal;
  const fetch = context.mock.method(globalThis, 'fetch', async (path: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(init?.credentials, 'same-origin');
    assert.equal(init?.signal, signal);
    if (path === '/api/admin/audit-log?q=operador&cursor=pagina') {
      return Response.json({ items: [], nextCursor: null });
    }
    assert.equal(path, '/api/incidents/incidencia%2Ffixture/tive-live');
    return new Response(null, { status: 429, headers: { 'Retry-After': '24' } });
  });
  assert.deepEqual(await getAuditLog('operador', 'pagina', signal), { items: [], nextCursor: null });
  await assert.rejects(
    getTiveLive('incidencia/fixture', signal),
    (error: unknown) =>
      error instanceof TiveLiveRequestError && error.code === 'tive_rate_limited' && error.retrySeconds === 24,
  );
  assert.equal(fetch.mock.callCount(), 2);
});

test('R20 (#24): texto de la fila «Ubicación» con dirección, coordenadas o sin ubicación', () => {
  assert.equal(liveLocationText({ latitude: 19.4, longitude: -99.1, address: 'Calle 1' }), 'Calle 1');
  assert.equal(liveLocationText({ latitude: 0, longitude: 0, address: null }), '0, 0');
  assert.equal(
    liveLocationText({ latitude: 19.4326077, longitude: -99.1332079, address: null }),
    '19.4326077, -99.1332079',
  );
  assert.equal(liveLocationText({ latitude: null, longitude: null, address: null }), null);
  assert.equal(liveLocationText(null), null);
  // Respuestas de una API anterior a #24, sin el campo.
  assert.equal(liveLocationText(undefined), null);
});
