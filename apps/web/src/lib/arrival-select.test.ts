import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { decideVisualSelect, isNewerSeq } from './arrival-select.ts';

const base = {
  gap: false,
  origin: 'webhook',
  visibleInQueue: true,
  editing: false,
  dialogOpen: false,
  selectedNow: null as string | null,
  selectedAtArrival: null as string | null,
  lastAutoId: null as string | null,
  hasSelection: true,
} as const;

const arrival = (seq: string, incidentId: string, simulation = false) => ({
  seq,
  incidentId,
  simulation,
  origin: 'webhook' as const,
});

/** R4: selección automática de la última alta no simulada sin robar foco ni historial. */
describe('R4: decideVisualSelect selecciona la última alta visible y libre', () => {
  test('alta libre y visible se selecciona', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, arrival: arrival('10', 'a') }),
      { kind: 'select', incidentId: 'a' },
    );
  });

  test('simulación se ignora aunque esté visible', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, arrival: arrival('10', 'a', true) }),
      { kind: 'ignore' },
    );
  });

  test('recuperación tras desconexión no selecciona: resalta si visible', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, gap: true, arrival: arrival('10', 'a') }),
      { kind: 'highlight', incidentId: 'a' },
    );
  });

  test('alta de conciliación (api) no selecciona: resalta si visible', () => {
    assert.deepEqual(
      decideVisualSelect({
        ...base,
        arrival: { ...arrival('10', 'a'), origin: 'api' as const },
      }),
      { kind: 'highlight', incidentId: 'a' },
    );
  });

  test('si ya se está viendo esa incidencia no se reselecciona', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, selectedNow: 'a', selectedAtArrival: 'a', arrival: arrival('10', 'a') }),
      { kind: 'ignore' },
    );
  });

  test('sin detalle abierto no navega aunque esté libre y visible: resalta', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, hasSelection: false, arrival: arrival('10', 'a') }),
      { kind: 'highlight', incidentId: 'a' },
    );
  });

  test('sin detalle abierto y fila oculta: píldora en vez de selección', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, hasSelection: false, visibleInQueue: false, arrival: arrival('10', 'a') }),
      { kind: 'pill', incidentId: 'a' },
    );
  });

  test('isNewerSeq ordena el cursor decimal exacto', () => {
    assert.equal(isNewerSeq('10', null), true);
    assert.equal(isNewerSeq('11', '10'), true);
    assert.equal(isNewerSeq('9', '10'), false);
    assert.equal(isNewerSeq('100', '99'), true);
  });
});

/** R5: protege la interacción en curso sin selecciones atrasadas. */
describe('R5: decideVisualSelect protege edición, diálogo y filtro', () => {
  test('foco en edición con fila visible: resalta sin seleccionar', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, editing: true, arrival: arrival('10', 'a') }),
      { kind: 'highlight', incidentId: 'a' },
    );
  });

  test('diálogo abierto con fila oculta: píldora con acceso explícito', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, dialogOpen: true, visibleInQueue: false, arrival: arrival('10', 'a') }),
      { kind: 'pill', incidentId: 'a' },
    );
  });

  test('fila fuera del filtro sin protección: píldora', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, visibleInQueue: false, arrival: arrival('10', 'a') }),
      { kind: 'pill', incidentId: 'a' },
    );
  });

  test('selección manual posterior cancela la pendiente en silencio', () => {
    assert.deepEqual(
      decideVisualSelect({ ...base, selectedNow: 'b', selectedAtArrival: null, arrival: arrival('10', 'a') }),
      { kind: 'ignore' },
    );
  });
});
