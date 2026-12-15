import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidentPath, normalizeQueueSearch, queuePath } from './queue-url.ts';

test('R41 (#25): la consulta aplicada es independiente del orden, sección y vista por defecto', () => {
  const query =
    'status=resolved&alertType=Light&severity=critica&deviceId=dev-1&shipmentId=S1&q=luz+GPS&fromDay=2026-01-01&toDay=2026-01-02';
  assert.equal(
    normalizeQueueSearch(
      '?toDay=2026-01-02&view=all&fromDay=2026-01-01&q=%20luz%20GPS%20&section=history&cursor=abc&shipmentId=S1&deviceId=dev-1&severity=critica&alertType=Light&status=resolved',
    ),
    query,
  );
  assert.equal(normalizeQueueSearch('?status=&view=all'), '');
});

test('R44 (#25): la ruta de detalle conserva el contexto de la cola', () => {
  assert.equal(incidentPath('A', '', false), '/incidents/A');
  assert.equal(incidentPath('A', 'view=critical', false), '/incidents/A?view=critical');
  assert.equal(
    incidentPath('A', '?view=critical&status=resolved', true),
    '/incidents/A?status=resolved&view=critical&section=history',
  );
});

test('R46 (#25): el detalle filtrado nunca duplica la sección ni usa una sección ajena', () => {
  assert.equal(incidentPath('A', '?section=history&q=a%26b', true), '/incidents/A?q=a%26b&section=history');
  assert.equal(incidentPath('A', '?section=otra', false), '/incidents/A');
});

test('R47 (#25): el regreso solo incluye filtros aplicados', () => {
  assert.equal(queuePath('', false), '/');
  assert.equal(queuePath('section=history', true), '/history');
  assert.equal(queuePath('?section=history&status=resolved', true), '/history?status=resolved');
});
