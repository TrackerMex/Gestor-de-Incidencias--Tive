import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { channels, contrastRatio } from './helpers/contrast.ts';
import { startWeb } from './helpers/servers.ts';
import { A01_ROW_NAME, analytics, fixture, id, now, rows, type Role } from './helpers/visual/fixture.ts';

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

/**
 * Deja la página en blanco y retira sus rutas antes de volver a `open()`. Sin el paso por `about:blank`, el cambio
 * de tamaño de `open()` llega a un mapa vivo que ya no tiene el stub de teselas y pide `tile.openstreetmap.org`
 * (H1 de la revisión de la fase 3).
 */
async function fresh(page: Page) {
  await page.goto('about:blank');
  await page.unrouteAll({ behavior: 'wait' });
}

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
  '--hover': '#211b2a',
  '--selected': '#2c2237',
  '--line': '#232327',
  '--outline': '#2e2e33',
  '--line2': '#71717a',
  '--text': '#fafafa',
  '--muted': '#a1a1aa',
  '--subtle': '#8f8f98',
  '--accent': '#80be48',
  '--on-accent': '#171224',
  '--brand-bg': '#80be48',
  '--brand-text': '#4d2d6c',
  '--focus': '#cdb7f6',
  '--count-bg': '#3f3f46',
  '--chart-line': '#cdb7f6',
  '--chart-fill': 'rgb(205 183 246 / 35%)',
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
  '--hover': '#f1edf7',
  '--selected': '#eae4f3',
  '--line': '#e4e4e7',
  '--outline': '#d4d4d8',
  '--line2': '#71717a',
  '--text': '#09090b',
  '--muted': '#52525b',
  '--subtle': '#63636b',
  '--accent': '#4d2d6c',
  '--on-accent': '#ffffff',
  '--brand-bg': '#4d2d6c',
  '--brand-text': '#80be48',
  '--focus': '#5c498d',
  '--count-bg': '#d4d4d8',
  '--chart-line': '#5c498d',
  '--chart-fill': 'rgb(92 73 141 / 22%)',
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

test('R48 (#25): los colores de Tracker cambian de tema y vuelven al original sin recargar', async ({ page }) => {
  await open(page, '/');
  for (const theme of ['light', 'dark'] as const) {
    await toggleTheme(page, theme);
    const { actual, wanted } = await resolveTokens(page, theme === 'dark' ? DARK : LIGHT);
    expect(actual).toEqual(wanted);
    expect(await page.evaluate(() => localStorage.getItem('tive.theme'))).toBe(theme);
  }
});

for (const theme of ['dark', 'light'] as const) {
  test(`R49 (#25): monograma TM, acento de controles, foco y gráfica en tema ${theme}`, async ({ page }) => {
    await open(page, '/login', { theme });
    const { wanted } = await resolveTokens(page, theme === 'dark' ? DARK : LIGHT);
    const mark = async (selector: string) => {
      const logo = page.locator(selector);
      await expect(logo).toHaveText('TM');
      await expect(logo).toHaveCSS('color', wanted['--brand-text']!);
      await expect(logo).toHaveCSS('background-color', wanted['--brand-bg']!);
    };
    await mark('.brand-mark');
    const submit = page.getByRole('button', { name: 'Entrar' });
    const back = page.getByRole('link', { name: 'Volver al tablero público →' });
    for (const current of [theme, theme === 'dark' ? 'light' : 'dark'] as const) {
      if (current !== theme) await toggleTheme(page, current);
      const { wanted: t } = await resolveTokens(page, current === 'dark' ? DARK : LIGHT);
      await expect(submit).toHaveCSS('background-color', t['--accent']!);
      await expect(submit).toHaveCSS('color', t['--on-accent']!);
      await expect(back).toHaveCSS('color', t['--accent']!);
      await submit.focus();
      await page.keyboard.press('Tab');
      await expect(back).toBeFocused();
      await expect(back).toHaveCSS('outline-color', t['--focus']!);
    }
    await page.goto(root + '/');
    await mark('.brand-mark');
    const canvas = 'section[aria-label="Incidencias por hora"] canvas';
    await expect.poll(() => canvasPixels(page, canvas, wanted['--chart-line']!)).toBeGreaterThan(40);
    await page.goto(root + '/muro');
    await mark('.wall-header .logo');
  });
}

test('R50 (#25): las letras del monograma mantienen 4,5:1 en los dos temas', async ({ page }) => {
  await open(page, '/');
  for (const theme of ['dark', 'light'] as const) {
    if (theme === 'light') await toggleTheme(page, theme);
    const { actual } = await resolveTokens(page, { '--brand-text': '', '--brand-bg': '' });
    expect(contrastRatio(actual['--brand-text']!, actual['--brand-bg']!)).toBeGreaterThanOrEqual(4.5);
  }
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

/** Píxeles opacos del canvas cuyo color está a ±8 por canal del color `rgb()` dado. */
async function canvasPixels(page: Page, selector: string, color: string): Promise<number> {
  return page.locator(selector).evaluate((canvas, target) => {
    const [r, g, b] = target;
    const context = (canvas as HTMLCanvasElement).getContext('2d');
    if (context === null) return 0;
    const { data } = context.getImageData(
      0,
      0,
      (canvas as HTMLCanvasElement).width,
      (canvas as HTMLCanvasElement).height,
    );
    let count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (
        (data[i + 3] ?? 0) > 200 &&
        Math.abs((data[i] ?? 0) - r) <= 8 &&
        Math.abs((data[i + 1] ?? 0) - g) <= 8 &&
        Math.abs((data[i + 2] ?? 0) - b) <= 8
      )
        count += 1;
    return count;
  }, channels(color));
}

test('R3 (#25): la gráfica de lecturas sigue al tema con contraste de 3:1 frente a la tarjeta', async ({ page }) => {
  await open(page, `/incidents/${id}`);
  const canvas = '.lect-card .uplot canvas';
  await expect(page.locator(canvas)).toBeVisible();
  for (const theme of ['light', 'dark', 'light'] as const) {
    await toggleTheme(page, theme);
    const { actual: t } = await resolveTokens(page, { '--chart-line': '', '--line': '', '--muted': '', '--panel': '' });
    const line = t['--chart-line'] as string;
    expect(contrastRatio(line, t['--panel'] as string), `${theme} --chart-line / --panel`).toBeGreaterThanOrEqual(3);
    // La serie, la rejilla y los ejes se vuelven a pintar con los tokens del tema activo.
    await expect.poll(() => canvasPixels(page, canvas, line), `${theme} serie en --chart-line`).toBeGreaterThan(40);
    await expect
      .poll(() => canvasPixels(page, canvas, t['--line'] as string), `${theme} rejilla en --line`)
      .toBeGreaterThan(200);
    await expect
      .poll(() => canvasPixels(page, canvas, t['--muted'] as string), `${theme} ejes en --muted`)
      .toBeGreaterThan(20);
  }
});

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
  await expect(page.getByRole('cell', { name: /Llegada o salida del envío/ })).toBeVisible();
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
  // Sin incidencia abierta ya no hay `.panel` en Monitoreo (R23): la tarjeta medida es la de la gráfica.
  expect(await radius(page.getByRole('region', { name: 'Incidencias por hora' })), 'tarjeta').toBe('12px');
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

/** Nombres de la navegación «Vistas» por rol, en orden (R8). */
const VIEW_NAMES = ['Monitoreo', 'Histórico', 'Analítica', 'Modo muro'];

/** Abre el panel «Vistas» si el ancho no muestra la barra lateral. */
async function openViews(page: Page) {
  const toggle = page.getByRole('button', { name: 'Vistas' });
  if ((page.viewportSize()?.width ?? 0) < 1280 && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }
  return page.getByRole('navigation', { name: 'Vistas' });
}

/** Escala de espaciado en px (design.md, «Geometría y movimiento»: la de #20 más 2 y 20 px). */
const SPACE_SCALE = new Set([0, 2, 4, 8, 12, 16, 20, 24, 32, 40]);

test('R6 (#25): espaciado de la escala en las tarjetas de KPI de Analítica y en las secciones de Administración', async ({
  page,
}) => {
  const spacing = (locator: ReturnType<Page['locator']>, properties: string[]) =>
    locator.evaluateAll(
      (all, names) =>
        all.flatMap((element) => {
          const style = getComputedStyle(element);
          return names.map((name) => [name, parseFloat(style.getPropertyValue(name))] as const);
        }),
      properties,
    );
  const off: string[] = [];
  const data = await open(page, '/analytics');
  await settled(page, '/analytics');
  await expect(page.locator('.an-kpi-top').first()).toBeVisible();
  for (const [name, value] of await spacing(page.locator('.an-kpi-top'), ['row-gap']))
    if (!SPACE_SCALE.has(value)) off.push(`KPI de Analítica: ${name} ${value}`);
  data.identify('admin');
  await page.goto(`${root}/admin`);
  await settled(page, '/admin');
  const sections = page.getByRole('navigation', { name: 'Secciones de administración' }).getByRole('link');
  await expect(sections).toHaveCount(5);
  for (const [name, value] of await spacing(sections, [
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
  ]))
    if (!SPACE_SCALE.has(value)) off.push(`sección de Administración: ${name} ${value}`);
  expect([...new Set(off)]).toEqual([]);
});

test('R7 (#25): barra lateral a 1280, 1440 y 1920 px', async ({ page }) => {
  await open(page, '/history');
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}/history`);
    await expect(page.getByRole('link', { name: id })).toBeVisible();
    const banner = page.getByRole('banner');
    await expect(banner).toHaveCount(1);
    const box = (await banner.boundingBox())!;
    expect(Math.abs(box.width - 232), `${width}`).toBeLessThanOrEqual(1);
    await expect(banner.getByText('Gestor de Incidencias')).toBeVisible();
    await expect(banner.getByText('TRACKER MÉXICO GPS')).toBeVisible();
    await expect(banner.getByRole('navigation', { name: 'Vistas' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Vistas' })).toBeHidden();
    const main = (await page.locator('main').boundingBox())!;
    expect(main.x, `${width}`).toBeGreaterThanOrEqual(box.x + box.width);
    await page.evaluate(() => {
      const spacer = document.createElement('div');
      spacer.style.height = '3000px';
      document.querySelector('main')?.append(spacer);
      window.scrollTo(0, 1000);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(1000);
    const after = (await banner.boundingBox())!;
    expect(after.y, `${width}`).toBeGreaterThanOrEqual(0);
    expect(after.y + after.height, `${width}`).toBeLessThanOrEqual(901);
  }
});

test('R7 (#25): la marca cabe en la barra lateral sin tocar su borde', async ({ page }) => {
  for (const width of [1280, 1440, 1920]) {
    await open(page, '/', { width, height: 900 });
    const fit = await page.evaluate(() => {
      const sidebar = document.querySelector('.app-sidebar')!.getBoundingClientRect();
      const title = document.querySelector('.app-sidebar .brand-text strong') as HTMLElement;
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect();
      return {
        sidebar: Math.round(sidebar.width),
        overflow: Math.round((text.right - title.getBoundingClientRect().right) * 10) / 10,
        gap: Math.round(sidebar.right - text.right),
      };
    });
    test.info().annotations.push({ type: 'marca', description: `${width}: ${JSON.stringify(fit)}` });
    expect(fit.sidebar, `${width}`).toBe(232);
    expect(fit.overflow, `${width} el texto sale de su caja`).toBeLessThanOrEqual(0);
    expect(fit.gap, `${width} distancia al borde de la barra`).toBeGreaterThanOrEqual(12);
  }
});

test('R8 (#25): una sola navegación «Vistas» por rol, con iconos, vista activa y destinos', async ({ page }) => {
  test.setTimeout(120_000);
  const data = await open(page, '/');
  for (const role of [null, 'monitorista', 'admin'] as const) {
    data.identify(role);
    const names = role === 'admin' ? [...VIEW_NAMES, 'Administración'] : VIEW_NAMES;
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${root}/history`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (role !== null) await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
      const nav = await openViews(page);
      await expect(page.getByRole('navigation', { name: 'Vistas' }), `${role} ${width}`).toHaveCount(1);
      const items = nav.locator('a, button');
      await expect(items).toHaveText(names);
      for (const item of await items.all()) await expect(item.locator('svg')).toHaveCount(1);
      await expect(nav.getByRole('link', { name: 'Histórico' })).toHaveAttribute('aria-current', 'page');
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const nav = page.getByRole('navigation', { name: 'Vistas' });
    const current = async (route: string, name: string) => {
      await page.goto(`${root}${route}`);
      await expect(nav.locator('[aria-current="page"]')).toHaveText([name]);
    };
    await current('/', 'Monitoreo');
    await current(`/incidents/${id}`, 'Monitoreo');
    await current('/history', 'Histórico');
    await current('/analytics', 'Analítica');
    if (role === 'admin') await current('/admin', 'Administración');
    await page.goto(`${root}/`);
    for (const [name, path] of [
      ['Histórico', '/history'],
      ['Analítica', '/analytics'],
      ['Monitoreo', '/'],
      ['Modo muro', '/muro'],
    ]) {
      if (path === '/muro') {
        await nav.getByRole('link', { name }).click();
        await expect(page).toHaveURL(`${root}${path}`);
        await page.goBack();
        continue;
      }
      await nav.getByRole(name === 'Administración' ? 'button' : 'link', { name }).click();
      await expect(page).toHaveURL(`${root}${path}`);
    }
    if (role === 'admin') {
      await nav.getByRole('button', { name: 'Administración' }).click();
      await expect(page).toHaveURL(`${root}/admin`);
    }
  }
});

test('R9 (#25): bloque de sesión según el ancho y el estado', async ({ page }) => {
  test.setTimeout(90_000);
  const data = await open(page, '/history');
  const banner = page.getByRole('banner');
  // 1440: al pie de la barra lateral.
  await expect(page.getByRole('link', { name: id })).toBeVisible();
  const notice = page.getByText('Vista pública · solo lectura');
  await expect(notice).toBeVisible();
  const navBox = (await banner.getByRole('navigation', { name: 'Vistas' }).boundingBox())!;
  const loginBox = (await banner.getByRole('button', { name: 'Iniciar sesión' }).boundingBox())!;
  expect(loginBox.y).toBeGreaterThan(navBox.y + navBox.height);
  expect((await notice.boundingBox())!.y).toBeGreaterThan(navBox.y + navBox.height);
  await banner.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(`${root}/login?next=%2Fhistory`);

  data.identify('monitorista');
  await page.goto(`${root}/history`);
  await expect(banner.getByText('guardia-admin@example.test · monitorista')).toBeVisible();
  await expect(banner.locator('.avatar')).toHaveText('G');
  await expect(banner.getByRole('button', { name: 'Salir' })).toBeVisible();
  // «Permisos insuficientes» (un 403 de la API) al principio del área principal.
  await page.route(
    (url) => url.pathname === '/api/dashboard/kpis',
    (route) => route.fulfill({ status: 403, json: { error: 'forbidden' } }),
  );
  await page.goto(`${root}/history`);
  const forbidden = page.locator('main').getByRole('alert').filter({ hasText: 'Permisos insuficientes' });
  await expect(forbidden.getByRole('button', { name: 'Cerrar' })).toBeVisible();
  const order = await page.evaluate(() =>
    ['.section-header', '[role="alert"]', '.page'].map(
      (selector) => document.querySelector(`main ${selector}`)?.getBoundingClientRect().top ?? null,
    ),
  );
  expect(order[0]! < order[1]! && order[1]! < order[2]!, `${order}`).toBe(true);
  await forbidden.getByRole('button', { name: 'Cerrar' }).click();
  await expect(forbidden).toHaveCount(0);
  await page.unroute((url) => url.pathname === '/api/dashboard/kpis');

  // 1024: en la barra superior, sin abrir el panel.
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const role of [null, 'monitorista'] as const) {
    data.identify(role);
    await page.goto(`${root}/history`);
    await expect(page.getByRole('button', { name: 'Vistas' })).toHaveAttribute('aria-expanded', 'false');
    const text = role === null ? 'Vista pública · solo lectura' : 'guardia-admin@example.test · monitorista';
    await expect(banner.getByText(text)).toBeVisible();
    await expect(banner.getByRole('button', { name: role === null ? 'Iniciar sesión' : 'Salir' })).toBeVisible();
  }

  // 390: el botón en la barra y el aviso dentro del panel.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const role of [null, 'monitorista'] as const) {
    data.identify(role);
    await page.goto(`${root}/`);
    const text = role === null ? 'Vista pública · solo lectura' : 'guardia-admin@example.test · monitorista';
    await expect(banner.getByRole('button', { name: role === null ? 'Iniciar sesión' : 'Salir' })).toBeVisible();
    await expect(page.getByText(text)).toBeHidden();
    await page.getByRole('button', { name: 'Vistas' }).click();
    await expect(page.locator('#vistas-panel').getByText(text)).toBeVisible();
  }
});

