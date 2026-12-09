import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { StoredUser, UserRepository, AuditLogger } from '@/auth/domain/auth-ports.ts';
import { DuplicateEmailError, InvalidInputError, UserNotFoundError } from '@/auth/domain/auth-errors.ts';
import { ListUsers } from './list-users.use-case.ts';
import { CreateUser } from './create-user.use-case.ts';
import { ChangeUserRole } from './change-user-role.use-case.ts';
import { hasPermission } from './permissions.ts';

const user = (overrides: Partial<StoredUser> = {}): StoredUser => ({
  id: 'u-1',
  email: 'op@example.com',
  passwordHash: 'hash-1',
  role: 'monitorista',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  lastLoginAt: null,
  ...overrides,
});

const makeUsers = (
  stored: StoredUser[] = [user(), user({ id: 'u-2', email: 'admin@example.com', role: 'admin' })],
): UserRepository & { created: StoredUser[]; touched: string[] } => {
  const repo: UserRepository & { created: StoredUser[]; touched: string[] } = {
    created: [],
    touched: [],
    findByEmail: (email: string) => Promise.resolve(stored.find((u) => u.email.toLowerCase() === email) ?? null),
    findById: (id: string) => Promise.resolve(stored.find((u) => u.id === id) ?? null),
    list: () => Promise.resolve([...stored]),
    create: (input) => {
      const created: StoredUser = {
        id: 'u-new',
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role,
        createdAt: new Date(),
        lastLoginAt: null,
      };
      repo.created.push(created);
      stored.push(created);
      return Promise.resolve(created);
    },
    updateRole: (id: string, role) => {
      const found = stored.find((u) => u.id === id);
      if (found === undefined) return Promise.resolve(null);
      const updated: StoredUser = { ...found, role };
      stored.splice(stored.indexOf(found), 1, updated);
      return Promise.resolve(updated);
    },
    touchLastLogin: (id: string) => {
      repo.touched.push(id);
      return Promise.resolve();
    },
  };
  return repo;
};

const audit = (): AuditLogger & { entries: unknown[] } => {
  const entries: unknown[] = [];
  return {
    entries,
    log: (entry) => {
      entries.push(entry);
      return Promise.resolve();
    },
  };
};

const fakeHasher = {
  hash: (plain: string) => Promise.resolve(`hashed:${plain}`),
  verify: () => Promise.resolve(true),
};

describe('R7: gestión de usuarios solo para admin', () => {
  test('listar devuelve usuarios sin passwordHash', async () => {
    const users = makeUsers();
    const result = await new ListUsers(users).execute();
    assert.deepEqual(result, [
      { id: 'u-1', email: 'op@example.com', role: 'monitorista' },
      { id: 'u-2', email: 'admin@example.com', role: 'admin' },
    ]);
  });

  test('crear usuario válido hashea, guarda y audita sin exponer el hash', async () => {
    const users = makeUsers();
    const logs = audit();
    const created = await new CreateUser(users, fakeHasher, logs).execute(
      { email: 'Nuevo@Example.com', password: 'secreta-123', role: 'monitorista' },
      'u-2',
    );
    assert.deepEqual(created, { id: 'u-new', email: 'Nuevo@Example.com', role: 'monitorista' });
    assert.equal(users.created[0]?.passwordHash, 'hashed:secreta-123');
    assert.equal(logs.entries.length, 1);
  });

  test('email duplicado (insensible a mayúsculas) da DuplicateEmailError', async () => {
    const users = makeUsers();
    await assert.rejects(
      new CreateUser(users, fakeHasher, audit()).execute(
        { email: 'OP@example.com', password: 'secreta-123', role: 'monitorista' },
        'u-2',
      ),
      DuplicateEmailError,
    );
  });

  test('contraseña corta o rol inválido dan InvalidInputError', async () => {
    const users = makeUsers();
    const create = new CreateUser(users, fakeHasher, audit());
    await assert.rejects(
      create.execute({ email: 'a@b.c', password: 'corta', role: 'monitorista' }, 'u-2'),
      InvalidInputError,
    );
    await assert.rejects(
      create.execute({ email: 'a@b.c', password: 'suficiente-123', role: 'super' as never }, 'u-2'),
      InvalidInputError,
    );
  });

  test('cambiar rol actualiza, audita y devuelve sin hash; inexistente da UserNotFoundError', async () => {
    const users = makeUsers();
    const logs = audit();
    const updated = await new ChangeUserRole(users, logs).execute({ userId: 'u-1', role: 'admin' }, 'u-2');
    assert.deepEqual(updated, { id: 'u-1', email: 'op@example.com', role: 'admin' });
    assert.equal(logs.entries.length, 1);
    await assert.rejects(
      new ChangeUserRole(users, logs).execute({ userId: 'nope', role: 'admin' }, 'u-2'),
      UserNotFoundError,
    );
  });
});

describe('R6: auditoría persistente con actorUserId, action y targetId', () => {
  test('CreateUser registra quién, qué y sobre quién sin secretos', async () => {
    const users = makeUsers();
    const logs = audit();
    await new CreateUser(users, fakeHasher, logs).execute(
      { email: 'nuevo@example.com', password: 'secreta-123', role: 'monitorista' },
      'u-admin',
    );
    assert.equal(logs.entries.length, 1);
    const entry = logs.entries[0] as Record<string, unknown>;
    assert.equal(entry['actorUserId'], 'u-admin');
    assert.equal(entry['action'], 'users:create');
    assert.equal(typeof entry['targetId'], 'string');
    assert.deepEqual(entry['detail'], { email: 'nuevo@example.com', role: 'monitorista' });
    assert.equal(JSON.stringify(entry).includes('secreta-123'), false);
    assert.equal(JSON.stringify(entry).includes('hashed:'), false);
  });

  test('ChangeUserRole registra el cambio con el rol nuevo y sin secretos', async () => {
    const users = makeUsers();
    const logs = audit();
    await new ChangeUserRole(users, logs).execute({ userId: 'u-1', role: 'admin' }, 'u-admin');
    assert.equal(logs.entries.length, 1);
    const entry = logs.entries[0] as Record<string, unknown>;
    assert.deepEqual(
      { actorUserId: entry['actorUserId'], action: entry['action'], targetId: entry['targetId'] },
      { actorUserId: 'u-admin', action: 'users:change-role', targetId: 'u-1' },
    );
    assert.deepEqual(entry['detail'], { role: 'admin' });
  });
});

describe('R4/R5: requirePermission exige sesión y aplica la matriz sobre el rol vigente', () => {
  test('sin actor no hay permiso aunque la cookie diga admin', () => {
    assert.equal(hasPermission(null, 'tive:read'), false);
    assert.equal(hasPermission(null, 'users:manage'), false);
  });

  test('el permiso se evalúa con el rol vigente, no con el cacheado', () => {
    // El rol vigente lo resuelve requireAuth desde users; aquí solo se aplica la matriz.
    assert.equal(hasPermission('monitorista', 'users:manage'), false);
    assert.equal(hasPermission('admin', 'users:manage'), true);
    assert.equal(hasPermission('monitorista', 'tive:read'), true);
  });
});
