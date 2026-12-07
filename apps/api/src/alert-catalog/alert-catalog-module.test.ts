import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { forbiddenReason, importSpecifiers } from '../architecture.test.ts';
import { ROLE_PERMISSIONS } from '../auth/domain/auth-types.ts';

const srcDir = fileURLToPath(new URL('.', import.meta.url));
const apiSrc = path.join(srcDir, '..');

const mustExist = (rel: string): void => {
  assert.ok(existsSync(path.join(apiSrc, rel)), `${rel} falta en apps/api/src`);
};

/** R10: `alert-catalog/` en Clean Architecture con permiso exclusivo de admin. */
describe('R10: módulo alert-catalog en Clean Architecture con audit_log reutilizado', () => {
  test('existen domain/, application/ e infrastructure/ con los archivos del diseño', () => {
    for (const rel of [
      'alert-catalog/domain/alert-catalog-types.ts',
      'alert-catalog/domain/alert-catalog-errors.ts',
      'alert-catalog/domain/alert-catalog-ports.ts',
      'alert-catalog/domain/alert-catalog-initial.ts',
      'alert-catalog/application/list-alert-catalog.use-case.ts',
      'alert-catalog/application/resolve-alert-catalog.use-case.ts',
      'alert-catalog/application/upsert-alert-catalog.use-case.ts',
      'alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts',
      'alert-catalog/infrastructure/raw-custom-field-severity-reader.ts',
      'alert-catalog/infrastructure/seed-catalog.ts',
      'alert-catalog/infrastructure/alert-catalog.routes.ts',
    ]) {
      mustExist(rel);
    }
  });

  test('domain/ y application/ no importan hono, pg, drizzle ni infrastructure', () => {
    const files = [
      'alert-catalog/domain/alert-catalog-types.ts',
      'alert-catalog/domain/alert-catalog-errors.ts',
      'alert-catalog/domain/alert-catalog-ports.ts',
      'alert-catalog/domain/alert-catalog-initial.ts',
      'alert-catalog/application/list-alert-catalog.use-case.ts',
      'alert-catalog/application/resolve-alert-catalog.use-case.ts',
      'alert-catalog/application/upsert-alert-catalog.use-case.ts',
    ];
    for (const rel of files) {
      const source = readFileSync(path.join(apiSrc, rel), 'utf8');
      const violations = importSpecifiers(source).flatMap((specifier) => {
        if (specifier.includes('drizzle')) return [`${rel} → '${specifier}' (ORM drizzle)`];
        const reason = forbiddenReason(specifier);
        return reason ? [`${rel} → '${specifier}' (${reason})`] : [];
      });
      assert.deepEqual(violations, [], rel);
    }
  });

  test('ni las rutas ni el repositorio filtran password_hash', () => {
    for (const rel of [
      'alert-catalog/infrastructure/alert-catalog.routes.ts',
      'alert-catalog/infrastructure/drizzle-alert-catalog-repository.ts',
    ]) {
      const source = readFileSync(path.join(apiSrc, rel), 'utf8');
      assert.equal(source.includes('password_hash'), false, `${rel} menciona password_hash`);
    }
  });

  test('catalog:manage es exclusivo de admin y monitorista no lo tiene', () => {
    assert.ok((ROLE_PERMISSIONS.admin as readonly string[]).includes('catalog:manage'));
    assert.ok(!(ROLE_PERMISSIONS.monitorista as readonly string[]).includes('catalog:manage'));
  });
});