test('R10 (#25): cabecera de sección con un solo h1 y las herramientas en orden', async ({ page }) => {
  test.setTimeout(90_000);
  const data = await open(page, '/');
  const cases: Array<[number, string, string, Role]> = [
    [1440, '/', 'Monitoreo', null],
    [1440, `/incidents/${id}`, 'Monitoreo', null],
    [1440, '/history', 'Histórico', null],
    [1440, '/analytics', 'Analítica de incidencias', null],
    [1440, '/admin', 'Administración', 'admin'],
    [390, '/', 'Guardia', null],
    [390, '/history', 'Guardia', null],
    [390, `/incidents/${id}`, 'Monitoreo', null],
  ];
  for (const [width, route, title, role] of cases) {
    data.identify(role);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}${route}`);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1, `${width} ${route}`).toHaveText([title]);
    const header = page.locator('.section-header');
    expect((await header.boundingBox())!.height).toBeGreaterThanOrEqual(60);
    const tools = await header.evaluate((element) =>
      [...element.querySelectorAll('[aria-label]')]
        .filter((tool) => tool.getClientRects().length > 0 && tool.tagName !== 'SECTION')
        .map((tool) => tool.getAttribute('aria-label')),
    );
    const theme = 'Cambiar a tema claro';
    expect(tools, `${width} ${route}`).toEqual(
      width >= 1280
        ? ['Estado del webhook', 'Voz', 'Actualizar ahora', 'Avisos', theme]
        : ['Estado del webhook', 'Actualizar ahora', 'Avisos', theme],
    );
  }
  data.identify(null);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${root}/`);
  await page.getByRole('button', { name: 'Avisos' }).click();
  const panel = page.locator('.audio-panel');
  await expect(panel.getByRole('group', { name: 'Modalidad de avisos' }).getByRole('button')).toHaveCount(4);
  await expect(panel.getByRole('combobox', { name: 'Voz del navegador' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Probar voz' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Activar audio' })).toBeVisible();
  await expect(panel.getByRole('button', { name: /Bitácora de avisos/ })).toBeVisible();
});

/** Elementos fijos y visibles pegados al borde inferior de la ventana. */
async function fixedAtBottom(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => getComputedStyle(element).position === 'fixed' && element.getClientRects().length > 0)
      .filter((element) => element.getBoundingClientRect().bottom >= window.innerHeight - 1)
      .map((element) => element.getAttribute('aria-label') ?? element.className),
  );
}

test('R11 (#25): panel «Vistas» por debajo de 1280 px', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '/analytics');
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`${root}/analytics`);
    await expect(page.getByRole('list', { name: 'KPIs' })).toBeVisible();
    const toggle = page.getByRole('button', { name: 'Vistas' });
    await expect(toggle).toHaveAttribute('aria-controls', 'vistas-panel');
    // Solo con teclado.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: 'Modo muro' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('link', { name: 'Modo muro' })).toBeHidden();
    await expect(toggle).toBeFocused();
    // Elegir una vista navega y cierra.
    await toggle.click();
    await page.getByRole('navigation', { name: 'Vistas' }).getByRole('link', { name: 'Histórico' }).click();
    await expect(page).toHaveURL(`${root}/history`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('navigation', { name: 'Vistas' })).toHaveCount(0);
    // Un clic fuera cierra.
    await toggle.click();
    await expect(page.getByRole('navigation', { name: 'Vistas' })).toBeVisible();
    await page.mouse.click(width / 2, height - 40);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Sin barra inferior del shell.
    for (const route of ['/', `/incidents/${id}`, '/analytics']) {
      await page.goto(`${root}${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const allowed = width <= 480 && route === '/' ? ['Guardia móvil'] : [];
      expect(await fixedAtBottom(page), `${width} ${route}`).toEqual(allowed);
    }
  }
});

test('R12 (#25): barra superior y cabecera de sección en 168 px como mucho', async ({ page }) => {
  test.setTimeout(120_000);
  const data = await open(page, '/');
  const heights: string[] = [];
  const measured: string[] = [];
  for (const [width, height] of [
    [360, 800],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const role of [null, 'monitorista'] as const) {
      for (const route of ['/', `/incidents/${id}`, '/analytics', '/admin']) {
        data.identify(route === '/admin' ? 'admin' : role);
        await page.goto(`${root}${route}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('status', { name: 'Estado del webhook' })).toBeVisible();
        const bottom = await page.locator('.section-header').evaluate((el) => el.getBoundingClientRect().bottom);
        measured.push(`${width} ${role ?? 'sin sesión'} ${route.replace(id, ':id')}: ${bottom}`);
        if (bottom > 168) heights.push(`${width} ${role} ${route}: ${bottom}`);
      }
    }
  }
  test.info().annotations.push({ type: 'alturas', description: measured.join('; ') });
  expect(heights).toEqual([]);
});

test('R13 (#25): panel principal y márgenes iguales del contenido', async ({ page }) => {
  test.setTimeout(150_000);
  const data = await open(page, '/');
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const route of [`/incidents/${id}`, '/history', '/analytics', '/admin']) {
      data.identify(route === '/admin' ? 'admin' : null);
      await page.goto(`${root}${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (route === '/history' && width > 480) await expect(page.getByRole('link', { name: id })).toBeVisible();
      const geometry = await page.evaluate(() => {
        const panel = document.querySelector('.app-panel') as HTMLElement;
        const content = document.querySelector('.page > *') as HTMLElement;
        const style = getComputedStyle(panel);
        const p = panel.getBoundingClientRect();
        const c = content.getBoundingClientRect();
        return {
          left: p.left,
          right: window.innerWidth - p.right,
          radius: style.borderTopLeftRadius,
          border: style.borderTopWidth,
          contentLeft: c.left - p.left,
          contentRight: p.right - c.right,
        };
      });
      const where = `${width} ${route}`;
      if (width >= 768) {
        expect(geometry.left, where).toBe(width >= 1280 ? 248 : 8);
        expect(geometry.right, where).toBe(8);
        expect(geometry.radius, where).toBe('14px');
        expect(geometry.border, where).toBe('1px');
      } else {
        expect([geometry.left, geometry.right, geometry.radius, geometry.border], where).toEqual([0, 0, '0px', '0px']);
      }
      expect(Math.abs(geometry.contentLeft - geometry.contentRight), where).toBeLessThanOrEqual(1);
      const gutter = width >= 768 ? 25 : width >= 390 ? 16 : 12;
      expect(Math.round(geometry.contentLeft), where).toBe(gutter);
    }
  }
  data.identify(null);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/incidents/${id}`);
  await expect(page.locator('#detTitle')).toBeVisible();
  const starts = await page.evaluate(() =>
    ['.det-head', '.card'].map((selector) => document.querySelector(selector)?.getBoundingClientRect().left ?? null),
  );
  expect(starts).toEqual([16, 16]);
});

test('R14 (#25): pie sin navegación, con el estado y los atajos', async ({ page }) => {
  await open(page, '/');
  for (const route of ['/', `/incidents/${id}`, '/history', '/analytics']) {
    await page.goto(`${root}${route}`);
    const footer = page.getByRole('contentinfo');
    await expect(footer).toHaveCount(1);
    await expect(footer.getByRole('link')).toHaveCount(0);
    await expect(footer.getByRole('navigation')).toHaveCount(0);
    await expect(footer).toContainText(/En vivo \(SSE\)|Reconectando/);
    await expect(footer).toContainText('J/K');
  }
});

