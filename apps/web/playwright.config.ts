import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// La API y Postgres se leen del .env de la raíz (igual que `db:migrate` y `test:integration`).
process.loadEnvFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.env'));

// Suite web de #11 (R1, R7, R8, R10, R11, R12) + deuda de #9 (R1/R11 de auth-roles).
// Cada archivo levanta su API y su estático en puertos fijos (workers: 1).
export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  retries: 0,
  use: { ...devices['Desktop Chrome'] },
});
