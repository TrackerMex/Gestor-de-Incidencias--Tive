import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { contrastRatio } from './helpers/contrast.ts';
import { startWeb } from './helpers/servers.ts';
import { fixture, id, now, rows, type Role } from './helpers/visual/fixture.ts';

/**
 * #25 `ui-dashboard-redesign` (TIV-25). Requisitos de la fase 1 (R1–R16) y las partes de
 * R32–R36 que tocan a esta fase. Todas las rutas `/api/**` se simulan con la fixture visual común.
 */
const firstPort = 57308;
let root: string;
let stop: () => Promise<void>;

test.beforeAll(async ({}, worker) => {
  const port = firstPort + worker.parallelIndex;
  root = `http://127.0.0.1:${port}`;
  ({ stop } = await startWeb(path.join(import.meta.dirname, '..', 'dist'), port, 'http://127.0.0.1:1'));
});
test.afterAll(async () => {
  await stop?.();
});

/** Abre una ruta con la fixture, el ancho, el tema y el rol pedidos. */
async function open(
  page: Page,
  route: string,
  { width = 1440, height = 900, theme = 'dark', role = null }: Partial<Viewport> = {},
  setup?: (page: Page) => Promise<void>,
) {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
  const data = await fixture(page, theme);
  data.identify(role);
  await setup?.(page);
  await page.goto(`${root}${route}`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  return data;
}
type Viewport = { width: number; height: number; theme: 'dark' | 'light'; role: Role };

test('R36 (#25): ningún test lee el CSSOM', () => {
  const tests = import.meta.dirname;
  const self = path.basename(import.meta.filename);
  const offenders: string[] = [];
  for (const file of readdirSync(tests, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || file === self) continue;
    const text = readFileSync(path.join(tests, file), 'utf8');
    for (const api of ['styleSheets', 'cssRules', 'cssText']) if (text.includes(api)) offenders.push(`${file}: ${api}`);
  }
  expect(offenders).toEqual([]);
});

/** Tokens de color de design.md, «Tokens de color». `--road` y `--road2` conservan los valores de #20. */
const DARK: Record<string, string> = {
  '--bg': '#0a0a0a',
  '--content': '#0c0c0e',
  '--panel': '#111113',
  '--panel2': '#18181b',
  '--hover': '#1c1c1f',
  '--selected': '#27272a',
  '--line': '#232327',
  '--outline': '#2e2e33',
  '--line2': '#71717a',
  '--text': '#fafafa',
  '--muted': '#a1a1aa',
  '--subtle': '#8f8f98',
  '--accent': '#e4e4e7',
  '--on-accent': '#0a0a0a',
  '--focus': '#a1a1aa',
  '--count-bg': '#3f3f46',
  '--chart-line': '#e4e4e7',
  '--chart-fill': 'rgb(228 228 231 / 35%)',
  '--pin-halo': '#0a0a0a',
  '--backdrop': 'rgb(0 0 0 / 60%)',
  '--map': '#111113',
  '--crit': '#ffb4b4',
  '--crit-bg': '#431d24',
  '--rel': '#f8d685',
  '--rel-bg': '#392d16',
  '--ord': '#a5e8d5',
  '--ord-bg': '#16382f',
  '--ok': '#c3eea6',
  '--ok-bg': '#294025',
  '--invalid-border': '#ff7d7d',
  '--road': '#38484b',
  '--road2': '#586d70',
};
const LIGHT: Record<string, string> = {
  '--bg': '#f1f1f3',
  '--content': '#fafafa',
  '--panel': '#ffffff',
  '--panel2': '#f4f4f5',
  '--hover': '#ececef',
  '--selected': '#e4e4e7',
  '--line': '#e4e4e7',
  '--outline': '#d4d4d8',
  '--line2': '#71717a',
  '--text': '#09090b',
  '--muted': '#52525b',
  '--subtle': '#63636b',
  '--accent': '#18181b',
  '--on-accent': '#fafafa',
  '--focus': '#52525b',
  '--count-bg': '#d4d4d8',
  '--chart-line': '#3f3f46',
  '--chart-fill': 'rgb(63 63 70 / 22%)',
  '--pin-halo': '#ffffff',
  '--backdrop': 'rgb(9 9 11 / 40%)',
  '--map': '#f4f4f5',
  '--crit': '#831d27',
  '--crit-bg': '#fce8e6',
  '--rel': '#6a4600',
  '--rel-bg': '#fff0ce',
  '--ord': '#145c49',
  '--ord-bg': '#e2f3ee',
  '--ok': '#315a12',
  '--ok-bg': '#edf7df',
  '--invalid-border': '#831d27',
  '--road': '#ffffff',
  '--road2': '#cfdad7',
};

/** Resuelve cada token del documento y cada valor esperado al mismo formato `rgb()` con una sonda. */
async function resolveTokens(page: Page, expected: Record<string, string>) {
  return page.evaluate((table) => {
    const probe = document.createElement('i');
    document.body.append(probe);
    const resolve = (value: string): string => {
      probe.style.color = '';
      probe.style.color = value;
      return value === '' ? '' : getComputedStyle(probe).color;
    };
    const root = getComputedStyle(document.documentElement);
    const actual: Record<string, string> = {};
    const wanted: Record<string, string> = {};
    for (const [name, value] of Object.entries(table)) {
      actual[name] = resolve(root.getPropertyValue(name).trim());
      wanted[name] = resolve(value);
    }
    probe.remove();
    return { actual, wanted };
  }, expected);
}

/** Colores literales de los `.svelte` y `.ts` de `apps/web/src` (sin tests) fuera del repliegue de un `var()`. */
function literalColors(): string[] {
  const src = path.join(import.meta.dirname, '..', 'src');
  const found: string[] = [];
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!/\.(svelte|ts)$/.test(file) || file.endsWith('.test.ts')) continue;
    const lines = readFileSync(path.join(src, file), 'utf8').split('\n');
    lines.forEach((line, index) => {
      const code = line.replace(/var\(--[\w-]+\s*,[^)\n]*\)/g, 'var()');
      for (const match of code.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g)) {
        found.push(`${file}:${index + 1}: ${match[0]}`);
      }
    });
  }
  return found;
}

