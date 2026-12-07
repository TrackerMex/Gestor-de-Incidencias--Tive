import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ROLE_PERMISSIONS } from '../auth/domain/auth-types.ts';

const srcDir = fileURLToPath(new URL('.', import.meta.url));
const apiSrc = path.join(srcDir, '..');

const mustExist = (rel: string): void => {
  assert.ok(existsSync(path.join(apiSrc, rel)), `${rel} falta en apps/api/src`);
};

/** R10: `alert-catalog/` en Clean Architecture con permiso exclusivo de admin. */
describe('R10: módulo alert-catalog en Clean Architecture con audit_log reutilizado', () => {
  test('existen los tipos, errores y puertos del dominio', () => {
    for (const rel of [
      'alert-catalog/domain/alert-catalog-types.ts',
      'alert-catalog/domain/alert-catalog-errors.ts',
      'alert-catalog/domain/alert-catalog-ports.ts',
    ]) {
      mustExist(rel);
    }
  });

  test('catalog:manage es exclusivo de admin y monitorista no lo tiene', () => {
    assert.ok((ROLE_PERMISSIONS.admin as readonly string[]).includes('catalog:manage'));
    assert.ok(!(ROLE_PERMISSIONS.monitorista as readonly string[]).includes('catalog:manage'));
  });
});
