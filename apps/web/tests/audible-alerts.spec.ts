import { test, expect, type Page } from '@playwright/test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Client } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47225;
const WEB_PORT = 57225;
const dbUrl = scratchDatabaseUrl('web-audible');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const FAKE_AUDIO = (): void => {
  const windows = window as unknown as Record<string, unknown>;
  const define = (key: string, value: unknown): void => {
    Object.defineProperty(window, key, { value, configurable: true, writable: true });
  };
  define('__spoken', [] as Array<{ text: string; lang: string }>);
  const voices: Array<{ name: string; lang: string }> = [{ name: 'Mónica', lang: 'es-MX' }];
  const handlers: Record<string, Array<() => void>> = {};
  define('__speech', {
    setVoices: (next: Array<{ name: string; lang: string }>) => {
      voices.length = 0;
      voices.push(...next);
    },
    fire: (type: string) => {
      for (const handler of handlers[type] ?? []) handler();
    },
  });
  const spoken = windows['__spoken'] as Array<{ text: string; lang: string }>;
  define('speechSynthesis', {
    getVoices: () => [...voices],
    speak: (utterance: { text: string; lang: string; onend?: (() => void) | null; onerror?: (() => void) | null }) => {
      spoken.push({ text: utterance.text, lang: utterance.lang });
      setTimeout(() => utterance.onend?.(), 0);
    },
    cancel: () => {},
    addEventListener: (type: string, handler: () => void) => {
      handlers[type] = [...(handlers[type] ?? []), handler];
    },
    removeEventListener: () => {},
  });
  class FakeAudioContext {
    state = 'suspended';
    destination = {};
    currentTime = 0;
    constructor() {
      define('__ctx', this);
    }
    async resume(): Promise<void> {
      this.state = 'running';
    }
    createOscillator(): Record<string, unknown> {
      return {
        frequency: { value: 0 },
        connect: () => {},
        start: () => {},
        stop: () => {},
        set onended(handler: (() => void) | null) {
          if (handler !== null) setTimeout(handler, 0);
        },
      };
    }
    createGain(): Record<string, unknown> {
      const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
      return { gain: param, connect: () => {} };
    }
  }
  define('AudioContext', FakeAudioContext);
};

