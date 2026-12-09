import { eq, sql } from 'drizzle-orm';
import { users } from '@/db/schema.ts';
import type { DbClient } from '@/db/client.ts';
import type { StoredUser, UserRepository } from '@/auth/domain/auth-ports.ts';
import type { UserRole } from '@/auth/domain/auth-types.ts';
import { DuplicateEmailError } from '@/auth/domain/auth-errors.ts';

/** Códigos SQLSTATE de postgres anidados en `cause` por drizzle. */
const pgCode = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null || !('cause' in error)) return undefined;
  const cause = (error as { cause?: unknown }).cause;
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) return undefined;
  return typeof (cause as { code?: unknown }).code === 'string' ? (cause as { code: string }).code : undefined;
};

/** Persistencia de usuarios sobre `users` (#2) sin exponer secretos en errores. */
export class DrizzleUserRepository implements UserRepository {
  private readonly db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  private static row(row: typeof users.$inferSelect): StoredUser {
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.passwordHash,
      role: row.role as StoredUser['role'],
      createdAt: row.createdAt,
      lastLoginAt: row.lastLoginAt,
    };
  }

  async findByEmail(emailLower: string): Promise<StoredUser | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${emailLower.toLowerCase()}`)
      .limit(1);
    const row = rows[0];
    return row === undefined ? null : DrizzleUserRepository.row(row);
  }

  async findById(id: string): Promise<StoredUser | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    const row = rows[0];
    return row === undefined ? null : DrizzleUserRepository.row(row);
  }

  async list(): Promise<StoredUser[]> {
    const rows = await this.db.select().from(users).orderBy(users.createdAt, users.id);
    return rows.map(DrizzleUserRepository.row);
  }

  async create(input: { email: string; passwordHash: string; role: UserRole }): Promise<StoredUser> {
    try {
      const inserted = await this.db
        .insert(users)
        .values({ email: input.email, passwordHash: input.passwordHash, role: input.role })
        .returning();
      const row = inserted[0];
      if (row === undefined) throw new Error('no se creó el usuario');
      return DrizzleUserRepository.row(row);
    } catch (error) {
      if (pgCode(error) === '23505') {
        throw new DuplicateEmailError('el correo ya está registrado');
      }
      // Nunca filtrar el hash ni los valores: el mensaje de drizzle incluye los parámetros.
      throw new Error('no se pudo crear el usuario');
    }
  }

  async updateRole(id: string, role: UserRole): Promise<StoredUser | null> {
    try {
      const updated = await this.db.update(users).set({ role }).where(eq(users.id, id)).returning();
      const row = updated[0];
      return row === undefined ? null : DrizzleUserRepository.row(row);
    } catch {
      throw new Error('no se pudo actualizar el usuario');
    }
  }

  async touchLastLogin(id: string, at: Date): Promise<void> {
    try {
      await this.db.update(users).set({ lastLoginAt: at }).where(eq(users.id, id));
    } catch {
      throw new Error('no se pudo actualizar el usuario');
    }
  }
}