test('R15 (#25): Login sin barra lateral ni cabecera de sección', async ({ page }) => {
  await open(page, '/login');
  for (const width of [360, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}/login?next=%2Fhistory`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(['Iniciar sesión']);
    await expect(page.getByRole('banner')).toHaveCount(0);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Vistas' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Vistas' })).toHaveCount(0);
    await expect(page.getByText('Gestor de Incidencias', { exact: true })).toHaveCount(1);
    await expect(page.getByText('Vista pública · solo lectura')).toBeVisible();
    await expect(page.getByRole('button', { name: /Cambiar a tema/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Volver al tablero público →' })).toBeVisible();
    const card = (await page.getByRole('form', { name: 'Iniciar sesión' }).boundingBox())!;
    expect(card.width, `${width}`).toBeLessThanOrEqual(440);
    expect(Math.abs(card.x - (width - card.x - card.width)), `${width}`).toBeLessThanOrEqual(1);
  }
});

test('R16 (#25): seleccionado común, foco visible, grupos separados y webhook sin caja', async ({ page }) => {
  test.setTimeout(120_000);
  const data = await open(page, '/');
  for (const theme of ['dark', 'light'] as const) {
    await page.setViewportSize({ width: 1440, height: 900 });
    // La fixture fija el tema en cada carga: tras navegar se vuelve a elegir el del recorrido.
    const go = async (route: string) => {
      await page.goto(`${root}${route}`);
      if ((await page.locator('html').getAttribute('data-theme')) !== theme) await toggleTheme(page, theme);
    };
    data.identify(null);
    await go('/');
    await settled(page, '/');
    const background = (locator: ReturnType<Page['locator']>) =>
      locator.evaluate((element) => getComputedStyle(element).backgroundColor);
    const check = async (name: string, locator: ReturnType<Page['locator']>) => {
      await expect(locator, name).toBeVisible();
      const selected = (await resolveTokens(page, { '--selected': '' })).actual['--selected'];
      expect(await background(locator), `${theme} ${name}`).toBe(selected);
      const box = (await locator.boundingBox())!;
      expect(box.height, `${theme} ${name}`).toBeGreaterThanOrEqual(43.5);
    };
    const views = page.getByRole('navigation', { name: 'Vistas' });
    await check('navegación', views.locator('[aria-current="page"]'));
    await check(
      'vistas guardadas',
      page.getByRole('group', { name: 'Vistas guardadas' }).locator('[aria-pressed="true"]'),
    );
    await page.getByRole('button', { name: 'Avisos', exact: true }).click();
    await check('modalidad', page.getByRole('group', { name: 'Modalidad de avisos' }).locator('[aria-pressed="true"]'));
    await page.getByRole('button', { name: 'Avisos', exact: true }).click();
    // Webhook: texto con punto, sin caja.
    const webhook = page.getByRole('status', { name: 'Estado del webhook' });
    expect(await webhook.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe('0px');

    await go('/history');
    await expect(page.getByRole('link', { name: id })).toBeVisible();
    await check('estado', page.getByRole('group', { name: 'Filtrar por estado' }).locator('[aria-current="true"]'));

    await go('/analytics');
    await expect(page.getByRole('list', { name: 'KPIs' })).toBeVisible();
    await check('periodo', page.getByRole('group', { name: 'Periodo' }).locator('[aria-pressed="true"]'));

    await go(`/incidents/${id}`);
    await expect(page.locator('.uplot canvas')).toBeVisible();
    const sensors = page.getByRole('group', { name: 'Elegir sensor' }).getByRole('button');
    await check('sensor', page.getByRole('group', { name: 'Elegir sensor' }).locator('[aria-pressed="true"]'));
    const boxes = await sensors.evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().toJSON()));
    for (let i = 1; i < boxes.length; i += 1) {
      const [a, b] = [boxes[i - 1], boxes[i]];
      const apart = b.left >= a.right + 2 || b.top >= a.bottom + 2;
      expect(apart, `${theme} sensores ${i}`).toBe(true);
    }

    data.identify('admin');
    await go('/admin');
    await check(
      'sección de administración',
      page.getByRole('navigation', { name: 'Secciones de administración' }).locator('[aria-current="page"]'),
    );

    data.identify(null);
    await page.setViewportSize({ width: 390, height: 844 });
    await go('/');
    await check(
      'pestaña de Guardia',
      page.getByRole('navigation', { name: 'Guardia móvil' }).locator('[aria-current="page"]'),
    );
  }

  // Foco visible: 2 px sólido en --focus, separado 2 px, en un enlace y en un botón.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${root}/`);
  await settled(page, '/');
  const focus = (await resolveTokens(page, { '--focus': '' })).actual['--focus'];
  const seen = new Set<string>();
  for (let i = 0; i < 12 && seen.size < 2; i += 1) {
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      return {
        tag: element.tagName,
        outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.outlineOffset}`,
      };
    });
    if (ring.tag !== 'A' && ring.tag !== 'BUTTON') continue;
    expect(ring.outline, ring.tag).toBe(`solid 2px ${focus} 2px`);
    seen.add(ring.tag);
  }
  expect([...seen].sort()).toEqual(['A', 'BUTTON']);
});

/** Tarjetas de KPI por fila, de arriba abajo, según su coordenada vertical. */
async function kpiRows(page: Page): Promise<number[]> {
  return page
    .getByRole('region', { name: 'Resumen del turno' })
    .locator('.kpi-card')
    .evaluateAll((cards) => {
      const rows = new Map<number, number>();
      for (const card of cards) {
        const top = Math.round(card.getBoundingClientRect().top);
        rows.set(top, (rows.get(top) ?? 0) + 1);
      }
      return [...rows].sort(([a], [b]) => a - b).map(([, count]) => count);
    });
}

/** Texto accesible de cada tarjeta con los KPIs de la fixture, en el orden de R17. */
const KPI_TEXTS = [
  'Abiertas: 2',
  'Críticas: 1',
  'Relevantes: 1',
  'Ordinarias: 0',
  'Más antigua sin atender: 18:00',
  'Cerradas en el turno: 2',
];

test('R16 (#25): los botones deshabilitados quedan a opacidad 0,5 en Administración y en el acceso, como fija el catálogo', async ({
  page,
}) => {
  const opacity = (button: ReturnType<Page['locator']>) =>
    button.evaluate((element) => getComputedStyle(element).opacity);
  // Auditoría: «Anterior» está deshabilitado en la primera página.
  await open(page, '/admin#sec-auditoria', { role: 'admin' });
  await settled(page, '/admin');
  const previous = page.locator('#sec-auditoria').getByRole('button', { name: 'Anterior' });
  await expect(previous).toBeDisabled();
  expect(await opacity(previous), 'Anterior de Auditoría').toBe('0.5');
  // Acceso: «Verificando…» mientras la petición de entrada sigue abierta.
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/api/auth/login', async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto(`${root}/login`);
  await page.getByLabel('Correo').fill('guardia@example.test');
  await page.getByLabel('Contraseña').fill('contraseña-de-prueba');
  await page.getByRole('button', { name: 'Entrar' }).click();
  const waiting = page.getByRole('button', { name: 'Verificando…' });
  await expect(waiting).toBeDisabled();
  expect(await opacity(waiting), 'Verificando… del acceso').toBe('0.5');
  release();
});

test('R17 (#25): seis tarjetas de KPI con su contexto y filas sin huérfanas a 390, 1024, 1440 y 1920 px', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, '/');
  const crit = (await resolveTokens(page, { '--crit': '' })).actual['--crit'];
  for (const [width, height, layout] of [
    [390, 844, [2, 2, 2]],
    [1024, 768, [3, 3]],
    [1440, 900, [3, 3]],
    [1920, 1080, [6]],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`${root}/`);
    // A 390 px, la pestaña Histórico de Guardia.
    if (width <= 480)
      await page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link', { name: 'Histórico' }).click();
    const strip = page.getByRole('region', { name: 'Resumen del turno' });
    const cards = strip.locator('.kpi-card');
    await expect(cards).toHaveCount(6);
    for (const [index, text] of KPI_TEXTS.entries())
      await expect(cards.nth(index).getByText(text, { exact: true }), `${width} ${text}`).toBeVisible();
    const figures = strip.getByTestId('kpi-valor');
    await expect(figures).toHaveCount(6);
    expect(await figures.evaluateAll((all) => all.map((el) => getComputedStyle(el).fontSize))).toEqual(
      Array(6).fill('28px'),
    );
    await expect(cards.nth(1).getByText('1 sin atender', { exact: true })).toBeVisible();
    const oldest = cards.nth(4);
    await expect(oldest.locator('.kpi-meta')).toHaveText('meta [5 min]');
    // «Fuera de meta» va fuera de la cifra, que conserva su texto exacto (console-triage-fixes R3).
    await expect(oldest.getByText('Fuera de meta', { exact: true })).toBeVisible();
    await expect(oldest.getByTestId('kpi-valor')).toHaveText('18:00');
    expect(await oldest.getByTestId('kpi-valor').evaluate((el) => getComputedStyle(el).color)).toBe(crit);
    expect(await kpiRows(page), `${width}`).toEqual(layout);
  }
});

/** Variación respecto de un periodo anterior, como «+12.5%» o «-20 %» (R18). */
const TREND = /[+−-]\s?\d+([.,]\d+)?\s?%/;

test('R18 (#25): sin tendencias en las tarjetas de KPI de Monitoreo, Histórico, Analítica y Modo muro', async ({
  page,
}) => {
  await open(page, '/');
  for (const [route, selector] of [
    ['/', '.kpi-card'],
    ['/history', '.kpi-card'],
    ['/analytics', '.an-kpi'],
    ['/muro', '.wall .kpi'],
  ] as const) {
    await page.goto(`${root}${route}`);
    const cards = page.locator(selector);
    await expect(cards.first(), route).toBeVisible();
    const texts = await cards.allTextContents();
    expect(texts.length, route).toBeGreaterThanOrEqual(5);
    expect(
      texts.filter((text) => TREND.test(text)),
      route,
    ).toEqual([]);
    // Ni insignia ni icono de tendencia: las tarjetas no llevan iconos.
    expect(await cards.locator('svg, [data-trend]').count(), route).toBe(0);
    await expect(page.locator('[data-trend]'), route).toHaveCount(0);
  }
});

const CHART = 'Incidencias por hora';

/** Envía una señal SSE `invalidate` por el `EventSource` simulado de la fixture. */
async function signal(page: Page) {
  await page.evaluate(() =>
    (window as unknown as { redesignEvent: (kind: string) => void }).redesignEvent('invalidate'),
  );
}

/** Indica si el elemento queda dentro de una caja recortada de 1 px como mucho (texto solo para lectores). */
async function visuallyHidden(locator: ReturnType<Page['locator']>): Promise<boolean> {
  return locator.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const box = node.getBoundingClientRect();
      if (box.width <= 1 && box.height <= 1 && getComputedStyle(node).overflow === 'hidden') return true;
    }
    return false;
  });
}

test('R19 (#25): «Incidencias por hora» entre los KPIs y la cola, con periodo, tabla, tema y ancho', async ({
  page,
}) => {
  const queries: string[] = [];
  await open(page, '/', {}, async (setup) => {
    await setup.route('**/api/analytics**', async (route) => {
      queries.push(new URL(route.request().url()).search);
      await route.fallback();
    });
  });
  const chart = page.getByRole('region', { name: CHART });
  await expect(chart.getByRole('heading', { name: CHART, level: 2 })).toBeVisible();
  await expect(chart.locator('canvas')).toBeVisible();
  // Solo `period`: sin los filtros de la cola ni otros parámetros.
  expect(queries[0]).toBe('?period=7d');
  const box = async (name: string) => (await page.getByRole('region', { name }).boundingBox())!;
  const [kpis, region, queue] = [await box('Resumen del turno'), await box(CHART), await box('Cola de incidencias')];
  expect(kpis.y + kpis.height).toBeLessThanOrEqual(region.y);
  expect(region.y + region.height).toBeLessThanOrEqual(queue.y);

  const group = chart.getByRole('group', { name: 'Periodo de la gráfica' });
  await expect(group.getByRole('button')).toHaveText(['Hoy', '7 días', '30 días']);
  await expect(group.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');
  await expect(group.getByRole('button', { name: 'Hoy' })).toHaveAttribute('aria-pressed', 'false');
  await expect(
    chart.getByText('Últimos 7 días · hora de México · todas las incidencias; no aplica los filtros de la cola'),
  ).toBeVisible();

  // Alternativa textual: tabla oculta a la vista con la hora y las incidencias de cada hora con datos.
  const table = chart.getByRole('table');
  expect(await visuallyHidden(table)).toBe(true);
  await expect(table.getByRole('columnheader')).toHaveText([/^Hora/, 'Incidencias']);
  const withData = analytics.hourly.filter((bucket) => bucket.count > 0);
  await expect(table.getByRole('row')).toHaveCount(1 + withData.length);
  await expect(table.getByRole('row').nth(1).getByRole('cell')).toHaveText([
    withData[0]!.label,
    String(withData[0]!.count),
  ]);

  // El tema y el ancho del contenedor redibujan la gráfica sin pedir la serie otra vez.
  const drawn = chart.locator('[data-drawn-theme]');
  await expect(drawn).toHaveAttribute('data-drawn-theme', 'dark');
  const asked = queries.length;
  await toggleTheme(page, 'light');
  await expect(drawn).toHaveAttribute('data-drawn-theme', 'light');
  const line = (await resolveTokens(page, { '--chart-line': '' })).actual['--chart-line'] as string;
  const canvas = `section[aria-label="${CHART}"] canvas`;
  await expect.poll(() => canvasPixels(page, canvas, line), 'serie en --chart-line del tema claro').toBeGreaterThan(40);
  const narrow = (await chart.locator('canvas').boundingBox())!.width;
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await chart.locator('canvas').boundingBox())!.width).toBeGreaterThan(narrow + 100);
  expect(queries.length).toBe(asked);

  // Cambiar de periodo vuelve a pedir la serie.
  await group.getByRole('button', { name: 'Hoy' }).click();
  await expect.poll(() => queries.at(-1)).toBe('?period=today');
  await expect(group.getByRole('button', { name: 'Hoy' })).toHaveAttribute('aria-pressed', 'true');
  await expect(chart.getByText(/^Hoy · hora de México · todas las incidencias/)).toBeVisible();
  await group.getByRole('button', { name: '30 días' }).click();
  await expect.poll(() => queries.at(-1)).toBe('?period=30d');

  // Sin la gráfica con una incidencia abierta y en Guardia (≤ 480 px).
  await page.goto(`${root}/incidents/${id}`);
  await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
  await expect(chart).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/`);
  await expect(page.getByRole('heading', { name: 'Alertas' })).toBeVisible();
  await expect(chart).toHaveCount(0);
});

test('R19 (#25): el eje y se titula «Incidencias» y el eje x marca horas enteras, en Monitoreo y en Analítica de 1024 a 1920 px', async ({
  page,
}) => {
  await open(page, '/', { width: 1920, height: 1080 });
  const charts = { Monitoreo: page.getByRole('region', { name: CHART }), Analítica: page.locator('.chart') };
  const problems: string[] = [];
  for (const [view, chart] of Object.entries(charts)) {
    if (view === 'Analítica') {
      await page.goto(`${root}/analytics`);
      await expect(page.getByRole('list', { name: 'KPIs' })).toBeVisible();
    }
    for (const width of [1920, 1440, 1024]) {
      await page.setViewportSize({ width, height: 1080 });
      const canvas = chart.locator('canvas');
      await expect(canvas).toBeVisible();
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      // Marcas del eje x que dibujó la gráfica: horas enteras con datos por hora (H14 de la revisión).
      const ticks = (await chart.locator('[data-x-ticks]').getAttribute('data-x-ticks'))?.split('|') ?? [];
      if (ticks.length < 2) problems.push(`${view} ${width}: ${ticks.length} marcas`);
      const halves = ticks.filter((tick) => !tick.endsWith(':00'));
      if (halves.length > 0) problems.push(`${view} ${width}: marcas ${halves.join(', ')}`);
      // Título del eje y: texto girado en la franja izquierda, donde las cifras del eje no llegan.
      const title = await canvas.evaluate((element) => {
        const lienzo = element as HTMLCanvasElement;
        const scale = lienzo.width / lienzo.getBoundingClientRect().width;
        const band = Math.round(14 * scale);
        const { data } = lienzo.getContext('2d')!.getImageData(0, 0, band, lienzo.height);
        let inked = 0;
        for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 100) inked += 1;
        return inked;
      });
      if (title < 40) problems.push(`${view} ${width}: sin título en el eje y (${title} px con tinta)`);
    }
  }
  expect(problems).toEqual([]);
});

test('R19 (#25): estados de la gráfica en el mismo alto, con «Volver a cargar la gráfica»', async ({ page }) => {
  let reply: 'hold' | 'ok' | 'empty' | 'error' = 'hold';
  let release = () => {};
  await open(page, '/', {}, async (setup) => {
    await setup.route('**/api/analytics**', async (route) => {
      if (reply === 'error') return route.fulfill({ status: 503, json: { error: 'unavailable' } });
      if (reply === 'empty')
        return route.fulfill({
          json: { ...analytics, totalIncidents: 0, hourly: analytics.hourly.map((b) => ({ ...b, count: 0 })) },
        });
      if (reply === 'hold') await new Promise<void>((resolve) => (release = resolve));
      return route.fallback();
    });
  });
  const chart = page.getByRole('region', { name: CHART });
  const height = async () => (await chart.boundingBox())!.height;
  const states: Record<string, number> = {};
  await expect(chart.getByText('Cargando gráfica…', { exact: true })).toBeVisible();
  states['cargando'] = await height();
  reply = 'ok';
  release();
  await expect(chart.locator('canvas')).toBeVisible();
  states['con datos'] = await height();

  reply = 'error';
  await chart.getByRole('button', { name: '30 días' }).click();
  await expect(chart.getByText('Gráfica no disponible', { exact: true })).toBeVisible();
  const again = chart.getByRole('button', { name: 'Volver a cargar la gráfica' });
  await expect(again).toBeVisible();
  states['error'] = await height();
  // Ningún texto de la gráfica choca con los de la cola en modo estricto (RD3).
  await expect(chart.getByText(/Cargando…|Sin incidencias|No se pudo cargar|Reintentar/)).toHaveCount(0);
  reply = 'ok';
  await again.click();
  await expect(chart.locator('canvas')).toBeVisible();

  reply = 'empty';
  await chart.getByRole('button', { name: 'Hoy' }).click();
  await expect(chart.getByText('Ninguna incidencia en el periodo', { exact: true })).toBeVisible();
  states['vacío'] = await height();
  // El alto se reserva antes de los datos y no cambia con el estado (R34).
  expect(new Set(Object.values(states)).size, JSON.stringify(states)).toBe(1);
});

