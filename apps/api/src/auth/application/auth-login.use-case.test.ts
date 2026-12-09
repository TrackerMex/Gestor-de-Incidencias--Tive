import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type {
  StoredUser,
  UserRepository,
  PasswordHasher,
  SessionService,
  AuditLogger,
} from '@/auth/domain/auth-ports.ts';
import type { AuthUser } from '@/auth/domain/auth-types.ts';
import { InvalidCredentialsError, InvalidInputError } from '@/auth/domain/auth-errors.ts';
import { Login } from './login.use-case.ts';
import { GetCurrentUser } from './get-current-user.use-case.ts';

const user = (overrides: Partial<StoredUser> = {}): StoredUser => ({
  id: 'u-1',
  email: 'op@example.com',
  passwordHash: 'hash-1',
  role: 'monitorista',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  lastLoginAt: null,
  ...overrides,
});

interface Fakes {
  users: UserRepository & { touched: string[]; created: StoredUser[] };
  passwords: PasswordHasher;
  sessions: SessionService;
  issued: number;
}

const makeFakes = (stored: StoredUser | null = user(), validPassword = true): Fakes => {
  const fakes: Fakes = {
    users: {
      touched: [],
      created: [],
      findByEmail: () => Promise.resolve(stored),
      findById: () => Promise.resolve(stored),
      list: () => Promise.resolve(stored === null ? [] : [stored]),
      create: (input) => {
        const created: StoredUser = {
          id: 'u-new',
          email: input.email,
          passwordHash: input.passwordHash,
          role: input.role,
          createdAt: new Date(),
          lastLoginAt: null,
        };
        fakes.users.created.push(created);
        return Promise.resolve(created);
      },
      updateRole: () => Promise.resolve(stored),
      touchLastLogin: (id: string) => {
        fakes.users.touched.push(id);
        return Promise.resolve();
      },
    },
    passwords: {
      hash: (plain: string) => Promise.resolve(`hashed:${plain}`),
      verify: () => Promise.resolve(validPassword),
    },
    sessions: {
      issue: () => ({ token: 'tok-abc', maxAgeSeconds: 3600 }),
      verify: () => null,
    },
    issued: 0,
  };
  const sessions = fakes.sessions;
  fakes.sessions = {
    ...sessions,
    issue: (u: AuthUser) => {
      fakes.issued += 1;
      return sessions.issue(u);
    },
  };
  return fakes;
};

describe('R2: Login valida credenciales y emite sesión', () => {
  test('credenciales válidas devuelven usuario sin hash, actualizan login y emiten token', async () => {
    const fakes = makeFakes();
    const login = new Login(fakes.users, fakes.passwords, fakes.sessions);
    const result = await login.execute({ email: 'OP@example.com', password: 'secreta-123' });
    assert.deepEqual(result.user, { id: 'u-1', email: 'op@example.com', role: 'monitorista' });
    assert.equal(result.token, 'tok-abc');
    assert.deepEqual(fakes.users.touched, ['u-1']);
    assert.equal(fakes.issued, 1);
    assert.ok(!('passwordHash' in result.user));
  });

  test('usuario inexistente o contraseña inválida dan InvalidCredentials genérico', async () => {
    const missing = makeFakes(null);
    await assert.rejects(
      new Login(missing.users, missing.passwords, missing.sessions).execute({
        email: 'x@y.z',
        password: 'secreta-123',
      }),
      InvalidCredentialsError,
    );
    const wrong = makeFakes(user(), false);
    await assert.rejects(
      new Login(wrong.users, wrong.passwords, wrong.sessions).execute({
        email: 'op@example.com',
        password: 'mala-123456',
      }),
      (error: unknown) => {
        assert.ok(error instanceof InvalidCredentialsError);
        assert.equal((error as Error).message.includes('op@example.com'), false);
        return true;
      },
    );
  });

  test('email o password vacíos dan InvalidInputError (el 400 lo pone la ruta)', async () => {
    const fakes = makeFakes();
    const login = new Login(fakes.users, fakes.passwords, fakes.sessions);
    await assert.rejects(login.execute({ email: '  ', password: 'secreta-123' }), InvalidInputError);
    await assert.rejects(login.execute({ email: 'a@b.c', password: '' }), InvalidInputError);
  });
});

describe('R3: GetCurrentUser devuelve el perfil sin secretos', () => {
  test('usuario existente devuelve id, email y rol', async () => {
    const fakes = makeFakes();
    const result = await new GetCurrentUser(fakes.users).execute('u-1');
    assert.deepEqual(result, { id: 'u-1', email: 'op@example.com', role: 'monitorista' });
  });
});
