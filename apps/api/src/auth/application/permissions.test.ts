import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_PERMISSIONS, type Permission, type UserRole } from '../domain/auth-types.ts';
import { hasPermission } from './permissions.ts';

const ALL: Permission[] = ['tive:alert:write', 'tive:read', 'tive:sync:run', 'users:manage'];

describe('R5: matriz de permisos admin / monitorista (H1, H2)', () => {
  test('monitorista opera alertas y consulta Tive, sin conciliación ni gestión', () => {
    assert.deepEqual([...ROLE_PERMISSIONS.monitorista].sort(), ['tive:alert:write', 'tive:read']);
    assert.equal(hasPermission('monitorista', 'tive:alert:write'), true);
    assert.equal(hasPermission('monitorista', 'tive:read'), true);
    assert.equal(hasPermission('monitorista', 'tive:sync:run'), false);
    assert.equal(hasPermission('monitorista', 'users:manage'), false);
  });

  test('admin tiene los cuatro permisos', () => {
    assert.deepEqual([...ROLE_PERMISSIONS.admin].sort(), [...ALL].sort());
    for (const permission of ALL) {
      assert.equal(hasPermission('admin', permission), true, permission);
    }
  });

  test('la matriz solo declara roles y permisos conocidos', () => {
    assert.deepEqual(Object.keys(ROLE_PERMISSIONS).sort(), ['admin', 'monitorista']);
    for (const role of Object.keys(ROLE_PERMISSIONS) as UserRole[]) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        assert.ok((ALL as readonly string[]).includes(permission), `${role}:${permission}`);
      }
    }
  });
});