test('R19 (#25): la gráfica descarta respuestas obsoletas y vuelve a pedir la serie con cada señal SSE', async ({
  page,
}) => {
  const queries: string[] = [];
  const delays: Record<string, number> = {};
  await open(page, '/', {}, async (setup) => {
    await setup.route('**/api/analytics**', async (route) => {
      const period = new URL(route.request().url()).searchParams.get('period') ?? '';
      queries.push(period);
      const wait = delays[period] ?? 0;
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (period === '30d')
        return route.fulfill({
          json: {
            ...analytics,
            period,
            hourly: [{ hour: '2026-11-10T06:00:00Z', label: '2026-11-10 00:00', count: 9 }],
          },
        });
      return route.fallback();
    });
  });
  const chart = page.getByRole('region', { name: CHART });
  const rowsOf = chart.getByRole('table').getByRole('row');
  const withData = analytics.hourly.filter((bucket) => bucket.count > 0).length;
  await expect(rowsOf).toHaveCount(1 + withData);
  await page.waitForLoadState('networkidle');

  // «30 días» responde tarde; «7 días», pedido después, llega antes y la respuesta lenta no lo sustituye.
  delays['30d'] = 1500;
  await chart.getByRole('button', { name: '30 días' }).click();
  await chart.getByRole('button', { name: '7 días' }).click();
  await expect(rowsOf).toHaveCount(1 + withData);
  await page.waitForTimeout(2000);
  await expect(chart.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');
  await expect(rowsOf).toHaveCount(1 + withData);
  await expect(chart.getByRole('table')).not.toContainText('2026-11-10 00:00');

  // Una señal SSE vuelve a pedir la serie del periodo elegido.
  const before = queries.length;
  await signal(page);
  await expect.poll(() => queries.length).toBe(before + 1);
  expect(queries.at(-1)).toBe('7d');
  await page.waitForLoadState('networkidle');

  // Tres señales con la petición en vuelo: una en vuelo y una pendiente, dos peticiones en total.
  delays['7d'] = 800;
  const start = queries.length;
  for (let i = 0; i < 3; i += 1) {
    await signal(page);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(2500);
  expect(queries.length - start).toBe(2);
});

/** Encabezados de la cola en tabla, en orden (R20). */
const QUEUE_HEADERS = ['Severidad', 'Incidencia', 'Rastreador', 'Envío', 'Estado', 'Antigüedad'];

/** Celdas de una fila de la cola: todos sus hijos salvo el UUID en texto oculto. */
const cellsOf = (row: ReturnType<Page['locator']>) => row.locator(':scope > :not(.sr)');

/** Nodos que incumplen A-01 (nombre accesible de la fila = UUID), que debe afectar solo a `a.q-row`. */
async function nameMismatch(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withRules([A01_ROW_NAME]).analyze();
  return violations.flatMap(({ nodes }) => nodes.map(({ html }) => html.slice(0, 120)));
}

test('R20 (#25): la cola en tabla a 1440 px, alineada con sus encabezados, con sus datos y una parada por fila', async ({
  page,
}) => {
  await open(page, '/');
  const list = page.getByRole('region', { name: 'Lista de incidencias' });
  const head = list.locator('.q-head');
  await expect(head).toBeVisible();
  await expect(head).toHaveAttribute('aria-hidden', 'true');
  await expect(head.locator(':scope > *')).toHaveText(QUEUE_HEADERS);
  const headLefts = await head
    .locator(':scope > *')
    .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().left));
  const queueRows = list.locator('a.q-row');
  const shown = rows.filter((row) => !row.simulation);
  await expect(queueRows).toHaveCount(shown.length);
  const crit = (await resolveTokens(page, { '--crit': '' })).actual['--crit'];
  for (const [index, item] of shown.entries()) {
    const row = queueRows.nth(index);
    await expect(row).toHaveAttribute('aria-label', item.id);
    await expect(row).toHaveAttribute('href', `/incidents/${item.id}`);
    const cells = cellsOf(row);
    await expect(cells).toHaveCount(QUEUE_HEADERS.length);
    await expect(cells.first()).toHaveClass(/\brow-top\b/);
    const lefts = await cells.evaluateAll((all) => all.map((cell) => cell.getBoundingClientRect().left));
    lefts.forEach((left, column) =>
      expect(Math.abs(left - (headLefts[column] ?? 0)), `${item.id} ${QUEUE_HEADERS[column]}`).toBeLessThanOrEqual(1),
    );
    const label = item.alertType === 'ShipmentStopped' ? 'Envío detenido' : 'Llegada o salida del envío';
    await expect(cells.nth(0)).toHaveText(item.severity === 'critica' ? 'Crítica' : 'Relevante');
    await expect(cells.nth(1)).toContainText(label);
    await expect(cells.nth(1).getByText(item.id.slice(0, 8), { exact: true })).toHaveAttribute('title', item.id);
    await expect(cells.nth(2)).toContainText(item.deviceId);
    await expect(cells.nth(3)).toContainText(item.shipmentId ?? '—');
    await expect(cells.nth(4)).toContainText(item.status === 'open' ? 'Sin atender' : 'En progreso');
    const age = cells.nth(5).getByText(/^hace \d+ min$/);
    await expect(age).toHaveAttribute('title', /^2026-12-08 \d\d:\d\d:\d\d$/);
    expect(await age.evaluate((el) => getComputedStyle(el).color)).toBe(crit);
    // El tipo no se repite en la fila, y las etiquetas de las filas estrechas no se ven en la tabla.
    const text = await row.evaluate((el) => (el as HTMLElement).innerText);
    expect(text.split(label).length - 1, `${item.id} tipo`).toBe(1);
    await expect(row.getByText('Rastreador', { exact: true })).toBeHidden();
    // Una sola parada de tabulación por fila.
    await expect(row.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);
  }
  // A-01 (fuera de alcance) solo afecta a las filas: ningún otro nodo incumple la regla.
  expect((await nameMismatch(page)).filter((html) => !html.includes('class="q-row'))).toEqual([]);

  // Un clic en cualquier punto de la fila abre el detalle.
  await cellsOf(queueRows.first()).nth(2).click();
  await expect(page).toHaveURL(`${root}/incidents/${id}`);
});

test('R20 (#25): filas etiquetadas sin desbordes a 390 px (Histórico de Guardia) y a 1440 px con selección', async ({
  page,
}) => {
  await open(page, '/');
  for (const [width, height, route] of [
    [390, 844, 'guardia'],
    [1440, 900, `/incidents/${id}`],
  ] as const) {
    await page.setViewportSize({ width, height });
    if (route === 'guardia') {
      await page.goto(`${root}/`);
      await page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link', { name: 'Histórico' }).click();
    } else await page.goto(`${root}${route}`);
    const list = page.getByRole('region', { name: 'Lista de incidencias' });
    const first = list.locator('a.q-row').first();
    await expect(first).toBeVisible();
    await expect(list.locator('.q-head')).toBeHidden();
    await expect(first.getByText('Rastreador', { exact: true })).toBeVisible();
    await expect(first.getByText('Envío', { exact: true })).toBeVisible();
    await expect(first).toContainText(rows[0]!.deviceId);
    await expect(first).toContainText('Sin atender');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await horizontalOverflow(page), `${width}`).toEqual([]);
    expect(
      (await nameMismatch(page)).filter((html) => !html.includes('class="q-row')),
      `${width}`,
    ).toEqual([]);
  }
});

/** Cola con edades de horas: «hace 32 h 18 m» y la más larga que da la consola, «hace 47 h 59 m» (R20, R33). */
async function queueWithHourAges(page: Page) {
  const ago = (minutes: number) => new Date(Date.parse(now) - minutes * 60_000).toISOString();
  const ages = [32 * 60 + 18, 47 * 60 + 59];
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents',
    (route) =>
      route.fulfill({
        json: {
          items: rows
            .filter((row) => !row.simulation)
            .map((row, index) => ({ ...row, openedAt: ago(ages[index] ?? 0) })),
          nextCursor: null,
        },
      }),
  );
}

/** Textos de la cola que salen de la caja de contenido de su celda, o de la lista que los recorta. */
async function clippedQueueTexts(page: Page): Promise<string[]> {
  return page.getByRole('region', { name: 'Lista de incidencias' }).evaluate((list) => {
    const found: string[] = [];
    const edge = list.getBoundingClientRect();
    for (const cell of list.querySelectorAll<HTMLElement>('a.q-row > :not(.sr)')) {
      const style = getComputedStyle(cell);
      const box = cell.getBoundingClientRect();
      const left = box.left + parseFloat(style.paddingLeft) - 0.5;
      const right = box.right - parseFloat(style.paddingRight) + 0.5;
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const text = node.textContent?.trim() ?? '';
        if (text === '' || node.parentElement?.closest('.sr, [hidden]') != null) continue;
        if (node.parentElement !== null && getComputedStyle(node.parentElement).display === 'none') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0) continue;
        if (rect.left < left || rect.right > right || rect.right > edge.right + 0.5)
          found.push(`«${text}» ${Math.round(rect.right - Math.min(right, edge.right))} px`);
      }
    }
    return found;
  });
}

test('R20 (#25): la antigüedad y los demás datos de la tabla se leen enteros desde 46rem, con letra de 16 y de 20 px y edades de horas', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, '/', { width: 900, height: 900 }, queueWithHourAges);
  const list = page.getByRole('region', { name: 'Lista de incidencias' });
  for (const route of ['/', '/history']) {
    await page.setViewportSize({ width: 900, height: 900 });
    await page.goto(`${root}${route}`);
    await expect(list.getByText('hace 47 h 59 m', { exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const [font, widths] of [
      ['16px', [820, 860, 900, 940, 980, 1024, 1280, 1440]],
      ['20px', [1024, 1100, 1180, 1280, 1366, 1440, 1920]],
    ] as const) {
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), font);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        // El umbral de la pregunta 8 (a): a 900 px con 16 px y a 1024 px con 20 px, la cola ya es tabla.
        if ((font === '16px' && width === 900) || (font === '20px' && width === 1024))
          await expect(list.locator('.q-head'), `${route} ${font} ${width}`).toBeVisible();
        expect(await clippedQueueTexts(page), `${route} ${font} ${width}`).toEqual([]);
        expect(await horizontalOverflow(page), `${route} ${font} ${width}`).toEqual([]);
      }
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  }
});

/** Alta que llega fuera de la lista, para que Monitoreo muestre la píldora «Nueva incidencia» (R21). */
async function arrivalOutsideQueue(page: Page) {
  await page.route(
    (url) => url.pathname === '/api/dashboard/incident-arrivals',
    (route) => {
      const after = new URL(route.request().url()).searchParams.get('after');
      const items =
        after === null
          ? []
          : [
              {
                seq: '1',
                incidentId: '33334444-3333-4333-8333-333344445555',
                deviceId: 'GPS-DE-PRUEBA-03',
                alertType: 'ShipmentStopped',
                alertTypeLabel: 'Envío detenido',
                severity: 'critica',
                simulation: false,
                origin: 'webhook',
              },
            ];
      return route.fulfill({ json: { items, nextCursor: after === null ? '0' : '1', hasMore: false } });
    },
  );
}

/** Lista de la fixture con una página siguiente, para mostrar «Siguiente» (R21). */
async function queueWithNextPage(page: Page) {
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents',
    (route) => route.fulfill({ json: { items: rows.filter((row) => !row.simulation), nextCursor: 'pagina-2' } }),
  );
}

test('R21 (#25): herramientas de la cola en la tarjeta, en orden, con la línea de criterio y «Siguiente» bajo las filas', async ({
  page,
}) => {
  const box = async (locator: ReturnType<Page['locator']>) => {
    await expect(locator).toBeVisible();
    const found = await locator.boundingBox();
    if (found === null) throw new Error('sin caja');
    return found;
  };
  const middle = (b: { y: number; height: number }) => b.y + b.height / 2;
  const queue = page.getByRole('region', { name: 'Cola de incidencias' });
  const list = queue.getByRole('region', { name: 'Lista de incidencias' });

  // Monitoreo: la píldora de altas solo existe aquí (#19 R5).
  await open(page, '/', { role: 'monitorista' }, async (p) => {
    await arrivalOutsideQueue(p);
    await queueWithNextPage(p);
  });
  await expect(list.locator('a.q-row')).toHaveCount(2);
  await signal(page);
  const pill = queue.getByRole('button', { name: 'Nueva incidencia' });
  await expect(pill).toBeVisible({ timeout: 6000 });
  const card = await box(queue);
  const title = await box(queue.getByRole('heading', { name: 'Cola de atención', level: 2 }));
  const views = await box(queue.getByRole('group', { name: 'Vistas guardadas' }));
  const exportButton = await box(queue.getByRole('button', { name: 'Exportar Excel' }));
  const search = await box(queue.locator('#cola-buscar'));
  const pillBox = await box(pill);
  const firstRow = await box(list.locator('a.q-row').first());
  const lastRow = await box(list.locator('a.q-row').last());
  const criterion = await box(list.getByRole('status'));
  const next = await box(list.getByRole('button', { name: 'Siguiente' }));
  // Primera fila: «Vistas guardadas» y, a la derecha, «Exportar Excel».
  expect(title.y + title.height).toBeLessThanOrEqual(views.y);
  expect(Math.abs(middle(views) - middle(exportButton))).toBeLessThanOrEqual(4);
  expect(exportButton.x).toBeGreaterThan(views.x + views.width);
  expect(card.x + card.width - (exportButton.x + exportButton.width)).toBeLessThanOrEqual(32);
  // Segunda fila: la búsqueda y, tras ella, la píldora.
  expect(search.y).toBeGreaterThanOrEqual(views.y + views.height);
  expect(Math.abs(middle(pillBox) - middle(search))).toBeLessThanOrEqual(6);
  expect(pillBox.x).toBeGreaterThan(search.x + search.width);
  // Las filas, después; bajo ellas, la línea de criterio a la izquierda y «Siguiente» a la derecha.
  expect(firstRow.y).toBeGreaterThanOrEqual(search.y + search.height);
  expect(criterion.y).toBeGreaterThanOrEqual(lastRow.y + lastRow.height);
  await expect(list.getByRole('status')).toHaveText('Página 1 · 2 en lista');
  expect(Math.abs(middle(criterion) - middle(next))).toBeLessThanOrEqual(12);
  expect(next.x).toBeGreaterThan(criterion.x + criterion.width);
  expect(card.x + card.width - (next.x + next.width)).toBeLessThanOrEqual(32);

  // Histórico: «Filtrar por estado» y «Filtros avanzados» siguen a la búsqueda en la segunda fila.
  await page.goto(`${root}/history`);
  await expect(list.locator('a.q-row')).toHaveCount(2);
  const views2 = await box(queue.getByRole('group', { name: 'Vistas guardadas' }));
  const search2 = await box(queue.locator('#cola-buscar'));
  const status = await box(queue.getByRole('group', { name: 'Filtrar por estado' }));
  const advanced = await box(queue.getByText('Filtros avanzados', { exact: true }));
  expect(search2.y).toBeGreaterThanOrEqual(views2.y + views2.height);
  for (const item of [status, advanced]) expect(Math.abs(middle(item) - middle(search2))).toBeLessThanOrEqual(6);
  expect(status.x).toBeGreaterThan(search2.x + search2.width);
  expect(advanced.x).toBeGreaterThan(status.x + status.width);
  expect((await box(list.locator('a.q-row').first())).y).toBeGreaterThanOrEqual(search2.y + search2.height);
});

test('R21 (#25): «Sin incidencias» en un recuadro de borde discontinuo', async ({ page }) => {
  await open(page, '/', {}, async (p) => {
    await p.route(
      (url) => url.pathname === '/api/dashboard/incidents',
      (route) => route.fulfill({ json: { items: [], nextCursor: null } }),
    );
  });
  const empty = page
    .getByRole('region', { name: 'Lista de incidencias' })
    .getByText('Sin incidencias', { exact: true });
  await expect(empty).toBeVisible();
  const style = await empty.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.borderTopStyle, css.borderBottomStyle, css.borderLeftStyle, css.borderRightStyle, css.borderRadius];
  });
  expect(style).toEqual(['dashed', 'dashed', 'dashed', 'dashed', '10px']);
});

/** Fondo, sombra y relleno izquierdo de una fila, y posición de su primera celda (R22). */
async function rowLook(row: ReturnType<Page['locator']>) {
  return row.evaluate((el) => {
    const css = getComputedStyle(el);
    const first = el.querySelector('.row-top')?.getBoundingClientRect();
    return {
      background: css.backgroundColor,
      shadow: css.boxShadow,
      padding: css.paddingLeft,
      left: first?.left ?? -1,
    };
  });
}

test('R22 (#25): la fila abierta se marca en filas etiquetadas y en la tabla sin desplazar el contenido', async ({
  page,
}) => {
  await open(page, `/incidents/${id}`, { width: 1280 });
  const { actual } = await resolveTokens(page, { '--selected': '', '--accent': '', '--hover': '' });
  const bar = `${actual['--accent']} 4px 0px 0px 0px inset`;
  const ring = `${actual['--accent']} 0px 0px 0px 2px inset`;
  const list = page.getByRole('region', { name: 'Lista de incidencias' });
  const queueRows = list.locator('a.q-row');

  // Filas etiquetadas: la cola junto al detalle a 1280, 1440 y 1920 px.
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}/incidents/${id}`);
    await expect(queueRows.first()).toHaveAttribute('aria-current', 'page');
    await expect(list.locator('.q-head')).toBeHidden();
    await page.mouse.move(0, 0);
    const marked = await rowLook(queueRows.first());
    const other = await rowLook(queueRows.nth(1));
    expect(marked.background, `${width}`).toBe(actual['--selected']);
    expect(marked.shadow, `${width}`).toBe(bar);
    expect(other.shadow, `${width}`).toBe('none');
    expect(marked.padding, `${width}`).toBe(other.padding);
    expect(Math.abs(marked.left - other.left), `${width}`).toBeLessThanOrEqual(0.5);
    // El puntero da --hover sin barra.
    await queueRows.nth(1).hover();
    const hovered = await rowLook(queueRows.nth(1));
    expect(hovered.background, `${width}`).toBe(actual['--hover']);
    expect(hovered.shadow, `${width}`).toBe('none');
  }

  // Tabla: sin incidencia abierta no hay fila marcada (R23), así que se marca la primera a mano
  // para medir la misma regla en la rejilla, sola y combinada con el anillo de alta.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${root}/`);
  await expect(list.locator('.q-head')).toBeVisible();
  await page.mouse.move(0, 0);
  const before = await rowLook(queueRows.first());
  await queueRows.first().evaluate((el) => el.setAttribute('aria-current', 'page'));
  const marked = await rowLook(queueRows.first());
  expect(marked.background).toBe(actual['--selected']);
  expect(marked.shadow).toBe(bar);
  expect(marked.padding).toBe(before.padding);
  expect(Math.abs(marked.left - before.left)).toBeLessThanOrEqual(0.5);
  await queueRows.first().evaluate((el) => el.classList.add('new-arrival'));
  expect((await rowLook(queueRows.first())).shadow).toBe(`${bar}, ${ring}`);
});

