import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Client } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { RECONCILIATION_ADVISORY_LOCK_KEY } from '../../api/src/reconciliation/infrastructure/postgres-reconciliation-lock.ts';
import { ScryptPasswordHasher } from '../../api/src/auth/infrastructure/scrypt-password-hasher.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47223;
const WEB_PORT = 57223;
const SECRET = 'recon-admin-secret-que-supera-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-recon');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const LAST_RUN_NOTE = JSON.stringify({
  v: 1,
  runId: 'run-semilla',
  reason: 'scheduled',
  status: 'partial',
  startedAt: '2026-12-07T00:00:00.000Z',
  finishedAt: '2026-12-07T00:05:00.000Z',
  shipmentsProcessed: 2,
  shipmentsFailed: 1,
  readingsRecovered: 10,
  alertsRecovered: 3,
  incidentsAffected: 1,
  parkedShipments: ['SP-1'],
  errors: [{ shipmentId: 'SX-9', code: 'tive_unavailable' }],
  discrepancies: [],
});

/** R8: vista «Administración → Conciliación» solo para admin, con hora de México. */
test.describe('R8: conciliación en administración', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    const hasher = new ScryptPasswordHasher();
    await seedDashboard(dbUrl, {
      users: [
        { email: 'admin@example.com', passwordHash: await hasher.hash('admin-12345678'), role: 'admin' },
        { email: 'mon@example.com', passwordHash: await hasher.hash('mon-12345678'), role: 'monitorista' },
      ],
    });
    await queryDb(
      dbUrl,
      `INSERT INTO sync_checkpoints (key, cursor_at, note) VALUES ('reconciliation:last_run', '2026-12-07T00:05:00.000Z', $1)`,
      [LAST_RUN_NOTE],
    );
    // Sin Tive real: base muerta para que las rondas fallen rápido sin red externa.
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {
      AUTH_SESSION_SECRET: SECRET,
      TIVE_CLIENT_ID: 'boot-client',
      TIVE_CLIENT_SECRET: 'boot-secret',
      TIVE_ACCOUNT_ID: '7',
      TIVE_API_BASE_URL: 'http://127.0.0.1:9',
    }));
    // #8 dispara una ronda temprana al arrancar que reescribe el resumen;
    // se espera a que termine y se vuelve a sembrar el estado fijado.
    const login = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin-12345678' }),
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] as string;
    const deadline = Date.now() + 15_000;
    for (;;) {
      const status = (await (
        await fetch(`http://127.0.0.1:${API_PORT}/api/reconciliation/status`, { headers: { cookie } })
      ).json()) as { lastRun: { runId: string } | null };
      if (status.lastRun !== null && status.lastRun.runId !== 'run-semilla') break;
      if (Date.now() >= deadline) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await queryDb(
      dbUrl,
      `INSERT INTO sync_checkpoints (key, cursor_at, note) VALUES ('reconciliation:last_run', '2026-12-07T00:05:00.000Z', $1)
       ON CONFLICT (key) DO UPDATE SET cursor_at = EXCLUDED.cursor_at, note = EXCLUDED.note`,
      [LAST_RUN_NOTE],
    );
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  async function loginAs(page: Page, email: string, password: string): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText(`${email} ·`)).toBeVisible();
  }

  test('sin sesión o monitorista la vista queda oculta y bloqueada', async ({ page }) => {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await expect(page.getByLabel('Conciliación')).toHaveCount(0);
    await loginAs(page, 'mon@example.com', 'mon-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await expect(page.getByText('Permisos insuficientes')).toBeVisible();
    await expect(page.getByLabel('Conciliación')).toHaveCount(0);
  });

  test('admin ve la última ronda en hora de México con apartados y errores', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Conciliación con Tive' })
      .click();
    const section = page.getByLabel('Conciliación');
    await expect(section).toBeVisible();
    // 2026-12-07T00:00:00Z es 2026-12-06 18:00 en México (invierno, UTC-6).
    await expect(section.getByText('2026-12-06 18:00:00')).toBeVisible();
    await expect(section.getByText('Parcial')).toBeVisible();
    await expect(section.getByText('SP-1')).toBeVisible();
    await expect(section.getByText('tive_unavailable')).toBeVisible();
    await expect(section.getByText('Hora de México')).toBeVisible();
  });

  test('«Conciliar ahora» acepta con 202, sondea y muestra el fin', async ({ page }) => {
    await loginAs(page, 'admin@example.com', 'admin-12345678');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: 'Conciliación con Tive' })
      .click();
    const section = page.getByLabel('Conciliación');
    await section.getByRole('button', { name: 'Conciliar ahora' }).click();
    await expect(section.getByText('Ronda iniciada')).toBeVisible();
    await expect(section.getByText('Sin ronda en curso')).toBeVisible({ timeout: 30_000 });
    await expect(section.getByText('Fallida')).toBeVisible();
  });

  test('ronda en curso avisa con 409 sin disparar otra', async ({ page }) => {
    const holder = new Client({ connectionString: dbUrl });
    await holder.connect();
    try {
      const held = await holder.query('SELECT pg_try_advisory_lock($1) AS held', [RECONCILIATION_ADVISORY_LOCK_KEY]);
      expect((held.rows[0] as Record<string, unknown>)['held']).toBe(true);
      await loginAs(page, 'admin@example.com', 'admin-12345678');
      await page.goto(`http://127.0.0.1:${WEB_PORT}/admin`);
      await page
        .getByRole('navigation', { name: 'Secciones de administración' })
        .getByRole('link', { name: 'Conciliación con Tive' })
        .click();
      const section = page.getByLabel('Conciliación');
      await section.getByRole('button', { name: 'Conciliar ahora' }).click();
      await expect(section.getByText('Ya hay una ronda en curso')).toBeVisible();
    } finally {
      await holder.query('SELECT pg_advisory_unlock($1)', [RECONCILIATION_ADVISORY_LOCK_KEY]);
      await holder.end();
    }
  });
});
