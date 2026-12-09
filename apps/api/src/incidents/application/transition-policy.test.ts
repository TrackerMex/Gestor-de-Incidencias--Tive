import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedTransition } from '@/incidents/domain/transition-policy.ts';

/** Política de transición humana (R2, R3): resolver directo permitido, terminal bloqueado. */
describe('R2: Atender avanza open a in_progress con objetivo 1', () => {
  test('open + attend → in_progress con objetivo 1; conserva closed_at', () => {
    assert.deepEqual(allowedTransition('open', 'attend'), { to: 'in_progress', target: 1 });
  });

  test('attend solo vale desde open', () => {
    assert.equal(allowedTransition('in_progress', 'attend'), null);
    assert.equal(allowedTransition('resolved', 'attend'), null);
  });
});

describe('R3: Resolver admite open e in_progress con objetivo 2', () => {
  test('open e in_progress + resolve → resolved con objetivo 2', () => {
    assert.deepEqual(allowedTransition('open', 'resolve'), { to: 'resolved', target: 2 });
    assert.deepEqual(allowedTransition('in_progress', 'resolve'), { to: 'resolved', target: 2 });
  });

  test('resolved no admite más transiciones', () => {
    assert.equal(allowedTransition('resolved', 'resolve'), null);
    assert.equal(allowedTransition('resolved', 'attend'), null);
  });
});
