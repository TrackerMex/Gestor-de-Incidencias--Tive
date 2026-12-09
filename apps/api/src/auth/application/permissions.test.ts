import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_PERMISSIONS, type Permission, type UserRole } from '@/auth/domain/auth-types.ts';
import { hasPermission } from './permissions.ts';

const ALL: Permission[] = [
  'tive:alert:write',
  'tive:read',
  'tive:sync:run',
  'users:manage',
  'catalog:manage',
  'incidents:export',
  'audit:read',
];

describe('R10: matriz de permisos con incidents:export (matriz R5 de #9)', () => {
  test('monitorista opera alertas y consulta Tive, sin conciliación, gestión ni catálogo', () => {
    assert.deepEqual([...ROLE_PERMISSIONS.monitorista].sort(), ['incidents:export', 'tive:alert:write', 'tive:read']);
    assert.equal(hasPermission('monitorista', 'tive:alert:write'), true);
    assert.equal(hasPermission('monitorista', 'tive:read'), true);
    assert.equal(hasPermission('monitorista', 'incidents:export'), true);
    assert.equal(hasPermission('monitorista', 'tive:sync:run'), false);
    assert.equal(hasPermission('monitorista', 'users:manage'), false);
    assert.equal(hasPermission('monitorista', 'catalog:manage'), false);
  });

  test('admin tiene todos los permisos incluido catalog:manage (R10 de #12)', () => {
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

test('R1 (#18): audit:read solo para admin', () => {
  assert.equal(hasPermission('admin', 'audit:read'), true);
  assert.equal(hasPermission('monitorista', 'audit:read'), false);
});
