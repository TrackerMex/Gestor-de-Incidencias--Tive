import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';

/**
 * Se monta cuando las fuentes locales están listas, o tras 1 s como mucho. Así el primer pintado ya usa
 * Inter y Plex Mono: ninguna etiqueta cambia de línea al llegar la fuente y la carga no salta (#25 R34).
 */
const FACES = ['400 1em Inter', '500 1em Inter', '600 1em Inter', '400 1em "IBM Plex Mono"', '600 1em "IBM Plex Mono"'];
const fontsReady = Promise.all(FACES.map((face) => document.fonts.load(face))).catch(() => undefined);
const giveUp = new Promise((resolve) => setTimeout(resolve, 1000));

const app = Promise.race([fontsReady, giveUp]).then(() =>
  mount(App, { target: document.getElementById('app') as HTMLElement }),
);

export default app;
