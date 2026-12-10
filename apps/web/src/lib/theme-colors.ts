/**
 * Colores de tema para lo que no se pinta con CSS (gráficas de uPlot y pines de Leaflet), #25 R1.
 * Se leen de los tokens de `app.css` en tiempo de dibujo, sin repliegues literales: los valores viven
 * solo en la hoja de estilos.
 */
export type ColorToken = `--${string}`;

/** Valor vigente de un token de color en el elemento dado (por defecto, `<html>`). */
export function themeColor(name: ColorToken, element: Element = document.documentElement): string {
  return getComputedStyle(element).getPropertyValue(name).trim();
}

/** Llama a `onChange` cada vez que cambia `data-theme` en `<html>`. Devuelve la función que deja de observar. */
export function onThemeChange(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
