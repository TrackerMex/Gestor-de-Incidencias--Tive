import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { importSpecifiers, forbiddenReason } from '@/architecture.test.ts';
import { ROLE_PERMISSIONS } from './domain/auth-types.ts';

const srcDir = fileURLToPath(new URL('.', import.meta.url));
const apiSrc = path.join(srcDir, '..');
const rootDrizzle = path.join(apiSrc, '..', 'drizzle');

const mustExist = (rel: string): void => {
  assert.ok(existsSync(path.join(apiSrc, rel)), `${rel} falta en apps/api/src`);
};

describe('R10: módulo auth en Clean Architecture con audit_log versionado', () => {
  test('existen domain/, application/ e infrastructure/ con los archivos del diseño', () => {
    for (const rel of [
      'auth/domain/auth-types.ts',
      'auth/domain/auth-errors.ts',
      'auth/domain/auth-ports.ts',
      'auth/application/login.use-case.ts',
      'auth/application/get-current-user.use-case.ts',
      'auth/application/list-users.use-case.ts',
      'auth/application/create-user.use-case.ts',
      'auth/application/change-user-role.use-case.ts',
      'auth/application/permissions.ts',
      'auth/infrastructure/drizzle-user-repository.ts',
      'auth/infrastructure/drizzle-audit-logger.ts',
      'auth/infrastructure/scrypt-password-hasher.ts',
      'auth/infrastructure/hmac-session-service.ts',
      'auth/infrastructure/auth.middleware.ts',
      'auth/infrastructure/auth.routes.ts',
      'auth/infrastructure/seed-admin.ts',
      'db/schema.ts',
    ]) {
      mustExist(rel);
    }
  });

  test('la matriz de permisos cubre H2 (monitorista y admin)', () => {
    assert.deepEqual([...ROLE_PERMISSIONS.monitorista].sort(), ['incidents:export', 'tive:alert:write', 'tive:read']);
    assert.deepEqual([...ROLE_PERMISSIONS.admin].sort(), [
      'audit:read',
      'catalog:manage',
      'incidents:export',
      'tive:alert:write',
      'tive:read',
      'tive:sync:run',
      'users:manage',
    ]);
  });

  test('audit_log está en el esquema y en una migración versionada', () => {
    const schema = readFileSync(path.join(apiSrc, 'db', 'schema.ts'), 'utf8');
    assert.ok(schema.includes('auditLog'), 'schema.ts no declara auditLog');
    assert.ok(schema.includes('audit_log'), 'schema.ts no menciona la tabla audit_log');
    assert.ok(existsSync(path.join(rootDrizzle, '0005_audit-log.sql')), 'falta apps/api/drizzle/0005_audit-log.sql');
    const journal = JSON.parse(readFileSync(path.join(rootDrizzle, 'meta', '_journal.json'), 'utf8')) as {
      entries: Array<{ tag: string }>;
    };
    assert.ok(
      journal.entries.some((e) => e.tag.includes('audit')),
      'el journal no incluye la migración audit_log',
    );
  });

  test('domain/ y application/ de auth no importan hono, pg ni infrastructure', () => {
    const files = [
      'auth/domain/auth-types.ts',
      'auth/domain/auth-errors.ts',
      'auth/domain/auth-ports.ts',
      'auth/application/login.use-case.ts',
      'auth/application/get-current-user.use-case.ts',
      'auth/application/list-users.use-case.ts',
      'auth/application/create-user.use-case.ts',
      'auth/application/change-user-role.use-case.ts',
      'auth/application/permissions.ts',
    ];
    for (const rel of files) {
      const source = readFileSync(path.join(apiSrc, rel), 'utf8');
      const violations = importSpecifiers(source).flatMap((spec) => {
        const reason = forbiddenReason(spec);
        return reason ? [`${rel} → '${spec}' (${reason})`] : [];
      });
      assert.deepEqual(violations, [], rel);
    }
  });
});
