import type { AuthUser } from '@/auth/domain/auth-types.ts';
import type { PasswordHasher, SessionService, UserRepository } from '@/auth/domain/auth-ports.ts';
import { InvalidCredentialsError, InvalidInputError } from '@/auth/domain/auth-errors.ts';

export interface LoginResult {
  readonly user: AuthUser;
  readonly token: string;
  readonly maxAgeSeconds: number;
}

/** Inicia sesión: valida, verifica con `scrypt` y emite la cookie firmada (R2). Nunca revela si el correo existe. */
export class Login {
  private readonly users: UserRepository;
  private readonly passwords: PasswordHasher;
  private readonly sessions: SessionService;

  constructor(users: UserRepository, passwords: PasswordHasher, sessions: SessionService) {
    this.users = users;
    this.passwords = passwords;
    this.sessions = sessions;
  }

  async execute(input: { email: string; password: string }): Promise<LoginResult> {
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (email === '' || password === '') {
      throw new InvalidInputError('email y password son obligatorios');
    }
    const stored = await this.users.findByEmail(email.toLowerCase());
    if (stored === null || !(await this.passwords.verify(password, stored.passwordHash))) {
      throw new InvalidCredentialsError('credenciales inválidas');
    }
    await this.users.touchLastLogin(stored.id, new Date());
    const user: AuthUser = { id: stored.id, email: stored.email, role: stored.role };
    const issued = this.sessions.issue(user);
    return { user, token: issued.token, maxAgeSeconds: issued.maxAgeSeconds };
  }
}