test('R23 (#25): con una incidencia abierta, detalle a todo el ancho por debajo de 1280 px, cola a su izquierda desde 1280 y tres columnas a 1920', async ({
  page,
}) => {
  await open(page, `/incidents/${id}`, { width: 768 });
  const region = (name: string) => page.getByRole('region', { name, exact: true });
  const box = async (name: string) => {
    await expect(region(name)).toBeVisible();
    const found = await region(name).boundingBox();
    if (found === null) throw new Error(name);
    return found;
  };
  // A 390 px (Guardia) el detalle va solo, sin cola ni franja: nada por encima de «Volver al listado».
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/incidents/${id}`);
  await expect(page.getByRole('heading', { name: 'Envío detenido', level: 2 })).toBeVisible();
  const back = await page.getByRole('button', { name: 'Volver al listado' }).boundingBox();
  expect(Math.abs((back?.y ?? 0) - ((await region('Detalle').boundingBox())?.y ?? -100)), '390').toBeLessThanOrEqual(1);
  for (const width of [768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}/incidents/${id}`);
    await expect(page.getByRole('heading', { name: 'Envío detenido', level: 2 })).toBeVisible();
    await expect(region('Incidencias por hora'), `${width}`).toHaveCount(0);
    const content = await box('Resumen del turno');
    const detail = await box('Detalle');
    const context = await box('Contexto');
    if (width < 1280) {
      // La cola se oculta y el detalle ocupa el ancho del contenido, sin columna vacía; el contexto, debajo.
      await expect(region('Cola de incidencias'), `${width}`).toBeHidden();
      await expect(page.getByRole('button', { name: 'Volver al listado' }), `${width}`).toBeVisible();
      expect(Math.abs(detail.x - content.x), `${width} borde`).toBeLessThanOrEqual(1);
      expect(Math.abs(detail.width - content.width), `${width} ancho`).toBeLessThanOrEqual(1);
      expect(context.y, `${width} contexto`).toBeGreaterThanOrEqual(detail.y + detail.height);
      continue;
    }
    const queue = await box('Cola de incidencias');
    expect(queue.width, `${width} cola`).toBeGreaterThanOrEqual(319);
    expect(queue.width, `${width} cola`).toBeLessThanOrEqual(381);
    expect(Math.abs(queue.x - content.x), `${width} cola`).toBeLessThanOrEqual(1);
    expect(queue.x + queue.width, `${width} cola`).toBeLessThanOrEqual(detail.x);
    if (width < 1920) {
      // El contexto, bajo el detalle y en su misma columna.
      expect(context.y, `${width} contexto`).toBeGreaterThanOrEqual(detail.y + detail.height);
      expect(Math.abs(context.x - detail.x), `${width} contexto`).toBeLessThanOrEqual(1);
      expect(Math.abs(detail.x + detail.width - (content.x + content.width)), `${width} detalle`).toBeLessThanOrEqual(
        1,
      );
    } else {
      // Tres columnas: cola, detalle y contexto de 320 a 380 px, alineados arriba.
      expect(detail.x + detail.width, `${width} tres columnas`).toBeLessThanOrEqual(context.x);
      expect(context.width, `${width} contexto`).toBeGreaterThanOrEqual(319);
      expect(context.width, `${width} contexto`).toBeLessThanOrEqual(381);
      expect(Math.abs(context.x + context.width - (content.x + content.width)), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(context.y - detail.y), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(queue.y - detail.y), `${width}`).toBeLessThanOrEqual(1);
    }
  }
});

test('R23 (#25): J y K mantienen a la vista la fila abierta de la cola junto al detalle, a 1280 × 720 px', async ({
  page,
}) => {
  await open(page, `/incidents/${id}`, { width: 1280, height: 720 });
  const queueRows = page.getByRole('region', { name: 'Lista de incidencias' }).locator('a.q-row');
  await expect(queueRows.first()).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
  // Fila abierta entera dentro de la ventana, medida un fotograma después: con movimiento reducido no hay
  // desplazamiento animado que esperar.
  const inView = async () => {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return page.locator('a.q-row[aria-current="page"]').evaluate((row) => {
      const box = row.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= window.innerHeight;
    });
  };
  await page.keyboard.press('j');
  await expect(queueRows.nth(1)).toHaveAttribute('aria-current', 'page');
  expect(await inView(), 'tras J').toBe(true);
  await page.keyboard.press('k');
  await expect(queueRows.first()).toHaveAttribute('aria-current', 'page');
  expect(await inView(), 'tras K').toBe(true);
});

test('R24 (#25): detalle en tarjetas, acciones del catálogo, «Tiempo sin cerrar» en --crit, sensores separados y atribución sobre el mapa', async ({
  page,
}) => {
  await open(page, `/incidents/${id}`, { width: 1280, role: 'monitorista' });
  const detail = page.getByRole('region', { name: 'Detalle de la incidencia' });
  await expect(detail.getByRole('heading', { name: 'Envío detenido', level: 2 })).toBeVisible();
  const attend = detail.getByRole('button', { name: /^Atender/ });
  await expect(attend).toBeVisible();
  const { actual } = await resolveTokens(page, { '--crit': '', '--accent': '', '--panel': '', '--text': '' });
  const value = (label: string) => detail.getByText(label, { exact: true }).locator('xpath=..').locator('strong');

  // A-10: la meta vencida pinta «Tiempo sin cerrar» en --crit; la lectura queda en una línea.
  await expect(value('Tiempo sin cerrar')).toHaveText('18:00');
  expect(await value('Tiempo sin cerrar').evaluate((el) => getComputedStyle(el).color)).toBe(actual['--crit']);
  await expect(value('Lectura de la alerta')).toHaveText('23.4 °C');
  expect(await value('Lectura de la alerta').evaluate((el) => getComputedStyle(el).color)).toBe(actual['--text']);
  const lines = await value('Lectura de la alerta').evaluate(
    (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
  );
  expect(lines).toBeLessThan(1.5);

  // Tarjetas del catálogo: fondo --panel, radio 12 y relleno 20/24.
  const look = (el: Element) => {
    const css = getComputedStyle(el);
    return [css.backgroundColor, css.borderTopLeftRadius, css.paddingTop, css.paddingLeft];
  };
  const cardLook = [actual['--panel'], '12px', '20px', '24px'];
  for (const name of ['Protocolo', 'Observaciones del operador', 'Acciones operativas', 'Lecturas'])
    expect(await detail.getByRole('region', { name, exact: true }).evaluate(look), name).toEqual(cardLook);
  for (const label of ['Lectura de la alerta', 'Tiempo sin cerrar', 'Estado en Tive', 'Ubicación'])
    expect(await detail.getByText(label, { exact: true }).locator('xpath=..').evaluate(look), label).toEqual(cardLook);

  // Acciones: «Atender» primaria; «Consultar en Tive» y «Resolver incidencia», secundarias.
  expect(await attend.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(actual['--accent']);
  for (const name of [/^Consultar en Tive$/, /^Resolver incidencia/]) {
    const button = detail.getByRole('button', { name });
    expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor), `${name}`).toBe('rgba(0, 0, 0, 0)');
    expect(await button.evaluate((el) => getComputedStyle(el).borderTopWidth), `${name}`).toBe('1px');
  }

  // Sensores: botones separados, sin cajas que se toquen.
  const sensors = await detail
    .getByRole('group', { name: 'Elegir sensor' })
    .getByRole('button')
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
  expect(sensors.length).toBeGreaterThan(1);
  for (const [index, a] of sensors.entries())
    for (const b of sensors.slice(index + 1)) {
      const apart = a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top;
      expect(apart, `${index}`).toBe(true);
    }

  // Mapa de contexto: la atribución y las coordenadas quedan por encima de las capas de Leaflet.
  // El contenedor de Leaflet aísla sus capas (z-index 200–1000); en Chromium el panel del mapa ya
  // crea su propio contexto con su transform, así que se comprueba también el aislamiento.
  const context = page.getByRole('region', { name: 'Contexto' });
  const map = context.getByRole('img', { name: 'Mapa de la ubicación' });
  await expect(map).toBeVisible();
  expect(await map.evaluate((el) => getComputedStyle(el).isolation)).toBe('isolate');
  for (const target of [
    context.getByRole('link', { name: 'OpenStreetMap contributors' }),
    context.getByText('Ubicación: 19.5, -99.1', { exact: true }),
  ]) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box === null) throw new Error('sin caja');
    const hit = await target.evaluate(
      (el, [x, y]) => {
        const found = document.elementFromPoint(x ?? 0, y ?? 0);
        return found !== null && (found === el || el.contains(found));
      },
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    expect(hit).toBe(true);
  }
});

/** Zona del shell a la que pertenece el elemento con el foco, para comparar el orden de tabulación con el visual. */
async function focusZone(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || element === document.body) return 'body';
    if (element.matches('.skip-content')) return 'salto';
    if (element.closest('.session-block') !== null) return 'sesión';
    if (element.closest('.vistas-toggle, #vistas-panel') !== null) return 'vistas';
    if (element.closest('.section-header') !== null) return 'herramientas';
    if (element.closest('.page') !== null) return 'contenido';
    return element.tagName;
  });
}

test('R32 (#25): landmarks únicos y orden de tabulación igual al visual a 1440 y 390 px', async ({ page }) => {
  test.setTimeout(120_000);
  const data = await open(page, '/');
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', `/incidents/${id}`, '/history', '/analytics', '/admin', '/login', '/muro']) {
      data.identify(route === '/admin' ? 'admin' : null);
      await page.goto(`${root}${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const where = `${width} ${route}`;
      expect(await page.getByRole('banner').count(), where).toBeLessThanOrEqual(1);
      await expect(page.getByRole('main'), where).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 }), where).toHaveCount(1);
    }

    // Orden: salto al contenido, «Vistas», sesión, herramientas de la cabecera y contenido.
    data.identify(null);
    await page.goto(`${root}/history`);
    await expect(page.getByRole('link', { name: id }).first()).toBeAttached();
    const zones: string[] = [];
    for (let i = 0; i < 40 && zones.at(-1) !== 'contenido'; i += 1) {
      await page.keyboard.press('Tab');
      const zone = await focusZone(page);
      if (zones.at(-1) !== zone) zones.push(zone);
    }
    expect(zones, `${width}`).toEqual(['salto', 'vistas', 'sesión', 'herramientas', 'contenido']);
  }
});

test('R32 (#25): el contorno de foco de las filas de la cola se ve entero, sin recortes de la tarjeta, a 390, 1280 y 1440 px', async ({
  page,
}) => {
  await open(page, '/');
  const problems: string[] = [];
  for (const [width, route] of [
    [1440, '/'],
    [390, '/history'],
    [1280, `/incidents/${id}`],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${root}${route}`);
    const rows = page.getByRole('region', { name: 'Lista de incidencias' }).locator('a.q-row');
    await expect(rows.first()).toBeVisible();
    for (const index of [0, 1]) {
      // Foco de teclado: la modalidad que pinta :focus-visible.
      await page.keyboard.press('Shift');
      await rows.nth(index).focus();
      const cut = await rows.nth(index).evaluate((row) => {
        const style = getComputedStyle(row);
        const reach = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
        const box = row.getBoundingClientRect();
        const ring = {
          left: box.left - reach,
          right: box.right + reach,
          top: box.top - reach,
          bottom: box.bottom + reach,
        };
        const clipped: string[] = [];
        for (let el = row.parentElement; el !== null && el !== document.body; el = el.parentElement) {
          const css = getComputedStyle(el);
          if (css.overflowX === 'visible' && css.overflowY === 'visible') continue;
          const rect = el.getBoundingClientRect();
          // Caja de relleno del ancestro, más overflow-clip-margin cuando recorta con `clip`.
          const margin =
            css.overflowX === 'clip' && css.overflowY === 'clip' ? parseFloat(css.overflowClipMargin) || 0 : 0;
          const clip = {
            left: rect.left + parseFloat(css.borderLeftWidth) - margin,
            right: rect.right - parseFloat(css.borderRightWidth) + margin,
            top: rect.top + parseFloat(css.borderTopWidth) - margin,
            bottom: rect.bottom - parseFloat(css.borderBottomWidth) + margin,
          };
          const lost: string[] = [
            ...(['left', 'top'] as const).filter((side) => ring[side] < clip[side] - 0.5),
            ...(['right', 'bottom'] as const).filter((side) => ring[side] > clip[side] + 0.5),
          ];
          if (lost.length > 0)
            clipped.push(`${el.className.split(' ')[0]} (${css.overflowX}) recorta ${lost.join(', ')}`);
        }
        return { outline: style.outlineStyle, clipped };
      });
      if (cut.outline === 'none') problems.push(`${width} fila ${index}: sin contorno de foco`);
      for (const clip of cut.clipped) problems.push(`${width} fila ${index}: ${clip}`);
    }
  }
  expect(problems).toEqual([]);
});

/** Elementos que obligan a desplazar en horizontal: el documento, cajas con barra propia o que salen de la ventana. */
async function horizontalOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth - root.clientWidth > 1) found.push(`documento ${root.scrollWidth}`);
    for (const element of document.querySelectorAll<HTMLElement>('main *')) {
      if (element.closest('.leaflet-container, .uplot, .sr, [aria-hidden="true"]') !== null) continue;
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const name = `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`;
      if (['auto', 'scroll'].includes(style.overflowX) && element.scrollWidth - element.clientWidth > 1)
        found.push(`${name} desplaza ${element.scrollWidth - element.clientWidth}`);
      if (box.right > window.innerWidth + 1 || box.left < -1) found.push(`${name} fuera ${box.left}–${box.right}`);
    }
    return found;
  });
}

