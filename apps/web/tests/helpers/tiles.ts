import type { Page } from '@playwright/test';

export const TILE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Teselas locales: las pruebas nunca tocan la red externa (H5). */
export async function stubTiles(page: Page): Promise<void> {
  await page.route('**tile.openstreetmap.org**', async (route) => {
    await route.fulfill({ contentType: 'image/png', body: TILE_PNG });
  });
}

/** Simula la caída de teselas: el detalle debe seguir accesible con el texto. */
export async function failTiles(page: Page): Promise<void> {
  await page.route('**tile.openstreetmap.org**', async (route) => {
    await route.abort();
  });
}
