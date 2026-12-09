import type { AuthUser, UserRole } from '@/auth/domain/auth-types.ts';
import type { AuditLogger, PasswordHasher, UserRepository } from '@/auth/domain/auth-ports.ts';
import { DuplicateEmailError, InvalidInputError } from '@/auth/domain/auth-errors.ts';

const VALID_ROLES: readonly string[] = ['admin', 'monitorista'];

/** Crea un usuario con rol y lo audita como `users:create` (R6, R7). */
export class CreateUser {
  private readonly users: UserRepository;
  private readonly passwords: PasswordHasher;
  private readonly audit: AuditLogger;

  constructor(users: UserRepository, passwords: PasswordHasher, audit: AuditLogger) {
    this.users = users;
    this.passwords = passwords;
    this.audit = audit;
  }

  async execute(
    input: { email: string; password: string; role: string },
    actorId: string,
  ): Promise<AuthUser> {
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    if (email === '' || !email.includes('@')) {
      throw new InvalidInputError('email inválido');
    }
    if (typeof input.password !== 'string' || input.password.length < 8) {
      throw new InvalidInputError('password debe tener al menos 8 caracteres');
    }
    if (!VALID_ROLES.includes(input.role)) {
      throw new InvalidInputError('role debe ser admin o monitorista');
    }
    const role = input.role as UserRole;
    const existing = await this.users.findByEmail(email.toLowerCase());
    if (existing !== null) {
      throw new DuplicateEmailError('el correo ya está registrado');
    }
    const created = await this.users.create({
      email,
      passwordHash: await this.passwords.hash(input.password),
      role,
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'users:create',
      targetId: created.id,
      detail: { email: created.email, role: created.role },
    });
    return { id: created.id, email: created.email, role: created.role };
  }
}