/** Inserta incidencia + alerta + evento de creación en una sola transacción. */
async function insertArrival(
  incidentId: string,
  deviceId: string,
  alertId: string | null,
  origin: string | null,
): Promise<void> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (alertId !== null) {
      await client.query(
        `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ($1, false, $2, now(), 'TEMP_HIGH', '{"n":1}') ON CONFLICT DO NOTHING`,
        [alertId, deviceId],
      );
    }
    await client.query(
      `INSERT INTO incidents (id, status, device_id, alert_id, opened_at) VALUES ($1, 'open', $2, $3, now())`,
      [incidentId, deviceId, alertId],
    );
    if (origin !== null) {
      await client.query(
        `INSERT INTO incident_events (incident_id, kind, occurred_at, detail) VALUES ($1, 'opened', now(), $2)`,
        [incidentId, JSON.stringify({ source: origin })],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

const spokenOf = async (page: Page): Promise<Array<{ text: string; lang: string }>> =>
  page.evaluate(() => (window as unknown as { __spoken: Array<{ text: string; lang: string }> }).__spoken);

function assertSpoken(spoken: Array<{ text: string; lang: string }>, text: string, lang: string): void {
  expect(spoken.map((s) => `${s.lang}|${s.text}`)).toContain(`${lang}|${text}`);
}

/** R1/R10/R12: avisos en el tablero público con audio y bitácora simulados. */
test.describe('avisos audibles en el tablero público', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;
  const tiveCalls: string[] = [];

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {});
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30)`,
    );
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {}));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
    expect(tiveCalls).toHaveLength(0);
  });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_AUDIO);
    page.on('request', (request) => {
      if (request.url().includes('tive.com')) tiveCalls.push(request.url());
    });
  });

  async function gotoBoard(page: Page): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByLabel('Avisos audibles')).toBeVisible();
    // Los controles viven en el menú «Avisos» de la cabecera (maqueta):
    // se abre una vez y queda abierto en la visita.
    if ((await page.getByRole('button', { name: 'Activar audio' }).count()) === 0) {
      await page.getByRole('button', { name: 'Avisos' }).click();
    }
  }

  test('R1/R12: selector, activación y bitácora visibles sin sesión y sin Tive', async ({ page }) => {
    await gotoBoard(page);
    const modos = page.getByRole('group', { name: 'Modalidad de avisos' });
    await expect(modos.getByRole('button', { name: 'Todas' })).toBeVisible();
    await expect(modos.getByRole('button', { name: 'Críticas y relevantes' })).toBeVisible();
    await expect(modos.getByRole('button', { name: 'Solo críticas' })).toBeVisible();
    await expect(modos.getByRole('button', { name: 'Silenciada' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activar audio' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Bitácora de avisos/ })).toBeVisible();
    await expect(page.getByLabel('Último aviso')).toHaveCount(0);
  });

  test('R7/R12: sin gesto no suena; con gesto anuncia voz, sonido y aviso visual', async ({ page }) => {
    await gotoBoard(page);
    await insertArrival('11111111-1111-4111-8111-111111111111', 'dev-1', 'AL-E2E-1', 'webhook');
    await page.waitForTimeout(1500);
    expect(await spokenOf(page)).toHaveLength(0);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await expect(page.getByText('Audio activado')).toBeVisible();
    await insertArrival('22222222-2222-4222-8222-222222222222', 'dev-1', 'AL-E2E-2', 'webhook');
    const notice = page.getByLabel('Último aviso');
    await expect(notice).toContainText('Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.');
    await expect(notice.getByRole('link')).toHaveAttribute('href', '/incidents/22222222-2222-4222-8222-222222222222');
    await expect.poll(() => spokenOf(page).then((spoken) => spoken.length), { timeout: 8000 }).toBe(1);
    const spoken = await spokenOf(page);
    expect(spoken).toHaveLength(1);
    assertSpoken(spoken, 'Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.', 'es-MX');
  });

  test('R6/R12: silenciada no suena ni encola; al volver suenan solo las nuevas', async ({ page }) => {
    await gotoBoard(page);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await page.getByRole('button', { name: 'Silenciada' }).click();
    await insertArrival('33333333-3333-4333-8333-333333333333', 'dev-1', 'AL-E2E-3', 'webhook');
    await page.waitForTimeout(1500);
    expect(await spokenOf(page)).toHaveLength(0);
    await page.getByRole('group', { name: 'Modalidad de avisos' }).getByRole('button', { name: 'Todas' }).click();
    await insertArrival('44444444-4444-4333-8444-444444444444', 'dev-1', 'AL-E2E-4', 'webhook');
    await expect(page.getByLabel('Último aviso')).toContainText('dev-1');
    await expect.poll(() => spokenOf(page).then((spoken) => spoken.length), { timeout: 8000 }).toBe(1);
    const spoken = await spokenOf(page);
    expect(spoken).toHaveLength(1);
    assertSpoken(spoken, 'Nueva incidencia Crítica. Temperatura alta. Dispositivo dev-1.', 'es-MX');
  });

  test('R9/R12: sin voces suena el pitido con aviso y el listado sigue operativo', async ({ page }) => {
    await gotoBoard(page);
    await page.evaluate(() => {
      (window as unknown as { __speech: { setVoices(v: unknown[]): void } }).__speech.setVoices([]);
    });
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await insertArrival('88888888-8888-4888-8888-888888888888', 'dev-1', 'AL-E2E-8', 'webhook');
    const notice = page.getByLabel('Último aviso');
    await expect(notice).toContainText('Voz no disponible');
    expect(await spokenOf(page)).toHaveLength(0);
    await expect(page.getByLabel('Lista de incidencias')).toBeVisible();
  });

  test('R10/R11: bitácora con hora de México, enlace y persistencia sin repetir audio', async ({ page }) => {
    await gotoBoard(page);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await insertArrival('55555555-5555-4555-8555-555555555555', 'dev-1', 'AL-E2E-5', 'webhook');
    await expect(page.getByLabel('Último aviso')).toBeVisible();
    await page.getByRole('button', { name: /Bitácora de avisos/ }).click();
    const log = page.getByLabel('Bitácora de avisos');
    await expect(log.getByText(/^Aviso emitido$/)).toBeVisible();
    await expect(log.getByText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/).first()).toBeVisible();
    await expect.poll(() => spokenOf(page).then((spoken) => spoken.length), { timeout: 8000 }).toBeGreaterThan(0);
    const before = (await spokenOf(page)).length;
    expect(before).toBeGreaterThan(0);
    await page.reload();
    await stubTiles(page);
    await expect(page.getByLabel('Avisos audibles')).toBeVisible();
    await page.getByRole('button', { name: 'Avisos' }).click();
    await page.getByRole('button', { name: /Bitácora de avisos/ }).click();
    await expect(page.getByLabel('Bitácora de avisos').getByText(/^Aviso emitido$/)).toBeVisible();
    expect(await spokenOf(page)).toHaveLength(0);
  });

  test('R14/R13: recuperada va a bitácora sin audio; simulada ni suena ni se registra', async ({ page }) => {
    await gotoBoard(page);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await queryDb(
      dbUrl,
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ('AL-SIM', false, 'dev-sim', now(), 'TEMP_HIGH', '{"IsSimulation":true}') ON CONFLICT DO NOTHING`,
    );
    await insertArrival('66666666-6666-4666-8666-666666666666', 'dev-sim', 'AL-SIM', 'webhook');
    await insertArrival('77777777-7777-4888-8888-888888888888', 'dev-1', 'AL-E2E-7', 'api');
    await page.getByRole('button', { name: /Bitácora de avisos/ }).click();
    const log = page.getByLabel('Bitácora de avisos');
    await expect(log.getByText('Recuperada por conciliación · sin audio')).toBeVisible();
    const spoken = await spokenOf(page);
    expect(spoken.filter((s) => s.text.includes('dev-sim'))).toHaveLength(0);
    expect(spoken).toHaveLength(0);
    // La simulada ni suena ni se registra: una sola entrada (la recuperada) y nada en storage.
    await expect(log.locator('li')).toHaveCount(1);
    const stored = await page.evaluate(
      () =>
        JSON.parse(window.sessionStorage.getItem('tive-audio-log') ?? '[]') as Array<{
          incidentId?: unknown;
          deviceId?: unknown;
        }>,
    );
    assert.deepEqual(
      stored.map((entry) => entry.deviceId),
      ['dev-1'],
    );
    assert.ok(
      !stored.some(
        (entry) => entry.deviceId === 'dev-sim' || entry.incidentId === '66666666-6666-4666-8666-666666666666',
      ),
    );
  });

  test('R3: lo llegado en un corte SSE va a bitácora sin audio al reconectar', async ({ page }) => {
    await gotoBoard(page);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    // Corte real: se detiene la API, entra un alta solo en Postgres y se rearranca.
    await stopApi?.();
    await insertArrival('99999999-9999-4999-8999-999999999999', 'dev-1', 'AL-E2E-9', 'webhook');
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {}));
    await page.getByRole('button', { name: /Bitácora de avisos/ }).click();
    const log = page.getByLabel('Bitácora de avisos');
    await expect(log.getByText('Alta durante desconexión · sin audio')).toBeVisible({ timeout: 30_000 });
    expect(await spokenOf(page)).toHaveLength(0);
  });
});
