import type { AuthUser } from '@/auth/domain/auth-types.ts';
import type { UserRepository } from '@/auth/domain/auth-ports.ts';
import { UserNotFoundError } from '@/auth/domain/auth-errors.ts';

/** Devuelve el perfil del usuario autenticado sin secretos (R3). */
export class GetCurrentUser {
  private readonly users: UserRepository;

  constructor(users: UserRepository) {
    this.users = users;
  }

  async execute(userId: string): Promise<AuthUser> {
    const stored = await this.users.findById(userId);
    if (stored === null) throw new UserNotFoundError('usuario no encontrado');
    return { id: stored.id, email: stored.email, role: stored.role };
  }
}
