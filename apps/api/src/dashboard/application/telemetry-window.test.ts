import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTelemetryWindow } from './telemetry-window.ts';

const day = 24 * 3600 * 1000;

describe('R5: ventana de telemetría por defecto y validación de rango explícito', () => {
  test('sin from/to usa 24 h hasta closed_at cuando existe', () => {
    const closedAt = new Date('2026-12-07T06:00:00.000Z');
    const window = resolveTelemetryWindow({}, { closedAt, now: new Date('2026-12-07T10:00:00.000Z') });
    assert.deepEqual(window, {
      from: new Date(closedAt.getTime() - day),
      to: closedAt,
    });
  });

  test('sin from/to ni closed_at usa 24 h hasta ahora', () => {
    const now = new Date('2026-12-07T10:00:00.000Z');
    const window = resolveTelemetryWindow({}, { closedAt: null, now });
    assert.deepEqual(window, { from: new Date(now.getTime() - day), to: now });
  });

  test('rango explícito válido se conserva tal cual', () => {
    const window = resolveTelemetryWindow(
      { from: '2026-12-01T00:00:00.000Z', to: '2026-12-02T00:00:00.000Z' },
      { closedAt: null, now: new Date('2026-12-07T10:00:00.000Z') },
    );
    assert.deepEqual(window, {
      from: new Date('2026-12-01T00:00:00.000Z'),
      to: new Date('2026-12-02T00:00:00.000Z'),
    });
  });

  test('un solo extremo, from >= to o más de 7 días son inválidos', () => {
    const ctx = { closedAt: null, now: new Date('2026-12-07T10:00:00.000Z') };
    assert.equal(resolveTelemetryWindow({ from: '2026-12-01T00:00:00.000Z' }, ctx), null);
    assert.equal(resolveTelemetryWindow({ to: '2026-12-01T00:00:00.000Z' }, ctx), null);
    assert.equal(
      resolveTelemetryWindow({ from: '2026-12-02T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z' }, ctx),
      null,
    );
    assert.equal(
      resolveTelemetryWindow({ from: '2026-12-01T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z' }, ctx),
      null,
    );
    assert.equal(
      resolveTelemetryWindow({ from: '2026-12-01T00:00:00.000Z', to: '2026-12-09T00:00:01.000Z' }, ctx),
      null,
    );
    assert.equal(resolveTelemetryWindow({ from: 'no-fecha', to: '2026-12-01T00:00:00.000Z' }, ctx), null);
    assert.equal(resolveTelemetryWindow({ from: '2026-12-01T00:00:00', to: '2026-12-02T00:00:00.000Z' }, ctx), null);
  });
});
