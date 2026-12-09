import type { AuthUser, UserRole } from '@/auth/domain/auth-types.ts';
import type { AuditLogger, UserRepository } from '@/auth/domain/auth-ports.ts';
import { InvalidInputError, UserNotFoundError } from '@/auth/domain/auth-errors.ts';

const VALID_ROLES: readonly string[] = ['admin', 'monitorista'];

/** Cambia el rol de un usuario y lo audita como `users:change-role` (R6, R7). */
export class ChangeUserRole {
  private readonly users: UserRepository;
  private readonly audit: AuditLogger;

  constructor(users: UserRepository, audit: AuditLogger) {
    this.users = users;
    this.audit = audit;
  }

  async execute(input: { userId: string; role: string }, actorId: string): Promise<AuthUser> {
    if (!VALID_ROLES.includes(input.role)) {
      throw new InvalidInputError('role debe ser admin o monitorista');
    }
    const updated = await this.users.updateRole(input.userId, input.role as UserRole);
    if (updated === null) {
      throw new UserNotFoundError('usuario no encontrado');
    }
    await this.audit.log({
      actorUserId: actorId,
      action: 'users:change-role',
      targetId: updated.id,
      detail: { role: updated.role },
    });
    return { id: updated.id, email: updated.email, role: updated.role };
  }
}
