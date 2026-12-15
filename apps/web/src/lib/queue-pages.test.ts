import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjacentPage, recoverPage } from './queue-pages.ts';

test('R38 (#25): la pila solo avanza con cursor y retrocede hasta la primera página', () => {
  const first = [null];
  const second = adjacentPage(first, 'next', 'c1')!;
  const third = adjacentPage(second, 'next', 'c2')!;
  assert.deepEqual(third, [null, 'c1', 'c2']);
  assert.deepEqual(adjacentPage(third, 'prev', null), [null, 'c1']);
  assert.deepEqual(adjacentPage(second, 'prev', 'c2'), first);
  assert.equal(adjacentPage(first, 'prev', 'c1'), null);
  assert.equal(adjacentPage(third, 'next', null), null);
  assert.deepEqual(first, [null]);
});
test('R42 (#25): sin filas retrocede una página, con cursor rechazado vuelve al inicio', () => {
  const third = [null, 'c1', 'c2'];
  assert.deepEqual(recoverPage(third, 'empty'), [null, 'c1']);
  assert.deepEqual(recoverPage(third, 'rejected'), [null]);
  assert.equal(recoverPage([null], 'empty'), null);
  assert.equal(recoverPage([null], 'rejected'), null);
});