async function toggleTheme(page: Page, to: 'light' | 'dark') {
  await page.getByRole('button', { name: to === 'light' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', to);
}

test('R1 (#25): tokens del tema oscuro y sin colores literales', async ({ page }) => {
  await open(page, '/');
  const { actual, wanted } = await resolveTokens(page, DARK);
  expect(actual).toEqual(wanted);
  expect(literalColors()).toEqual([]);
});

test('R2 (#25): tokens del tema claro y respuesta al puntero', async ({ page }) => {
  await open(page, '/');
  const pointer = async () => {
    const { actual } = await resolveTokens(page, { '--panel': '', '--panel2': '', '--hover': '', '--selected': '' });
    expect(actual['--hover']).not.toBe(actual['--panel']);
    expect(actual['--hover']).not.toBe(actual['--panel2']);
    expect(actual['--selected']).not.toBe(actual['--hover']);
  };
  await pointer();
  await toggleTheme(page, 'light');
  const { actual, wanted } = await resolveTokens(page, LIGHT);
  expect(actual).toEqual(wanted);
  await pointer();
});

test('R3 (#25): contraste de los pares de token en ambos temas', async ({ page }) => {
  await open(page, '/');
  for (const theme of ['dark', 'light'] as const) {
    if (theme === 'light') await toggleTheme(page, 'light');
    const { actual: t } = await resolveTokens(page, DARK);
    const color = (name: string) => t[name] as string;
    const surfaces = ['--bg', '--content', '--panel', '--panel2', '--hover', '--selected'];
    const failures: string[] = [];
    const check = (fg: string, bg: string, min: number, a = color(fg), b = color(bg)) => {
      const ratio = contrastRatio(a, b);
      if (ratio < min) failures.push(`${theme} ${fg} / ${bg}: ${ratio.toFixed(2)} < ${min}`);
    };
    for (const fg of ['--text', '--muted', '--subtle', '--accent', '--crit', '--rel', '--ord', '--ok'])
      for (const bg of surfaces) check(fg, bg, 4.5);
    for (const sev of ['--crit', '--rel', '--ord', '--ok']) check(sev, `${sev}-bg`, 4.5);
    check('--on-accent', '--accent', 4.5);
    check('--text', '--count-bg', 4.5);
    for (const fg of ['--line2', '--invalid-border', '--focus']) for (const bg of surfaces) check(fg, bg, 3);
    check('--accent', '--selected', 3);
    check('--accent', '--panel', 3);
    check('--chart-line', '--panel', 3);
    const tile = 'rgb(220, 229, 216)';
    for (const sev of ['--crit', '--rel', '--ord']) {
      const outer = Math.max(contrastRatio(color(sev), tile), contrastRatio(color('--pin-halo'), tile));
      if (outer < 3) failures.push(`${theme} pin ${sev} frente a la tesela: ${outer.toFixed(2)}`);
      check(sev, '--pin-halo', 3);
    }
    expect(failures).toEqual([]);
  }
});

/** Añade una incidencia resuelta a la cola para ver los tres estados de atención. */
async function withResolved(page: Page) {
  const resolved = {
    ...rows[2],
    id: '44445555-4444-4444-8444-444455556666',
    status: 'resolved',
    closedAt: now,
    simulation: false,
    deviceId: 'GPS-DE-PRUEBA-04',
  };
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents',
    (route) => route.fulfill({ json: { items: [rows[0], rows[1], resolved], nextCursor: null } }),
  );
}

const SEVERITY_TEXT: Record<string, string> = { critica: 'Crítica', relevante: 'Relevante', ordinaria: 'Ordinaria' };

test('R4 (#25): severidad y atención con nombre visible y aspecto único', async ({ page }) => {
  test.setTimeout(90_000);
  type Tag = { view: string; text: string; sev: string | null; look: string };
  const tags: Tag[] = [];
  const collect = async (view: string) => {
    await expect(page.locator('.sev').first()).toBeVisible();
    const found = await page.locator('.sev').evaluateAll(
      (elements, name) =>
        elements.map((element) => {
          const style = getComputedStyle(element);
          return {
            view: name,
            text: element.textContent?.trim() ?? '',
            sev: element.getAttribute('data-severity'),
            look: [style.borderRadius, style.fontSize, style.fontWeight, style.backgroundColor, style.color].join(' '),
          };
        }),
      view,
    );
    tags.push(...found);
  };

  const data = await open(page, '/', {}, withResolved);
  await expect(page.getByRole('link', { name: id })).toBeVisible();
  await collect('Monitoreo');
  const pills = await page.locator('.q-row .tag-status').evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      const icon = getComputedStyle(element, '::before');
      return {
        text: element.textContent?.trim() ?? '',
        look: [style.fontSize, style.fontWeight, element.getBoundingClientRect().height].join(' '),
        icon: icon.content !== 'none' && parseFloat(icon.width) >= 10,
      };
    }),
  );
  expect(new Set(pills.map(({ text }) => text))).toEqual(new Set(['Sin atender', 'En progreso', 'Resuelta']));
  expect(pills.every(({ icon }) => icon)).toBe(true);
  expect(new Set(pills.map(({ look }) => look)).size).toBe(1);

  await page.goto(`${root}/incidents/${id}`);
  await expect(page.locator('#detTitle')).toBeVisible();
  await collect('Detalle');
  await page.goto(`${root}/analytics`);
  await expect(page.getByRole('list', { name: 'KPIs' })).toBeVisible();
  await collect('Analítica');
  await page.goto(`${root}/muro`);
  await expect(page.locator('.wall .kpi')).toHaveCount(5);
  await collect('Modo muro');
  data.identify('admin');
  await page.goto(`${root}/admin`);
  await page
    .getByRole('navigation', { name: 'Secciones de administración' })
    .getByRole('link', { name: /Catálogo de severidad/ })
    .click();
  await expect(page.getByRole('cell', { name: /ShipmentArriveDepart/ })).toBeVisible();
  await collect('Catálogo');
  data.identify(null);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/`);
  await expect(page.getByRole('heading', { name: 'Alertas' })).toBeVisible();
  await collect('Guardia');

  for (const view of ['Monitoreo', 'Detalle', 'Analítica', 'Modo muro', 'Catálogo', 'Guardia'])
    expect(
      tags.some((tag) => tag.view === view),
      view,
    ).toBe(true);
  expect(tags.filter(({ sev, text }) => sev === null || SEVERITY_TEXT[sev] !== text)).toEqual([]);
  for (const sev of Object.keys(SEVERITY_TEXT)) {
    const looks = new Set(tags.filter((tag) => tag.sev === sev).map(({ look }) => look));
    expect([...looks], sev).toHaveLength(1);
  }
});

/** Escala tipográfica de design.md, «Tipografía», en px. */
const TYPE_SCALE = [12, 13, 14, 16, 17, 18, 20, 24, 28, 48, 56];

/** Elementos con texto propio, fuera de Leaflet, cuyo tamaño de letra computado no está en la escala. */
async function offScale(page: Page) {
  return page.evaluate((scale) => {
    const found = new Set<string>();
    for (const element of document.body.querySelectorAll('*')) {
      if (element.closest('.leaflet-container') !== null || element.getClientRects().length === 0) continue;
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (text === '') continue;
      const size = parseFloat(getComputedStyle(element).fontSize);
      if (!scale.includes(Math.round(size * 100) / 100)) {
        const name = `${element.tagName.toLowerCase()}${[...element.classList].map((c) => `.${c}`).join('')}`;
        found.add(`${name} ${size}px «${text.slice(0, 24)}»`);
      }
    }
    return [...found];
  }, TYPE_SCALE);
}

/** Espera la carga de la vista de cada ruta usada en R5. */
async function settled(page: Page, route: string) {
  if (route === '/analytics') await expect(page.getByRole('list', { name: 'KPIs' })).toBeVisible();
  else if (route === '/admin')
    await expect(page.getByRole('navigation', { name: 'Secciones de administración' })).toBeVisible();
  else if (route.startsWith('/incidents/')) await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
  else await expect(page.locator('.sev').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

test('R5 (#25): familias locales, escala tipográfica y tamaño de letra del usuario', async ({ page }) => {
  test.setTimeout(120_000);
  const foreign: string[] = [];
  page.on('request', (request) => {
    if (!['font', 'stylesheet'].includes(request.resourceType())) return;
    if (new URL(request.url()).origin !== root) foreign.push(request.url());
  });
  const data = await open(page, '/');
  await settled(page, '/');
  const faces = await page.evaluate(async () => {
    for (const weight of ['400', '500', '600']) await document.fonts.load(`${weight} 1em Inter`);
    for (const weight of ['400', '600']) await document.fonts.load(`${weight} 1em "IBM Plex Mono"`);
    return [...document.fonts].map((face) => ({
      family: face.family.replaceAll('"', ''),
      weight: face.weight,
      status: face.status,
    }));
  });
  const loaded = (family: string, weight: string) =>
    faces.some((face) => face.family === family && face.weight === weight && face.status === 'loaded');
  for (const weight of ['400', '500', '600']) expect(loaded('Inter', weight), `Inter ${weight}`).toBe(true);
  for (const weight of ['400', '600']) expect(loaded('IBM Plex Mono', weight), `Plex Mono ${weight}`).toBe(true);
  expect(faces.filter((face) => face.family === 'IBM Plex Sans')).toEqual([]);
  expect(faces.filter((face) => face.family === 'IBM Plex Mono' && face.weight === '500')).toEqual([]);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^Inter\b/);

  const outside: string[] = [];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', `/incidents/${id}`, '/analytics', '/admin']) {
      data.identify(route === '/admin' ? 'admin' : null);
      await page.goto(`${root}${route}`);
      await settled(page, route);
      outside.push(...(await offScale(page)).map((entry) => `${width} ${route}: ${entry}`));
    }
  }
  expect(outside).toEqual([]);

  data.identify(null);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}/incidents/${id}`);
    await settled(page, `/incidents/${id}`);
    const scaled = await page.evaluate(() => {
      document.documentElement.style.fontSize = '20px';
      return {
        body: getComputedStyle(document.body).fontSize,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(scaled.body, `${width}`).toBe('17.5px');
    expect(scaled.overflow, `${width}`).toBeLessThanOrEqual(1);
  }
  expect(foreign).toEqual([]);
});