test('R33 (#25): sin desplazamiento horizontal a 320 px en Monitoreo e Histórico', async ({ page }) => {
  const data = await open(page, '/', { width: 320, height: 640 });
  for (const role of [null, 'monitorista'] as const) {
    data.identify(role);
    for (const route of ['/', `/incidents/${id}`, '/history']) {
      await page.goto(`${root}${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (route.startsWith('/incidents/')) await expect(page.locator('#detTitle')).toHaveText('Envío detenido');
      else await expect(page.locator('.sev').first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(await horizontalOverflow(page), `${role} ${route}`).toEqual([]);
    }
  }
});

/** Textos que ocupan más de una línea o no caben en su caja (`scrollWidth` mayor que el ancho visible). */
async function brokenTexts(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements.flatMap((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      const html = element as HTMLElement;
      const clipped = html.scrollWidth - html.clientWidth > 1;
      return lines > 1 || clipped
        ? [`«${element.textContent?.trim()}» ${lines} líneas${clipped ? ', recortado' : ''}`]
        : [];
    }),
  );
}

test('R33 (#25): la gráfica de lecturas del detalle cabe en su tarjeta a 320 px y no recorta las lecturas más recientes', async ({
  page,
}) => {
  await open(page, `/incidents/${id}`, { width: 320, height: 640 });
  const chart = page.getByRole('img', { name: 'Gráfica de temperatura' });
  await expect(chart.locator('canvas')).toBeVisible();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const fit = await chart.evaluate((box) => {
    const plot = box.querySelector('.uplot');
    const canvas = box.querySelector('canvas');
    const edge = box.getBoundingClientRect().right;
    return {
      box: box.clientWidth,
      plot: plot?.getBoundingClientRect().width ?? -1,
      canvasRight: Math.round((canvas?.getBoundingClientRect().right ?? Infinity) - edge),
    };
  });
  expect(fit.plot, `gráfica ${fit.plot} px en una tarjeta de ${fit.box} px`).toBeLessThanOrEqual(fit.box + 0.5);
  expect(fit.canvasRight).toBeLessThanOrEqual(0);
});

test('R33 (#25): la cifra del muro no se parte ni se recorta a 360, 390 y 768 px, va en la escala y mide 56 px a 1920', async ({
  page,
}) => {
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1920, 1080],
  ] as const) {
    await open(page, '/muro', { width, height });
    const figures = page.locator('.kpi dd.mono');
    await expect(figures).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await brokenTexts(page, '.kpi dd.mono'), `${width}`).toEqual([]);
    const sizes = await figures.evaluateAll((all) =>
      all.map((element) => parseFloat(getComputedStyle(element).fontSize)),
    );
    expect(
      sizes.filter((size) => !TYPE_SCALE.includes(size)),
      `${width}: tamaños fuera de la escala de R5`,
    ).toEqual([]);
    if (width === 1920)
      expect(await figures.evaluateAll((all) => all.map((element) => getComputedStyle(element).fontSize))).toEqual(
        Array(5).fill('56px'),
      );
  }
});

test('R33 (#25): con letra de 18 y 20 px, el estado del muro no corta «· último evento…» a 1024, 1440 y 1536 px', async ({
  page,
}) => {
  await open(page, '/muro');
  const cut: string[] = [];
  for (const [width, height, font] of [
    [1024, 768, '20px'],
    [1440, 900, '20px'],
    [1536, 864, '20px'],
    [1440, 900, '18px'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`${root}/muro`);
    const status = page.getByRole('status', { name: 'Estado del webhook' });
    await expect(status).toContainText('último evento hace');
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), font);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // La caja de «· último evento…» y su texto quedan dentro del estado, que recorta lo que sale (overflow: hidden).
    const parts = await status.evaluate((pill) => {
      const outer = pill.getBoundingClientRect();
      const time = pill.querySelector<HTMLElement>(':scope > .wh-time')!;
      const text = document.createRange();
      text.selectNodeContents(time);
      const out = (box: DOMRect) =>
        Math.round(
          Math.max(0, outer.left - box.left, box.right - outer.right, outer.top - box.top, box.bottom - outer.bottom),
        );
      return {
        box: out(time.getBoundingClientRect()),
        text: out(text.getBoundingClientRect()),
        hidden: pill.scrollWidth - pill.clientWidth,
      };
    });
    const key = `${width} × ${height} con ${font}`;
    if (parts.box > 0) cut.push(`${key}: la hora sale ${parts.box} px del estado`);
    if (parts.text > 0) cut.push(`${key}: el texto de la hora sale ${parts.text} px del estado`);
    if (parts.hidden > 1) cut.push(`${key}: el estado recorta ${parts.hidden} px`);
  }
  expect(cut).toEqual([]);
});

test('R33 (#25): el catálogo de Administración no parte «Editar» ni los tipos de alerta a 1440 y 1024 px', async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
  ] as const) {
    await open(page, '/admin', { width, height, role: 'admin' });
    await page
      .getByRole('navigation', { name: 'Secciones de administración' })
      .getByRole('link', { name: /Catálogo de severidad/ })
      .click();
    await expect(page.getByRole('button', { name: 'Editar' }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const types = '.catalog-table td:first-child .cell-value > span';
    await expect(page.locator(types)).toHaveCount(3);
    await expect(page.locator('.catalog-table')).not.toContainText(/ShipmentArriveDepart|ShipmentStopped/);
    expect(await brokenTexts(page, types + ', .catalog-table td button'), `${width}`).toEqual([]);
  }
});

/**
 * CLS de la carga, mayor de 3 cargas por pantalla. Ninguna pantalla tiene cota propia: todas ≤ 0,10.
 * #20 (build de 65e4a2b con esta fixture, mayor de 3 cargas): 0,428, 0,879, 0,563, 0,339, 0,563 y 0,118
 * (0,136 en 12 cargas).
 * Fase 2: Monitoreo, Histórico y el detalle bajan de 0,10. Los KPIs reservan el alto medido de una tarjeta,
 * la gráfica reserva 260 px, el detalle reserva el alto de la pantalla mientras carga y la franja de la
 * incidencia seleccionada, una línea mientras llega la cola. Peor valor en 60 cargas por pantalla (build de
 * la fase 2): 390 `/` 0,056; 390 detalle 0,001; 390 `/history` 0,033; 1440 `/` 0,013; 1440 detalle 0,016;
 * 1440 `/history` 0,034.
 * Fase 3 (R26): Analítica pinta las siete tarjetas de KPI con «…» mientras carga, reserva la línea del rango y
 * el alto de la pantalla bajo los KPIs; el pie ya no se recoloca a 390 px. Antes, con cota propia hasta R26:
 * 0,142 a 390 px y 0,147 a 1440 px.
 */
test('R34 (#25): CLS ≤ 0,10 en la carga a 390 y 1440 px en Monitoreo, el detalle, Histórico y Analítica', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const state = window as unknown as { __cls: number };
    state.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>)
        if (!entry.hadRecentInput) state.__cls += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await open(page, '/');
  const measured: string[] = [];
  const over: string[] = [];
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', `/incidents/${id}`, '/history', '/analytics']) {
      let max = 0;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await page.goto(`${root}${route}`);
        await settled(page, route);
        await page.waitForLoadState('networkidle');
        const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
        max = Math.max(max, cls);
      }
      const key = `${width} ${route.replace(id, ':id')}`;
      measured.push(`${key}: ${max.toFixed(4)}`);
      if (max > 0.1) over.push(`${key}: ${max.toFixed(4)}`);
    }
  }
  test.info().annotations.push({ type: 'CLS', description: measured.join('; ') });
  expect(over, measured.join(' | ')).toEqual([]);
});

/**
 * Rutas `/api/**` que pide Monitoreo en #20, medidas con esta fixture sobre el build de 65e4a2b:
 * la lista sola y, al abrir una incidencia, su detalle y su telemetría; con admin, también sus operaciones.
 * #25 solo añade `/api/analytics` en Monitoreo sin incidencia abierta, para la gráfica (R19).
 */
const API_LIST = [
  '/api/alert-catalog',
  '/api/auth/me',
  '/api/dashboard/incident-arrivals',
  '/api/dashboard/incidents',
  '/api/dashboard/kpis',
  '/api/dashboard/webhook-status',
];
const API_DETAIL = [...API_LIST, '/api/dashboard/incidents/:id', '/api/dashboard/incidents/:id/telemetry'].sort();

test('R34 (#25): la reserva de los KPI mide lo mismo que los KPI cargados de 390 a 1920 px, con letra de 16 y de 20 px', async ({
  page,
}) => {
  test.setTimeout(120_000);
  let release = () => {};
  let held = Promise.resolve();
  await open(page, '/history', {}, async (setup) => {
    await setup.route(
      (url) => url.pathname === '/api/dashboard/kpis',
      async (route) => {
        await held;
        await route.fallback();
      },
    );
  });
  const strip = page.getByRole('region', { name: 'Resumen del turno' });
  const height = async () => (await strip.boundingBox())?.height ?? 0;
  const mismatches: string[] = [];
  for (const font of ['16px', '20px']) {
    for (const width of [390, 768, 1024, 1280, 1440, 1920]) {
      held = new Promise<void>((done) => (release = done));
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${root}/history`);
      await expect(page.locator('a.q-row').first()).toBeVisible();
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), font);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect(strip.getByTestId('kpi-valor')).toHaveCount(0);
      const waiting = await height();
      release();
      await expect(strip.getByTestId('kpi-valor')).toHaveCount(6);
      await expect(strip.getByText('Fuera de meta', { exact: true })).toBeVisible();
      const loaded = await height();
      if (Math.abs(loaded - waiting) > 1) mismatches.push(`${font} ${width}: ${waiting} → ${loaded}`);
    }
  }
  expect(mismatches).toEqual([]);
});

test('R35 (#25): Monitoreo pide las mismas rutas de la API que en #20, más /api/analytics', async ({ page }) => {
  const paths = new Set<string>();
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/'))
      paths.add(url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':id'));
  });
  const seen = () => [...paths].sort();
  for (const role of [null, 'admin'] as const) {
    paths.clear();
    await open(page, '/', { role });
    await settled(page, '/');
    await page.waitForLoadState('networkidle');
    expect(seen(), `${role} /`).toEqual([...API_LIST, '/api/analytics'].sort());
    paths.clear();
    await page.goto(`${root}/incidents/${id}`);
    await settled(page, `/incidents/${id}`);
    await page.waitForLoadState('networkidle');
    const detail = role === 'admin' ? [...API_DETAIL, '/api/incidents/:id/operations'].sort() : API_DETAIL;
    expect(seen(), `${role} detalle`).toEqual(detail);
  }
});

/** Bloques de Analítica en el orden de R26, con el nombre que se anota en los fallos. */
function analyticsBlocks(page: Page) {
  return [
    ['periodo', page.locator('.card', { has: page.getByRole('group', { name: 'Periodo' }) })],
    ['KPIs', page.getByRole('list', { name: 'KPIs' })],
    ['Evolución por hora', page.getByRole('region', { name: 'Evolución por hora' })],
    ['Por tipo', page.getByRole('region', { name: 'Por tipo' })],
    ['Por severidad', page.getByRole('region', { name: 'Por severidad' })],
    ['Top 10', page.getByRole('region', { name: 'Top 10' })],
    ['Reincidentes', page.getByRole('region', { name: 'Reincidentes' })],
  ] as const;
}

/** Fondo, borde y radio computados de un elemento, en el formato de la tarjeta del catálogo. */
async function cardLook(locator: ReturnType<Page['locator']>): Promise<string> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.backgroundColor} ${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor} ${style.borderRadius}`;
  });
}

/** Tarjetas por fila, de arriba abajo, según su coordenada vertical. */
async function rowsOf(locator: ReturnType<Page['locator']>): Promise<number[]> {
  return locator.evaluateAll((cards) => {
    const rows = new Map<number, number>();
    for (const card of cards) {
      const top = Math.round(card.getBoundingClientRect().top);
      rows.set(top, (rows.get(top) ?? 0) + 1);
    }
    return [...rows].sort(([a], [b]) => a - b).map(([, count]) => count);
  });
}

test('R26 (#25): Analítica en tarjetas y en orden, KPIs en 4 + 3, la gráfica de R19, barras de severidad y tablas de R20', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page, '/analytics');
  const t = (
    await resolveTokens(page, {
      '--panel': '',
      '--panel2': '',
      '--line': '',
      '--muted': '',
      '--chart-line': '',
      '--crit': '',
      '--rel': '',
      '--ord': '',
    })
  ).actual;
  const card = `${t['--panel']} 1px solid ${t['--line']} 12px`;
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await settled(page, '/analytics');
    // El periodo: grupo segmentado, rango libre y el rango en hora de México, en una tarjeta.
    const period = page.locator('.card', { has: page.getByRole('group', { name: 'Periodo' }) });
    await expect(period.getByRole('form', { name: 'Rango libre' })).toBeVisible();
    await expect(period.getByTestId('rango')).toHaveText(/ · hora de México$/);
    const boxes: Record<string, { top: number; bottom: number; left: number; width: number }> = {};
    for (const [name, locator] of analyticsBlocks(page)) {
      await expect(locator, `${width} ${name}`).toBeVisible();
      const box = (await locator.boundingBox())!;
      boxes[name] = { top: box.y, bottom: box.y + box.height, left: box.x, width: box.width };
      if (name !== 'KPIs') expect(await cardLook(locator), `${width} ${name}`).toBe(card);
    }
    // Orden: cada bloque empieza bajo el anterior; «Por tipo» y «Por severidad» pueden compartir fila.
    const below = (a: string, b: string) =>
      expect(boxes[b]!.top, `${width}: ${b} bajo ${a}`).toBeGreaterThanOrEqual(boxes[a]!.bottom - 0.5);
    below('periodo', 'KPIs');
    below('KPIs', 'Evolución por hora');
    below('Evolución por hora', 'Por tipo');
    below('Evolución por hora', 'Por severidad');
    expect(boxes['Por severidad']!.top, `${width}: severidad tras tipo`).toBeGreaterThanOrEqual(
      boxes['Por tipo']!.top - 0.5,
    );
    below('Por tipo', 'Top 10');
    below('Por severidad', 'Top 10');
    below('Top 10', 'Reincidentes');
    // «Top 10» y «Reincidentes» a todo el ancho, como la lista de KPIs.
    for (const name of ['Top 10', 'Reincidentes'])
      expect(
        Math.abs(boxes[name]!.width - boxes['KPIs']!.width),
        `${width} ${name} a todo el ancho`,
      ).toBeLessThanOrEqual(1);

    // Siete KPIs en tarjetas: los cuatro de actividad en una fila y los tres de dispositivos en otra.
    const kpis = page.getByRole('list', { name: 'KPIs' }).getByRole('listitem');
    await expect(kpis).toHaveCount(7);
    for (let index = 0; index < 7; index += 1)
      expect(await cardLook(kpis.nth(index)), `${width} KPI ${index}`).toBe(card);
    expect(await rowsOf(kpis), `${width} filas de KPIs`).toEqual([4, 3]);

    // «Evolución por hora»: la gráfica de áreas de R19, con su tabla accesible.
    const hourly = page.getByRole('region', { name: 'Evolución por hora' });
    await expect(hourly.locator('.hourly-chart .uplot canvas').first()).toBeVisible();
    await expect(hourly.locator('.hourly-chart')).toHaveAttribute('data-drawn-theme', 'dark');
    const caption = hourly.locator('table caption');
    await expect(caption).toHaveText('Incidencias por hora en Hora de México');
    expect(await visuallyHidden(caption)).toBe(true);

    // Barras «Por severidad»: el color y el nombre de cada severidad, con radio 7 y largo proporcional.
    const severity = page.getByRole('region', { name: 'Por severidad' });
    const fills: number[] = [];
    for (const [sev, token, count] of [
      ['critica', '--crit', analytics.bySeverity.critica],
      ['relevante', '--rel', analytics.bySeverity.relevante],
      ['ordinaria', '--ord', analytics.bySeverity.ordinaria],
    ] as const) {
      const row = severity.getByRole('listitem').filter({ has: page.locator(`.sev[data-severity="${sev}"]`) });
      await expect(row.locator('.sev'), `${width} ${sev}`).toHaveText(SEVERITY_TEXT[sev]!);
      await expect(row.locator('.sev')).toBeVisible();
      await expect(row.getByText(`${SEVERITY_TEXT[sev]}: ${count}`, { exact: true })).toBeVisible();
      const fill = row.locator('.an-fill');
      const look = await fill.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          color: style.backgroundColor,
          radius: style.borderRadius,
          width: element.getBoundingClientRect().width,
        };
      });
      expect(look.color, `${width} ${sev}`).toBe(t[token]);
      expect(look.radius, `${width} ${sev}`).toBe('7px');
      fills.push(look.width);
    }
    const most = Math.max(...Object.values(analytics.bySeverity));
    const counts = [analytics.bySeverity.critica, analytics.bySeverity.relevante, analytics.bySeverity.ordinaria];
    counts.forEach((count, index) =>
      expect(Math.abs(fills[index]! - (fills[0]! * count) / most), `${width} largo ${index}`).toBeLessThanOrEqual(1),
    );
    // Barras «Por tipo»: una sola serie en un solo color, con radio 7, de mayor a menor.
    const types = page.getByRole('region', { name: 'Por tipo' }).locator('.an-fill');
    await expect(types).toHaveCount(analytics.byType.length);
    const typeLooks = await types.evaluateAll((all) =>
      all.map((element) => {
        const style = getComputedStyle(element);
        return `${style.backgroundColor} ${style.borderRadius}`;
      }),
    );
    expect(new Set(typeLooks)).toEqual(new Set([`${t['--chart-line']} 7px`]));

    // Tablas con el estilo de la cola (R20): encabezado de 44 px en --panel2 con letra de 12 px en --muted.
    for (const name of ['Top 10', 'Reincidentes']) {
      const region = page.getByRole('region', { name });
      const heads = await region.locator('th').evaluateAll((cells) =>
        cells.map((cell) => {
          const style = getComputedStyle(cell);
          return `${style.backgroundColor} ${style.fontSize} ${style.fontWeight} ${style.color} ${Math.round(cell.getBoundingClientRect().height)}`;
        }),
      );
      expect(new Set(heads), `${width} ${name}`).toEqual(new Set([`${t['--panel2']} 12px 500 ${t['--muted']} 44`]));
      await expect(region.locator('.cell-label').first(), `${width} ${name}`).toBeHidden();
    }
  }

  // Por debajo de 37rem, «Top 10» y «Reincidentes» en filas etiquetadas, sin desbordes.
  await page.setViewportSize({ width: 390, height: 844 });
  await settled(page, '/analytics');
  for (const name of ['Top 10', 'Reincidentes']) {
    const region = page.getByRole('region', { name });
    await expect(region.locator('thead')).toHaveCSS('position', 'absolute');
    await expect(region.getByRole('cell').first().locator('.cell-label')).toBeVisible();
  }
  const order: number[] = [];
  for (const [, locator] of analyticsBlocks(page)) order.push((await locator.boundingBox())!.y);
  expect(order, '390: orden de las tarjetas').toEqual([...order].sort((a, b) => a - b));
  expect(await horizontalOverflow(page)).toEqual([]);
});

