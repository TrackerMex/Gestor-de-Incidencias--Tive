import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Client } from 'pg';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '../../api/src/db/test-helpers.ts';
import { queryDb, seedDashboard, startApi, startWeb } from './helpers/servers.ts';
import { stubTiles } from './helpers/tiles.ts';

const API_PORT = 47255;
const WEB_PORT = 57255;
const SECRET = 'web-prototype-extras-secret-32-chars!!';
const dbUrl = scratchDatabaseUrl('web-prototype-extras');
const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const shotsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'screenshots');

const ID_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ID_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ID_SIM = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const FAKE_AUDIO = (): void => {
  const define = (key: string, value: unknown): void => {
    Object.defineProperty(window, key, { value, configurable: true, writable: true });
  };
  define('__spoken', [] as Array<{ text: string; lang: string }>);
  define('__oscillators', [] as Array<number>);
  const voices = [
    { name: 'Mónica', lang: 'es-MX', voiceURI: 'mock-mx' },
    { name: 'Jorge', lang: 'es-US', voiceURI: 'mock-us' },
  ];
  define('__speech', {
    setVoices: (next: Array<{ name: string; lang: string; voiceURI: string }>) => {
      voices.length = 0;
      voices.push(...next);
    },
  });
  const spoken = (window as unknown as { __spoken: Array<{ text: string; lang: string }> }).__spoken;
  const started = (window as unknown as { __oscillators: Array<number> }).__oscillators;
  define('speechSynthesis', {
    getVoices: () => [...voices],
    speak: (utterance: { text: string; lang: string; onend?: (() => void) | null; onerror?: (() => void) | null }) => {
      spoken.push({ text: utterance.text, lang: utterance.lang });
      setTimeout(() => utterance.onend?.(), 0);
    },
    cancel: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  define(
    'AudioContext',
    class {
      state = 'suspended';
      destination = {};
      currentTime = 0;
      async resume(): Promise<void> {
        this.state = 'running';
      }
      createOscillator(): Record<string, unknown> {
        const param = { value: 0 };
        return {
          frequency: param,
          connect: () => {},
          start: () => {
            started.push(param.value);
          },
          stop: () => {},
        };
      }
      createGain(): Record<string, unknown> {
        const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
        return { gain: param, connect: () => {} };
      }
    },
  );
};

async function insertArrival(
  incidentId: string,
  deviceId: string,
  alertId: string | null,
  alertType: string | null,
  origin: string | null,
): Promise<void> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (alertId !== null) {
      await client.query(
        `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ($1, false, $2, now(), $3, '{"n":1}') ON CONFLICT DO NOTHING`,
        [alertId, deviceId, alertType],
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

/** Línea base del consumidor (GET sin `after`): el cursor ya está fijado. */
async function waitForBaseline(page: Page): Promise<void> {
  await page.waitForResponse(
    (response) =>
      response.url().includes('/api/dashboard/incident-arrivals') &&
      !response.url().includes('after=') &&
      response.ok(),
    { timeout: 15000 },
  );
}

/** El lote incremental posterior ya trae el alta insertada. */
async function waitForArrivalSeen(page: Page, incidentId: string): Promise<void> {
  await page.waitForResponse(
    async (response) => {
      if (!response.url().includes('/api/dashboard/incident-arrivals?after=')) return false;
      try {
        const body = (await response.json()) as { items?: Array<{ incidentId?: string }> };
        return body.items?.some((item) => item.incidentId === incidentId) ?? false;
      } catch {
        return false;
      }
    },
    { timeout: 15000 },
  );
}

/** R3–R9 de #19: franja, selección visual, voz y sonidos en la consola. */
test.describe('R3–R9: extras del prototipo en la consola', () => {
  let stopApi: (() => Promise<void>) | undefined;
  let stopWeb: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    await createScratchDb(dbUrl);
    if (runDbMigrate(dbUrl) !== 0) throw new Error('migración fallida');
    await seedDashboard(dbUrl, {});
    await queryDb(
      dbUrl,
      `INSERT INTO alert_catalog (alert_type, label, severity, protocol_steps, response_target_minutes) VALUES
       ('TEMP_HIGH', 'Temperatura alta', 'critica', '[]', 30),
       ('pressure', 'Presión', 'relevante', '[]', 30)`,
    );
    await insertArrival(ID_A, 'dev-a', 'AL-A', 'TEMP_HIGH', 'webhook');
    await insertArrival(ID_B, 'dev-b', 'AL-B', 'pressure', 'webhook');
    await queryDb(
      dbUrl,
      `INSERT INTO alerts (alert_id, is_closed, device_id, occurred_at, alert_type, raw) VALUES ('AL-SIM', false, 'dev-sim', now(), 'TEMP_HIGH', '{"IsSimulation":true}') ON CONFLICT DO NOTHING`,
    );
    await insertArrival(ID_SIM, 'dev-sim', 'AL-SIM', 'TEMP_HIGH', 'webhook');
    ({ stop: stopApi } = await startApi(dbUrl, API_PORT, {}));
    ({ stop: stopWeb } = await startWeb(distDir, WEB_PORT, `http://127.0.0.1:${API_PORT}`));
  });

  test.afterAll(async () => {
    await stopWeb?.();
    await stopApi?.();
    await dropScratchDb(dbUrl);
  });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(FAKE_AUDIO);
  });

  async function axeSerious(page: Page): Promise<string[]> {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
  }

  async function openVoices(page: Page): Promise<void> {
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByLabel('Avisos audibles')).toBeVisible();
    if ((await page.getByRole('button', { name: 'Voz del navegador' }).count()) === 0) {
      await page.getByRole('button', { name: 'Avisos' }).click();
    }
  }

  test('R3: franja con severidad, dispositivo y evento; simulación señalada; sin selección no hay franja', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${ID_A}`);
    const strip = page.getByLabel('Incidencia seleccionada');
    await expect(strip).toContainText('Crítica');
    await expect(strip).toContainText('dev-a');
    await expect(strip).toContainText('Temperatura alta');
    await expect(strip).not.toContainText('Simulación');
    expect(await axeSerious(page)).toEqual([]);
    await page.screenshot({
      path: path.join(shotsDir, 'main-franja-oscuro.png'),
      animations: 'disabled',
      caret: 'hide',
    });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/incidents/${ID_SIM}?view=simulations`);
    await expect(page.getByLabel('Incidencia seleccionada')).toContainText('Simulación');
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await expect(page.getByLabel('Incidencia seleccionada')).toHaveCount(0);
    await expect(page.getByLabel('Cola de incidencias')).toBeVisible();
  });

  test('R4: el alta visible selecciona el detalle sin entrada en el historial ni robo de foco', async ({ page }) => {
    const baseline = waitForBaseline(page);
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await baseline;
    await page.getByRole('link', { name: ID_A }).click();
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/incidents/${ID_A}`);
    await page.getByRole('button', { name: 'Actualizar ahora' }).click();
    const before = await page.evaluate(() => window.history.length);
    await insertArrival('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'dev-d', 'AL-D', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd');
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/incidents/dddddddd-dddd-4ddd-8ddd-dddddddddddd`);
    await expect(page.getByLabel('Incidencia seleccionada')).toContainText('dev-d');
    expect(await page.evaluate(() => window.history.length)).toBe(before);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')).toBe(
      'Actualizar ahora',
    );
  });

  test('R4: sin detalle abierto el alta visible solo se resalta, sin navegar (convive con #11 R10)', async ({
    page,
  }) => {
    const baseline = waitForBaseline(page);
    await stubTiles(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await baseline;
    await insertArrival('ddddddd0-dddd-4ddd-8ddd-dddddddddddd', 'dev-d0', 'AL-D0', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, 'ddddddd0-dddd-4ddd-8ddd-dddddddddddd');
    await expect(page.locator('.q-row.new-arrival')).toContainText('dev-d0');
    await expect(page).toHaveURL(`http://127.0.0.1:${WEB_PORT}/`);
  });

  test('R5: con foco en edición oculta no selecciona; la píldora da acceso explícito y no hay selección atrasada', async ({
    page,
  }) => {
    const baseline = waitForBaseline(page);
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await baseline;
    await page.locator('#cola-buscar').click();
    await page.locator('#cola-buscar').fill('zzz-sin-coincidencia');
    await page.locator('#cola-buscar').press('Enter');
    await expect(page).toHaveURL(/q=zzz-sin-coincidencia/);
    await page.locator('#cola-buscar').click();
    await insertArrival('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'dev-e', 'AL-E', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
    await expect(page.getByRole('button', { name: 'Nueva incidencia' })).toBeVisible();
    await expect(page).toHaveURL(/q=zzz-sin-coincidencia/);
    await page.getByRole('button', { name: 'Nueva incidencia' }).click();
    await expect(page).toHaveURL(/\/incidents\/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee/);
  });

  test('R5: tras salir del editor no se aplica la selección atrasada', async ({ page }) => {
    const baseline = waitForBaseline(page);
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
    await baseline;
    await page.locator('#cola-buscar').click();
    await page.locator('#cola-buscar').fill('zzz-sin-coincidencia');
    await page.locator('#cola-buscar').press('Enter');
    await page.locator('#cola-buscar').click();
    await insertArrival('ffffffff-ffff-4fff-8fff-ffffffffffff', 'dev-f', 'AL-F', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, 'ffffffff-ffff-4fff-8fff-ffffffffffff');
    await expect(page.getByRole('button', { name: 'Nueva incidencia' })).toBeVisible();
    await page.locator('body').click();
    await page.waitForTimeout(2500);
    await expect(page).toHaveURL(/q=zzz-sin-coincidencia/);
    await expect(page.getByRole('button', { name: 'Nueva incidencia' })).toBeVisible();
  });

  test('R5: alta fuera del filtro se anuncia con píldora', async ({ page }) => {
    const baseline = waitForBaseline(page);
    await stubTiles(page);
    await page.goto(`http://127.0.0.1:${WEB_PORT}/?q=zzz-sin-coincidencia`);
    await baseline;
    await expect(page.getByText('Sin incidencias')).toBeVisible();
    await insertArrival('11111111-2222-4333-8444-555555555555', 'dev-g', 'AL-G', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, '11111111-2222-4333-8444-555555555555');
    await expect(page).toHaveURL(/q=zzz-sin-coincidencia/);
    await expect(page.getByRole('button', { name: 'Nueva incidencia' })).toBeVisible();
  });

  test('R6: selector de voz con automática y españolas, la elección se recuerda', async ({ page }) => {
    await openVoices(page);
    const select = page.getByLabel('Voz del navegador');
    await expect(select).toBeVisible();
    await expect(select.getByRole('option', { name: 'Automática' })).toBeAttached();
    await expect(select.getByRole('option', { name: /Mónica/ })).toBeAttached();
    await select.selectOption({ label: 'Mónica (es-MX)' });
    await expect
      .poll(async () => page.evaluate(() => window.localStorage.getItem('tive-voice-uri')), { timeout: 5000 })
      .toBe('mock-mx');
    await page.reload();
    await stubTiles(page);
    await expect(page.getByLabel('Avisos audibles')).toBeVisible();
    await page.getByRole('button', { name: 'Avisos' }).click();
    await expect(page.getByLabel('Voz del navegador')).toHaveValue('mock-mx');
  });

  test('R7: Probar voz pronuncia la frase sin bitácora ni cambio de modo; en silencio informa', async ({ page }) => {
    await openVoices(page);
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await expect(page.getByText('Audio activado')).toBeVisible();
    await page.getByRole('button', { name: 'Probar voz' }).click();
    await expect
      .poll(
        async () => page.evaluate(() => (window as unknown as { __spoken: Array<{ text: string }> }).__spoken.length),
        { timeout: 5000 },
      )
      .toBe(1);
    const spoken = await page.evaluate(
      () => (window as unknown as { __spoken: Array<{ text: string; lang: string }> }).__spoken,
    );
    expect(spoken[0]).toEqual({ text: 'Prueba de voz del tablero.', lang: 'es-MX' });
    await expect(page.getByText('Bitácora de avisos (0)')).toBeVisible();
    await page.getByRole('button', { name: 'Silenciada' }).click();
    await page.getByRole('button', { name: 'Probar voz' }).click();
    await expect(page.getByText('Activa el audio para probar la voz.')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __spoken: Array<unknown> }).__spoken.length)).toBe(1);
  });

  test('R8: sonidos distintos por familia y defecto sin archivos', async ({ page }) => {
    const baseline = waitForBaseline(page);
    await openVoices(page);
    await baseline;
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await insertArrival('22222222-3333-4444-8555-666666666666', 'dev-h', 'AL-H', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, '22222222-3333-4444-8555-666666666666');
    await expect
      .poll(
        async () => page.evaluate(() => (window as unknown as { __oscillators: Array<number> }).__oscillators.length),
        { timeout: 8000 },
      )
      .toBeGreaterThan(1);
    const temp = await page.evaluate(() =>
      (window as unknown as { __oscillators: Array<number> }).__oscillators.slice(),
    );
    expect(temp.slice(0, 2)).toEqual([660, 880]);
    await page.evaluate(() => {
      (window as unknown as { __oscillators: Array<number> }).__oscillators.length = 0;
    });
    await insertArrival('33333333-4444-4555-8666-777777777777', 'dev-i', 'AL-I', 'pressure', 'webhook');
    await waitForArrivalSeen(page, '33333333-4444-4555-8666-777777777777');
    await expect
      .poll(
        async () => page.evaluate(() => (window as unknown as { __oscillators: Array<number> }).__oscillators.length),
        { timeout: 8000 },
      )
      .toBeGreaterThan(0);
    const fallback = await page.evaluate(() =>
      (window as unknown as { __oscillators: Array<number> }).__oscillators.slice(),
    );
    expect(fallback[0]).toBe(600);
    expect(fallback).not.toEqual(temp);
  });

  test('R9: silenciada no suena ni habla aunque llegue un alta', async ({ page }) => {
    const baseline = waitForBaseline(page);
    await openVoices(page);
    await baseline;
    await page.getByRole('button', { name: 'Activar audio' }).click();
    await page.getByRole('button', { name: 'Silenciada' }).click();
    await insertArrival('44444444-5555-4666-8777-888888888888', 'dev-j', 'AL-J', 'TEMP_HIGH', 'webhook');
    await waitForArrivalSeen(page, '44444444-5555-4666-8777-888888888888');
    await page.waitForTimeout(2000);
    expect(
      await page.evaluate(() => (window as unknown as { __oscillators: Array<number> }).__oscillators.length),
    ).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __spoken: Array<unknown> }).__spoken.length)).toBe(0);
  });
});
