import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fingerprintContent } from './content-fingerprint.ts';

/** R6: la huella identifica el contenido normalizado con independencia del orden. */
describe('R6: fingerprintContent es estable y sensible al contenido', () => {
  test('mismo contenido con distinto orden da la misma huella', () => {
    const a = fingerprintContent({ action: 'attend', expectedStatus: 'open' });
    const b = fingerprintContent({ expectedStatus: 'open', action: 'attend' });
    assert.equal(a, b);
    assert.match(a, /^[0-9a-f]{64}$/);
  });

  test('distinto contenido da distinta huella', () => {
    const a = fingerprintContent({ action: 'attend', expectedStatus: 'open' });
    const b = fingerprintContent({ action: 'attend', expectedStatus: 'in_progress' });
    assert.notEqual(a, b);
  });
});
