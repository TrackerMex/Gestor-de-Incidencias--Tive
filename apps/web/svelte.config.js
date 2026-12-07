import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** Preprocesado TS compartido por `vite build` y `svelte-check`; runes de Svelte 5. */
export default {
  preprocess: vitePreprocess(),
  compilerOptions: { runes: true },
};
