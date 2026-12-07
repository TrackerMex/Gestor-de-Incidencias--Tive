import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyTiveSignature } from './tive-signature.ts';

// Vector independiente (precalculado fuera del código bajo prueba):
// secret 'test-secret-01', t '2026-12-07 12:00:00Z', cuerpo '{"EntityName":"probe"}'.
const SECRET = 'test-secret-01';
const TIMESTAMP = '2026-12-07 12:00:00Z';
const BODY = new TextEncoder().encode('{"EntityName":"probe"}');
const HEADER = 't=2026-12-07 12:00:00Z,v1=vCWlI0N/AnNmL48TVCxFLFkgihMMatnvUbgTd723EVw=';

describe('R1: la firma es válida si y solo si v1 = Base64(HMAC-SHA256(secret, t + "." + rawBody))', () => {
  test('el vector independiente verifica', () => {
    assert.equal(verifyTiveSignature({ secret: SECRET, header: HEADER, rawBody: BODY }), true);
  });

  test('un vector calculado al vuelo con espacios, saltos y UTF-8 también verifica', () => {
    const raw = '{"a": "á é\\n", "b": [1, 2]}';
    const t = '2026-01-02 03:04:05Z';
    const v1 = createHmac('sha256', Buffer.from(SECRET, 'utf8'))
      .update(`${t}.${raw}`, 'utf8')
      .digest('base64');
    assert.equal(
      verifyTiveSignature({ secret: SECRET, header: `t=${t},v1=${v1}`, rawBody: new TextEncoder().encode(raw) }),
      true,
    );
  });

  test('cambiar un byte del cuerpo invalida la firma', () => {
    const tampered = new Uint8Array(BODY);
    tampered[1] = (tampered[1] ?? 0) ^ 0x01;
    assert.equal(verifyTiveSignature({ secret: SECRET, header: HEADER, rawBody: tampered }), false);
  });

  test('una representación Base64 no canónica de los mismos bytes no verifica', () => {
    // '...EVx=' decodifica a los mismos 32 bytes que '...EVw=' (bits de
    // relleno no nulos), pero no es el Base64 canónico del HMAC.
    const nonCanonical =
      't=2026-12-07 12:00:00Z,v1=vCWlI0N/AnNmL48TVCxFLFkgihMMatnvUbgTd723EVx=';
    assert.equal(verifyTiveSignature({ secret: SECRET, header: nonCanonical, rawBody: BODY }), false);
  });

  test('secreto distinto invalida la firma', () => {
    assert.equal(verifyTiveSignature({ secret: 'otro-secreto', header: HEADER, rawBody: BODY }), false);
  });

  test('encabezado ausente o con formato inválido no verifica', () => {
    const bad = [
      null,
      '',
      'v1=abc',
      't=2026-12-07 12:00:00Z',
      't=2026-12-07T12:00:00Z,v1=vCWlI0N/AnNmL48TVCxFLFkgihMMatnvUbgTd723EVw=',
      't=2026-12-07 12:00:00Z,v1=no-base64!!!',
      't=2026-12-07 12:00:00Z,v1=AAAA',
      't=2026-12-07 12:00:00Z,v1=vCWlI0N/AnNmL48TVCxFLFkgihMMatnvUbgTd723EVw=,x=1',
    ];
    for (const header of bad) {
      assert.equal(
        verifyTiveSignature({ secret: SECRET, header, rawBody: BODY }),
        false,
        `debió rechazar ${JSON.stringify(header)}`,
      );
    }
  });
});
