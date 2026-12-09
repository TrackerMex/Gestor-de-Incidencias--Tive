import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveShortcut, type ShortcutContext } from './shortcuts.ts';

const idle: ShortcutContext = { inField: false, hasSelection: false, canAttend: false, canResolve: false };

/** R7: resolución pura de atajos de la consola. */
describe('R7: atajos J/K/A/C// solo fuera de campos editables', () => {
  test('navegación y foco sin sesión ni selección', () => {
    assert.equal(resolveShortcut('j', idle), 'next');
    assert.equal(resolveShortcut('k', { ...idle, hasSelection: true }), 'prev');
    assert.equal(resolveShortcut('/', idle), 'focus-search');
  });

  test('mayúsculas no disparan y los campos editables se ignoran', () => {
    assert.equal(resolveShortcut('J', { ...idle, hasSelection: true, canAttend: true, canResolve: true }), null);
    for (const key of ['j', 'k', '/', 'a', 'c']) {
      assert.equal(
        resolveShortcut(key, { inField: true, hasSelection: true, canAttend: true, canResolve: true }),
        null,
      );
    }
  });

  test('atender y resolver exigen sesión y estado', () => {
    assert.equal(resolveShortcut('a', idle), null);
    assert.equal(resolveShortcut('c', idle), null);
    assert.equal(resolveShortcut('a', { ...idle, canAttend: true }), 'attend');
    assert.equal(resolveShortcut('c', { ...idle, canResolve: true }), 'open-resolve');
    assert.equal(resolveShortcut('x', { ...idle, canAttend: true, canResolve: true }), null);
  });
});
