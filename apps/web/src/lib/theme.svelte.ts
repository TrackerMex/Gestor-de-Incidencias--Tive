/** Tema oscuro/claro persistente (R6). `dark` por defecto. */
export type ThemeName = 'dark' | 'light';

const STORAGE_KEY = 'tive.theme';

function stored(): ThemeName | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'light' || raw === 'dark' ? raw : null;
  } catch {
    return null;
  }
}

/** Tema activo. Se sincroniza con `document.documentElement.dataset.theme`. */
export const theme = $state<{ name: ThemeName }>({ name: 'dark' });

function apply(name: ThemeName): void {
  theme.name = name;
  document.documentElement.dataset['theme'] = name;
  try {
    window.localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // Sin almacenamiento la vista sigue funcionando en la sesión actual.
  }
}

/** Lee la preferencia guardada (o `dark`) y la aplica al documento. */
export function initTheme(): void {
  apply(stored() ?? 'dark');
}

/** Alterna entre oscuro y claro y persiste la elección. */
export function toggleTheme(): void {
  apply(theme.name === 'dark' ? 'light' : 'dark');
}
