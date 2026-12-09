import type { AuthUser } from '@/auth/domain/auth-types.ts';
import type { UserRepository } from '@/auth/domain/auth-ports.ts';

/** Lista usuarios sin exponer hashes (R7). */
export class ListUsers {
  private readonly users: UserRepository;

  constructor(users: UserRepository) {
    this.users = users;
  }

  async execute(): Promise<AuthUser[]> {
    const stored = await this.users.list();
    return stored.map((u) => ({ id: u.id, email: u.email, role: u.role }));
  }
}