/** Radios admitidos por R6, en el formato de `getComputedStyle`. */
const RADII = ['0px', '7px', '8px', '10px', '12px', '14px', '999px', '50%'];

/** Esquinas con un radio fuera de la geometría de R6, salvo el interior de Leaflet y uPlot. */
async function offRadius(page: Page) {
  return page.evaluate((radii) => {
    const found = new Set<string>();
    for (const element of document.querySelectorAll('body *')) {
      if (element.closest('.leaflet-container, .uplot') !== null || element.getClientRects().length === 0) continue;
      const style = getComputedStyle(element);
      for (const corner of [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ]) {
        if (corner.split(' ').every((value) => radii.includes(value))) continue;
        const name = `${element.tagName.toLowerCase()}${[...element.classList].map((c) => `.${c}`).join('')}`;
        found.add(`${name}: ${corner}`);
      }
    }
    return [...found];
  }, RADII);
}

/** Controles del catálogo de R16 visibles por debajo de 44 px (alto, y ancho en los de icono). */
async function smallControls(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const selector = [
      'button',
      'select',
      'textarea',
      'input:not([type="checkbox"], [type="radio"], [type="hidden"])',
      'nav a',
    ].join(', ');
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (element.closest('.leaflet-container, .uplot') !== null) continue;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (box.width === 0 || style.visibility === 'hidden') continue;
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 30) ?? '';
      if (box.height < 43.5) found.push(`${element.tagName.toLowerCase()} «${name}» alto ${box.height.toFixed(1)}`);
      const iconOnly = element.tagName === 'BUTTON' && (element.textContent?.trim() ?? '') === '';
      if (iconOnly && box.width < 43.5) found.push(`button «${name}» ancho ${box.width.toFixed(1)}`);
    }
    return found;
  });
}

