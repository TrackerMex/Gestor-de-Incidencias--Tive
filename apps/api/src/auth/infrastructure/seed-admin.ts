import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { users } from '../../db/schema.ts';
import { createDbClient, type DbClient } from '../../db/client.ts';
import { ConfigError, loadSeedAdminConfig } from '../../config/config.ts';
import type { AuthUser } from '../domain/auth-types.ts';
import type { PasswordHasher } from '../domain/auth-ports.ts';
import { DrizzleUserRepository } from './drizzle-user-repository.ts';
import { ScryptPasswordHasher } from './scrypt-password-hasher.ts';

export interface SeedAdminInput {
  readonly adminEmail: string;
  readonly adminPassword: string;
}

/**
 * Crea o actualiza de forma idempotente el admin inicial (R12 de #9):
 * busca por `lower(email)`; si no existe lo crea con `role='admin'`, y si
 * existe actualiza `passwordHash` (scrypt) y fuerza `role='admin'`.
 * Nunca registra ni devuelve secretos.
 */
export async function seedAdmin(
  db: DbClient,
  passwords: PasswordHasher,
  input: SeedAdminInput,
): Promise<AuthUser> {
  const email = input.adminEmail.trim();
  const repo = new DrizzleUserRepository(db);
  const existing = await repo.findByEmail(email.toLowerCase());
  const passwordHash = await passwords.hash(input.adminPassword);
  if (existing === null) {
    const created = await repo.create({ email, passwordHash, role: 'admin' });
    return { id: created.id, email: created.email, role: created.role };
  }
  const updated = await db
    .update(users)
    .set({ passwordHash, role: 'admin' })
    .where(eq(users.id, existing.id))
    .returning();
  const row = updated[0];
  if (row === undefined) throw new Error('no se pudo actualizar el admin inicial');
  return { id: row.id, email: row.email, role: row.role as AuthUser['role'] };
}

const invokedAsScript =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedAsScript) {
  const connectionString = process.env.DATABASE_URL?.trim() ?? '';
  if (connectionString === '') {
    process.stderr.write('DATABASE_URL es obligatoria y no está definida\n');
    process.exit(1);
  }
  let input: SeedAdminInput;
  try {
    const parsed = loadSeedAdminConfig(process.env);
    input = { adminEmail: parsed.adminEmail, adminPassword: parsed.adminPassword };
  } catch (error) {
    const message = error instanceof ConfigError ? error.message : 'configuración inválida';
    process.stderr.write(`${message}\n`);
    process.exit(1);
  }
  const pool = new Pool({ connectionString });
  try {
    const created = await seedAdmin(createDbClient(pool), new ScryptPasswordHasher(), input);
    process.stdout.write(`admin inicial listo: ${created.email}\n`);
  } catch {
    // Mensaje genérico: nunca imprimir el hash, la contraseña ni el detalle de drizzle.
    process.stderr.write('no se pudo crear el admin inicial\n');
    process.exit(1);
  } finally {
    await pool.end();
  }
}