/** Secciones de Administración: nombre, destino y descripción de cada enlace (R27). */
const ADMIN_SECTIONS = [
  ['Usuarios y roles', '#sec-usuarios', 'Altas, bajas y permisos'],
  ['Catálogo de severidad', '#sec-catalogo', 'Severidad y protocolo por tipo'],
  ['Auditoría', '#sec-auditoria', 'Quién hizo qué y cuándo'],
  ['Conciliación con Tive', '#sec-conciliacion', 'Recuperar alertas faltantes'],
  ['Supervisión de alertas Tive', '#sec-supervision', 'Cobertura y duplicados'],
] as const;

test('R27 (#25): Administración con su h1, secciones en un grupo segmentado que se ajusta, contenido en tarjetas y «Volver al listado» de 44 px', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page, '/admin', { role: 'admin' });
  const t = (
    await resolveTokens(page, {
      '--panel': '',
      '--panel2': '',
      '--line': '',
      '--selected': '',
      '--outline': '',
      '--muted': '',
    })
  ).actual;
  const card = `${t['--panel']} 1px solid ${t['--line']} 12px`;
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`${root}/admin`);
    await settled(page, '/admin');
    await expect(page.getByRole('heading', { level: 1 }), `${width}`).toHaveText(['Administración']);

    // Grupo segmentado horizontal: --panel2 y radio 10, enlaces de 44 px con su destino y su descripción.
    const nav = page.getByRole('navigation', { name: 'Secciones de administración' });
    expect(
      await nav.evaluate((element) => {
        const style = getComputedStyle(element);
        return `${style.backgroundColor} ${style.borderRadius} ${style.display} ${style.flexWrap}`;
      }),
      `${width} grupo`,
    ).toBe(`${t['--panel2']} 10px flex wrap`);
    const links = nav.getByRole('link');
    await expect(links).toHaveCount(ADMIN_SECTIONS.length);
    for (const [index, [name, href, description]] of ADMIN_SECTIONS.entries()) {
      const link = links.nth(index);
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toContainText(name);
      await expect(link).toContainText(description);
      expect((await link.boundingBox())!.height, `${width} ${name}`).toBeGreaterThanOrEqual(43.5);
    }
    // Una fila a 1440 y 1024 px; a 390 px se ajusta en varias, sin desbordes.
    const rows = await rowsOf(links);
    if (width >= 1024) expect(rows, `${width} filas del grupo`).toEqual([5]);
    else expect(rows.length, `${width} filas del grupo`).toBeGreaterThan(1);
    expect(await horizontalOverflow(page), `${width}`).toEqual([]);

    // Cada sección: su enlace con aria-current y --selected, y el contenido en una tarjeta.
    for (const [index, [name, href]] of ADMIN_SECTIONS.entries()) {
      await links.nth(index).click();
      const content = page.locator(href);
      await expect(content, `${width} ${name}`).toBeVisible();
      await expect(links.nth(index)).toHaveAttribute('aria-current', 'page');
      await expect(nav.locator('[aria-current]')).toHaveCount(1);
      expect(
        await links.nth(index).evaluate((element) => getComputedStyle(element).backgroundColor),
        `${width} ${name} seleccionado`,
      ).toBe(t['--selected']);
      expect(await cardLook(content), `${width} ${name} en tarjeta`).toBe(card);
      if (href === '#sec-catalogo') {
        await expect(page.getByRole('cell', { name: /Llegada o salida del envío/ })).toBeVisible();
        const heads = await content.locator('th').evaluateAll((cells) =>
          cells
            .filter((cell) => cell.getBoundingClientRect().width > 1)
            .map((cell) => {
              const style = getComputedStyle(cell);
              return `${style.backgroundColor} ${style.fontSize} ${style.color} ${Math.round(cell.getBoundingClientRect().height)}`;
            }),
        );
        if (width >= 1024)
          expect(new Set(heads), `${width} encabezado del catálogo`).toEqual(
            new Set([`${t['--panel2']} 12px ${t['--muted']} 44`]),
          );
      }
      if (href === '#sec-auditoria')
        await expect(page.getByRole('cell', { name: 'Resolución de incidencia' })).toBeVisible();
    }

    // «Volver al listado»: botón secundario de 44 px por debajo de 1280 px.
    const back = page.getByRole('button', { name: 'Volver al listado' });
    if (width >= 1280) await expect(back).toBeHidden();
    else {
      await expect(back).toBeVisible();
      const look = await back.evaluate((element) => {
        const style = getComputedStyle(element);
        return `${style.backgroundColor} ${style.borderTopWidth} ${style.borderTopColor} ${style.borderRadius} ${element.getBoundingClientRect().height}`;
      });
      expect(look, `${width} Volver al listado`).toBe(`rgba(0, 0, 0, 0) 1px ${t['--outline']} 10px 44`);
    }
  }
});

/**
 * Lo que una tarjeta corta: descendientes que salen de su caja de relleno y textos que su caja recorta. Ignora lo
 * oculto, lo que solo leen los lectores de pantalla (`.sr` o recortado con `inset(50%)`) y lo que vive dentro de un
 * contenedor con desplazamiento propio.
 */
