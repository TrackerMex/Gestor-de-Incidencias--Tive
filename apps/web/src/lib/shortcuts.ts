/** Atajos de teclado de la consola (R7). Lógica pura para poder probarla sin DOM. */

export type ShortcutAction = 'next' | 'prev' | 'focus-search' | 'attend' | 'open-resolve';

export interface ShortcutContext {
  /** El foco está en un campo editable (se ignora todo). */
  readonly inField: boolean;
  /** Hay una incidencia seleccionada en la cola. */
  readonly hasSelection: boolean;
  /** Hay sesión y la seleccionada está abierta. */
  readonly canAttend: boolean;
  /** Hay sesión y la seleccionada no está resuelta. */
  readonly canResolve: boolean;
}

/** Resuelve la tecla pulsada a una acción, o `null` si no aplica. Solo minúsculas sin modificadores. */
export function resolveShortcut(key: string, ctx: ShortcutContext): ShortcutAction | null {
  if (ctx.inField) return null;
  if (key === 'j') return 'next';
  if (key === 'k' && ctx.hasSelection) return 'prev';
  if (key === '/') return 'focus-search';
  if (key === 'a' && ctx.canAttend) return 'attend';
  if (key === 'c' && ctx.canResolve) return 'open-resolve';
  return null;
}

/** `true` si el evento de teclado nace de un campo editable. */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (el === null || typeof (el as HTMLElement).tagName !== 'string') return false;
  const tag = (el as HTMLElement).tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable === true;
}