test('R6 (#25): radios por tipo, radios admitidos, movimiento reducido y objetivos de 44 px', async ({ page }) => {
  test.setTimeout(120_000);
  const data = await open(page, '/');
  await settled(page, '/');
  const radius = (locator: ReturnType<Page['locator']>) => locator.evaluate((el) => getComputedStyle(el).borderRadius);
  expect(await radius(page.locator('.panel').first()), 'tarjeta').toBe('12px');
  expect(await radius(page.getByRole('button', { name: 'Actualizar ahora' })), 'botón').toBe('10px');
  expect(await radius(page.locator('.queue-search')), 'campo').toBe('8px');
  expect(await radius(page.locator('.sev').first()), 'etiqueta').toBe('7px');
  expect(await radius(page.locator('.count').first()), 'contador').toBe('999px');
  const durations = [
    page.getByRole('navigation', { name: 'Vistas' }).first().getByRole('link').first(),
    page.getByRole('button', { name: 'Actualizar ahora' }),
    page.locator('.q-row').first(),
  ];
  for (const locator of durations) {
    expect(await locator.evaluate((el) => getComputedStyle(el).transitionDuration)).toMatch(/^0s(, 0s)*$/);
  }

  const corners: string[] = [];
  const small: string[] = [];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', `/incidents/${id}`, '/history', '/analytics', '/admin', '/login', '/muro']) {
      data.identify(route === '/admin' ? 'admin' : null);
      await page.goto(`${root}${route}`);
      if (route === '/login') await expect(page.getByRole('form', { name: 'Iniciar sesión' })).toBeVisible();
      else if (route === '/muro') await expect(page.locator('.wall .kpi')).toHaveCount(5);
      else if (route === '/history') await expect(page.getByRole('link', { name: id })).toBeVisible();
      else await settled(page, route);
      corners.push(...(await offRadius(page)).map((entry) => `${width} ${route}: ${entry}`));
      if (['/', `/incidents/${id}`, '/analytics', '/admin'].includes(route))
        small.push(...(await smallControls(page)).map((entry) => `${width} ${route}: ${entry}`));
    }
  }
  expect(corners).toEqual([]);
  expect(small).toEqual([]);
});