async function clippedInside(card: ReturnType<Page['locator']>): Promise<string[]> {
  return card.evaluate((root) => {
    const found: string[] = [];
    const outer = root.getBoundingClientRect();
    const frame = getComputedStyle(root);
    const left = outer.left + parseFloat(frame.borderLeftWidth);
    const right = outer.right - parseFloat(frame.borderRightWidth);
    for (const element of root.querySelectorAll<HTMLElement>('*')) {
      if (element.closest('.sr, [aria-hidden="true"]') !== null) continue;
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      let hidden: HTMLElement | null = element;
      while (hidden !== null && hidden !== root && getComputedStyle(hidden).clipPath !== 'inset(50%)')
        hidden = hidden.parentElement;
      if (hidden !== null && hidden !== root) continue;
      let scroller = element.parentElement;
      while (
        scroller !== null &&
        scroller !== root &&
        !['auto', 'scroll'].includes(getComputedStyle(scroller).overflowX)
      )
        scroller = scroller.parentElement;
      if (scroller !== null && scroller !== root) continue;
      const name = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}.${[...element.classList].join('.')}`;
      if (box.left < left - 1 || box.right > right + 1)
        found.push(`${name} sale de la tarjeta (${Math.round(box.left - left)}, ${Math.round(box.right - right)})`);
      if (['hidden', 'clip'].includes(style.overflowX) && element.scrollWidth - element.clientWidth > 1)
        found.push(`${name} recorta ${element.scrollWidth - element.clientWidth} px de su texto`);
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || node.textContent?.trim() === '') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        if (text.left < left - 1 || text.right > right + 1)
          found.push(`el texto «${node.textContent?.trim()}» de ${name} sale de la tarjeta`);
      }
    }
    return found;
  });
}

test('R27 (#25): la tarjeta de Auditoría no recorta el campo de búsqueda ni los valores a 320 px con letra de 20 px', async ({
  page,
}) => {
  await open(page, '/admin#sec-auditoria', { width: 320, height: 640, role: 'admin' });
  await settled(page, '/admin');
  await page.evaluate(() => (document.documentElement.style.fontSize = '20px'));
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const card = page.locator('#sec-auditoria');
  await expect(card.getByRole('cell', { name: 'Resolución de incidencia' })).toBeVisible();
  await expect(card.getByRole('searchbox', { name: 'Usuario, acción o incidencia' })).toBeVisible();
  expect(await clippedInside(card)).toEqual([]);
  expect(await horizontalOverflow(page)).toEqual([]);
});

/** Tamaños de letra computados, en px, de cada elemento del localizador. */
async function fontSizes(locator: ReturnType<Page['locator']>): Promise<number[]> {
  return locator.evaluateAll((all) => all.map((element) => parseFloat(getComputedStyle(element).fontSize)));
}

test('R28 (#25): muro a 1920 × 1080, 1536 × 864 y 1440 × 900 con la escala de sala, el reloj en la primera fila, cinco KPIs en una fila, una sola vista y CLS ≤ 0,10', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const state = window as unknown as { __cls: number };
    state.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>)
        if (!entry.hadRecentInput) state.__cls += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const problems: string[] = [];
  const measured: string[] = [];
  for (const [width, height] of [
    [1920, 1080],
    [1536, 864],
    [1440, 900],
  ] as const) {
    await fresh(page);
    await open(page, '/muro', { width, height });
    const key = `${width} × ${height}`;
    await expect(page.locator('.wall .kpi')).toHaveCount(5);
    await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
    const critical = page.getByRole('region', { name: 'Críticas abiertas' });
    await expect(critical.getByRole('listitem')).not.toHaveCount(0);
    const events = page.getByRole('region', { name: 'Últimos eventos' }).getByRole('listitem');
    await expect(events).not.toHaveCount(0);
    // La línea de estado llena: es la que empujaba el reloj a una segunda fila (H3 y H4 de la revisión).
    const status = page.getByRole('status', { name: 'Estado del webhook' });
    await expect(status).toContainText('último evento hace');
    await expect(page.getByText('Actualizando datos', { exact: true })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // A pantalla completa: sin barra lateral ni navegación «Vistas».
    await expect(page.locator('.app-sidebar')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Vistas' })).toHaveCount(0);

    const minimums: Array<[string, ReturnType<Page['locator']>, number]> = [
      ['«Centro de monitoreo»', page.getByRole('heading', { level: 1, name: 'Centro de monitoreo' }), 24],
      ['títulos de panel', page.locator('.wall h2'), 24],
      ['estado de conexión', status, 20],
      ['reloj', page.locator('.clock time'), 48],
      ['cifras', page.locator('.wall .kpi dd.mono'), 56],
      ['etiquetas de KPI', page.locator('.wall .kpi dt'), 20],
      ['nota de KPI', page.locator('.wall .kpi dd.hint'), 20],
      ['tipo de evento', critical.getByRole('heading', { level: 3 }), 24],
      ['identificador y espera', critical.getByRole('listitem').locator('.mono'), 20],
      ['dispositivo y estado', critical.getByRole('listitem').locator('p'), 20],
      ['leyenda', page.getByRole('list', { name: 'Leyenda de severidad' }).getByRole('listitem'), 20],
      ['últimos eventos', events, 20],
    ];
    for (const [name, locator, minimum] of minimums) {
      const sizes = await fontSizes(locator);
      if (sizes.length === 0) problems.push(`${key} ${name}: sin elementos`);
      else if (Math.min(...sizes) < minimum) problems.push(`${key} ${name}: ${Math.min(...sizes)} px < ${minimum}`);
    }
    problems.push(...(await offScale(page)).map((entry) => `${key} fuera de la escala de R5: ${entry}`));
    // El reloj comparte fila con el título, a la derecha; nunca baja bajo la línea de estado.
    const header = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      return { title: box('.wall h1'), clock: box('.clock'), wall: box('.wall'), summary: box('.summary') };
    });
    if (header.clock.top >= header.title.bottom)
      problems.push(`${key}: el reloj baja a una segunda fila (${header.clock.top} ≥ ${header.title.bottom})`);
    if (Math.abs(header.clock.right - header.wall.right) > 1)
      problems.push(`${key}: el reloj no queda a la derecha (${header.clock.right} ≠ ${header.wall.right})`);
    // La línea de estado no separa sus partes: «· último evento…» sigue al texto del estado o abre la segunda línea.
    const parts = await status.evaluate((pill) => {
      const text = document.createRange();
      text.selectNodeContents(pill.querySelector(':scope > span:not(.wh-dot):not(.wh-time)')!);
      const main = text.getBoundingClientRect();
      const time = pill.querySelector(':scope > .wh-time')!.getBoundingClientRect();
      const dot = pill.querySelector(':scope > .wh-dot')!.getBoundingClientRect();
      return { main: main.right, top: main.top, time: time.left, timeTop: time.top, dot: dot.left };
    });
    if (Math.abs(parts.timeTop - parts.top) < 4 ? parts.time - parts.main > 12 : Math.abs(parts.time - parts.dot) > 1)
      problems.push(`${key}: la línea de estado separa sus partes (${parts.main} → ${parts.time})`);
    // Cinco tarjetas en una fila y una sola vista: el documento no se desplaza.
    const rows = await rowsOf(page.locator('.wall .kpi'));
    if (rows.join() !== '5') problems.push(`${key}: KPIs en filas ${rows.join(' + ')}`);
    if (
      (await cardLook(page.locator('.wall .kpi').first())) !==
      (await cardLook(page.getByRole('region', { name: 'Últimos eventos' })))
    )
      problems.push(`${key}: las tarjetas de KPI no tienen el aspecto común`);
    const scroll = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      width: document.documentElement.scrollWidth,
    }));
    if (scroll.height > height) problems.push(`${key}: el documento mide ${scroll.height} px de alto`);
    if (scroll.width > width) problems.push(`${key}: el documento mide ${scroll.width} px de ancho`);
    // Estabilidad de la carga (R34), con la línea de estado ya llena.
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    measured.push(`${key}: ${cls.toFixed(4)}`);
    if (cls > 0.1) problems.push(`${key}: CLS ${cls.toFixed(4)}`);
  }
  test.info().annotations.push({ type: 'CLS', description: measured.join('; ') });
  expect(problems, measured.join(' | ')).toEqual([]);
});

/** Antigüedad de la más antigua sin atender que el muro muestra como `12345:06` (8 caracteres, N1). */
async function withLongOldest(page: Page) {
  const openedAt = new Date(Date.parse(now) - (12345 * 60 + 6) * 1000).toISOString();
  await page.route(
    (url) => url.pathname === '/api/dashboard/kpis',
    (route) =>
      route.fulfill({
        json: {
          openCount: 2,
          criticalCount: 1,
          criticalUnattendedCount: 1,
          relevantCount: 1,
          ordinaryCount: 0,
          resolvedInShiftCount: 2,
          oldestUnattended: { id, openedAt, elapsedMinutes: 12345, targetMinutes: 5, overTarget: true },
        },
      }),
  );
}

test('R28 (#25): las cinco cifras del muro comparten tamaño y caben enteras, también con 8 caracteres, de 320 a 1440 px', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  for (const [long, setup] of [
    [false, undefined],
    [true, withLongOldest],
  ] as const) {
    for (const [width, height] of [
      [320, 640],
      [360, 800],
      [768, 1024],
      [1280, 800],
      [1440, 900],
    ] as const) {
      await fresh(page);
      await open(page, '/muro', { width, height }, setup);
      const figures = page.locator('.wall .kpi dd.mono');
      await expect(figures).toHaveCount(5);
      if (long) await expect(figures.nth(3)).toHaveText('12345:06');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const key = `${width}${long ? ' 12345:06' : ''}`;
      problems.push(...(await brokenTexts(page, '.wall .kpi dd.mono')).map((entry) => `${key}: ${entry}`));
      const sizes = await fontSizes(figures);
      if (new Set(sizes).size !== 1) problems.push(`${key}: tamaños distintos ${sizes.join(', ')}`);
      if (sizes.some((size) => !TYPE_SCALE.includes(size))) problems.push(`${key}: fuera de la escala ${sizes}`);
    }
  }
  expect(problems).toEqual([]);
});

/** Las tres severidades abiertas y con ubicación, para tener un pin de cada una (R29). */
async function pinsForAll(page: Page) {
  const all = rows.map((row) => ({ ...row, simulation: false }));
  await page.route(
    (url) => url.pathname === '/api/dashboard/incidents',
    (route) => route.fulfill({ json: { items: all, nextCursor: null } }),
  );
  await page.route(
    (url) => url.pathname.endsWith('/telemetry'),
    (route) => {
      const index = all.findIndex((row) => route.request().url().includes(row.id));
      return route.fulfill({
        json: {
          from: now,
          to: now,
          points: [],
          truncated: false,
          location: { latitude: 19.3 + index * 0.2, longitude: -99.3 + index * 0.2, address: null, entryTime: now },
        },
      });
    },
  );
}

test('R29 (#25): pines con contorno opaco de 2 px en --pin-halo y 3:1 frente a la tesela y al contorno, en Modo muro y Guardia · Mapa, al alternar el tema', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const tile = 'rgb(220, 229, 216)';
  const problems: string[] = [];
  for (const [view, width, height] of [
    ['Modo muro', 1920, 1080],
    ['Guardia · Mapa', 390, 844],
  ] as const) {
    await fresh(page);
    await open(page, view === 'Modo muro' ? '/muro' : '/', { width, height }, pinsForAll);
    if (view === 'Guardia · Mapa')
      await page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link', { name: 'Mapa' }).click();
    const pins = page.locator('.leaflet-overlay-pane path');
    await expect(pins).toHaveCount(3);
    for (const theme of ['dark', 'light'] as const) {
      if (theme === 'light') {
        // Sin recargar: el muro no tiene selector de tema, así que se cambia `data-theme` como lo hace el selector.
        if (view === 'Modo muro')
          await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
        else await toggleTheme(page, 'light');
      }
      const t = (await resolveTokens(page, { '--pin-halo': '', '--crit': '', '--rel': '', '--ord': '' })).actual;
      await expect
        .poll(() => pins.evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke)), `${view} ${theme}`)
        .toEqual(Array(3).fill(t['--pin-halo']));
      const looks = await pins.evaluateAll((paths) =>
        paths.map((path) => {
          const style = getComputedStyle(path);
          return {
            stroke: style.stroke,
            fill: style.fill,
            width: style.strokeWidth,
            opacity: `${style.strokeOpacity} ${style.fillOpacity}`,
          };
        }),
      );
      expect(new Set(looks.map(({ fill }) => fill)), `${view} ${theme} rellenos`).toEqual(
        new Set([t['--crit'], t['--rel'], t['--ord']]),
      );
      for (const { stroke, fill, width: line, opacity } of looks) {
        const key = `${view} ${theme} ${fill}`;
        if (line !== '2px') problems.push(`${key}: contorno de ${line}`);
        if (opacity !== '1 1') problems.push(`${key}: opacidad ${opacity}`);
        const outer = Math.max(contrastRatio(stroke, tile), contrastRatio(fill, tile));
        if (outer < 3) problems.push(`${key}: ${outer.toFixed(2)} frente a la tesela`);
        const inner = contrastRatio(fill, stroke);
        if (inner < 3) problems.push(`${key}: ${inner.toFixed(2)} frente al contorno`);
      }
    }
  }
  expect(problems).toEqual([]);
});

/** Abre Guardia · Mapa a 390 × 844 con un pin de cada severidad (R29). */
async function guardMap(page: Page) {
  await open(page, '/', { width: 390, height: 844 }, pinsForAll);
  await page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link', { name: 'Mapa' }).click();
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(3);
}

test('R29 (#25): al cambiar el tema, Guardia · Mapa repinta los pines y conserva el zoom y el encuadre del usuario', async ({
  page,
}) => {
  await guardMap(page);
  const pins = page.locator('.leaflet-overlay-pane path');
  // El encuadre es dónde caen los pines en la pantalla: cambia con el zoom y con el desplazamiento.
  const view = () =>
    pins.evaluateAll((paths) =>
      paths
        .map((path) => {
          const box = path.getBoundingClientRect();
          return `${Math.round(box.x + box.width / 2)},${Math.round(box.y + box.height / 2)}`;
        })
        .sort(),
    );
  const fitted = await view();
  await page.locator('.leaflet-control-zoom-in').click();
  await expect.poll(view).not.toEqual(fitted);
  await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0);
  let zoomed = await view();
  await expect
    .poll(async () => {
      const next = await view();
      const same = next.join() === zoomed.join();
      zoomed = next;
      return same;
    })
    .toBe(true);

  await toggleTheme(page, 'light');
  const t = (await resolveTokens(page, { '--pin-halo': '', '--crit': '', '--rel': '', '--ord': '' })).actual;
  await expect
    .poll(() => pins.evaluateAll((paths) => paths.map((path) => getComputedStyle(path).stroke)))
    .toEqual(Array(3).fill(t['--pin-halo']));
  expect(new Set(await pins.evaluateAll((paths) => paths.map((path) => getComputedStyle(path).fill)))).toEqual(
    new Set([t['--crit'], t['--rel'], t['--ord']]),
  );
  expect(await view(), 'el tema no reencuadra el mapa').toEqual(zoomed);
});

test('R6 (#25): con movimiento reducido, Guardia · Mapa muestra las teselas sin fundido, como el muro', async ({
  page,
}) => {
  await guardMap(page);
  const loaded = page.locator('.leaflet-tile-loaded');
  await expect(loaded.first()).toBeVisible();
  // El reloj de la prueba está fijo: un fundido por JavaScript no avanzaría y dejaría las teselas en gris.
  expect(
    await loaded.evaluateAll((tiles) => [...new Set(tiles.map((tile) => getComputedStyle(tile).opacity))]),
  ).toEqual(['1']);
});

test('R30 (#25): Guardia a 390 px con tarjetas de radio 12, la etiqueta común, «Atender» primario y «Ver detalle» de 44 px, la pestaña activa en --selected y una sola barra fija inferior', async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const theme of ['dark', 'light'] as const) {
    await fresh(page);
    await open(page, '/', { width: 390, height: 844, theme, role: 'monitorista' });
    const guard = page.getByRole('region', { name: 'Guardia' });
    const cards = guard.locator('.cards > li');
    await expect(cards.first()).toBeVisible();
    await expect(guard.getByRole('button', { name: 'Atender' })).not.toHaveCount(0);
    const t = (
      await resolveTokens(page, {
        '--panel': '',
        '--line': '',
        '--outline': '',
        '--accent': '',
        '--on-accent': '',
        '--selected': '',
      })
    ).actual;
    // Sin barra inferior del shell: solo la navegación de Guardia queda fija abajo.
    expect(await fixedAtBottom(page), theme).toEqual(['Guardia móvil']);
    // El aviso y las tarjetas, con el aspecto de tarjeta común.
    const card = `${t['--panel']} 1px solid ${t['--line']} 12px`;
    for (const look of await cards.evaluateAll((all) =>
      all.map((element) => {
        const style = getComputedStyle(element);
        return `${style.backgroundColor} ${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor} ${style.borderRadius}`;
      }),
    ))
      expect(look, `${theme} tarjeta`).toBe(card);
    expect(await cardLook(guard.getByRole('status').filter({ hasText: 'sin atender' }))).toBe(card);
    // La etiqueta de severidad de R4 en cada tarjeta con severidad.
    expect(await cards.locator('.sev[data-severity]').count()).toBe(await cards.count());
    // «Atender» primario y «Ver detalle» secundario, ambos de 44 px con la letra de los botones comunes.
    const looks = async (locator: ReturnType<Page['locator']>) =>
      locator.evaluateAll((all) =>
        all.map((element) => {
          const style = getComputedStyle(element);
          return `${style.backgroundColor} ${style.color} ${style.borderTopWidth} ${style.borderTopColor} ${style.borderRadius} ${style.fontWeight} ${style.fontSize} ${Math.round(element.getBoundingClientRect().height)}`;
        }),
      );
    for (const look of await looks(guard.getByRole('button', { name: 'Atender' })))
      expect(look, `${theme} Atender`).toBe(
        `${t['--accent']} ${t['--on-accent']} 1px ${t['--accent']} 10px 500 14px 44`,
      );
    const details = guard.getByRole('link', { name: /^Ver detalle/ });
    await expect(details).toHaveCount(await cards.count());
    const text = await page.evaluate(() => getComputedStyle(document.body).color);
    for (const look of await looks(details))
      expect(look, `${theme} Ver detalle`).toBe(`rgba(0, 0, 0, 0) ${text} 1px ${t['--outline']} 10px 500 14px 44`);
    // Navegación inferior con iconos y texto, y la pestaña activa con el seleccionado común.
    const tabs = page.getByRole('navigation', { name: 'Guardia móvil' }).getByRole('link');
    await expect(tabs).toHaveText(['Alertas', 'Mapa', 'Histórico', 'Turno']);
    await expect(tabs.locator('svg')).toHaveCount(4);
    const current = page.getByRole('navigation', { name: 'Guardia móvil' }).locator('[aria-current="page"]');
    await expect(current).toHaveText('Alertas');
    await expect(current).toHaveCSS('background-color', t['--selected']!);
    expect(await horizontalOverflow(page), theme).toEqual([]);
  }
});

/** Caja, fondo de pantalla, título y ancho de un diálogo abierto (R31). */
async function dialogLook(dialog: ReturnType<Page['locator']>) {
  return dialog.evaluate((element) => {
    const style = getComputedStyle(element);
    const backdrop = getComputedStyle(element, '::backdrop');
    const title = getComputedStyle(element.querySelector('h2')!);
    return {
      box: `${style.backgroundColor} ${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor} ${style.borderRadius} ${backdrop.backgroundColor}`,
      title: `${title.fontFamily} ${title.fontWeight} ${title.fontSize}/${title.lineHeight} ${title.color}`,
      width: Math.round(element.getBoundingClientRect().width),
    };
  });
}

test('R31 (#25): diálogos de sesión y de cierre guiado como tarjeta modal en --panel, borde --line, radio 14, el mismo título y --backdrop', async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const theme of ['dark', 'light'] as const) {
    await fresh(page);
    const data = await open(page, '/', { theme });
    const t = (await resolveTokens(page, { '--panel': '', '--line': '', '--backdrop': '', '--text': '' })).actual;
    const box = `${t['--panel']} 1px solid ${t['--line']} 14px ${t['--backdrop']}`;

    // Sesión: se abre al expirar la sesión, con el foco en «Correo»; mide 440 px y Escape devuelve el foco.
    data.identify('admin');
    await page.goto(`${root}/admin`);
    await page.route('**/api/reconciliation/run', (route) =>
      route.fulfill({ json: { error: 'unauthorized' }, status: 401 }),
    );
    await page.getByRole('link', { name: /Conciliación con Tive/ }).click();
    const reconcile = page.getByRole('button', { name: 'Conciliar ahora' });
    await reconcile.focus();
    await page.keyboard.press('Enter');
    const session = page.getByRole('dialog', { name: 'Iniciar sesión' });
    await expect(session.getByLabel('Correo')).toBeFocused();
    const sessionLook = await dialogLook(session);
    expect(sessionLook.box, `${theme} sesión`).toBe(box);
    expect(sessionLook.width, `${theme} sesión`).toBe(440);
    await page.keyboard.press('Escape');
    await expect(session).toHaveCount(0);
    await expect(reconcile).toBeFocused();

    // Cierre guiado: abre con el foco en su título, conserva su ancho y Escape devuelve el foco.
    data.identify('monitorista');
    await page.goto(`${root}/incidents/${id}`);
    const resolve = page.getByRole('button', { name: /^Resolver incidencia/ });
    await resolve.click();
    const guided = page.getByRole('dialog', { name: 'Resolver incidencia' });
    await expect(guided.getByRole('heading', { name: 'Resolver incidencia' })).toBeFocused();
    const guidedLook = await dialogLook(guided);
    expect(guidedLook.box, `${theme} cierre guiado`).toBe(box);
    expect(guidedLook.width, `${theme} cierre guiado`).toBe(768);
    await page.keyboard.press('Escape');
    await expect(guided).toHaveCount(0);
    await expect(resolve).toBeFocused();

    // El mismo título en los dos: 18/600 de la interfaz, en --text.
    expect(sessionLook.title, theme).toBe(guidedLook.title);
    expect(sessionLook.title, theme).toMatch(new RegExp(` 600 18px/24px ${t['--text']!.replace(/[()]/g, '\\$&')}$`));
  }
});
