<script lang="ts">
  import { login, session } from '../lib/auth.svelte.ts';

  interface Props {
    onNavigate: (path: string) => void;
  }
  let { onNavigate }: Props = $props();

  let email = $state('');
  let password = $state('');

  const params = new URLSearchParams(window.location.search);
  const nextRaw = params.get('next') ?? '/';
  const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/';
  const expiredParam = params.get('expired') === '1';

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (await login(email, password)) onNavigate(next);
  }
</script>

<div class="login-page">
  <div class="login-card">
    <div class="login-brand">
      <div aria-hidden="true" class="brand-mark">TM</div>
      <div class="brand-text">
        <strong>Gestor de Incidencias</strong>
        <span>TRACKER MÉXICO GPS</span>
      </div>
    </div>

    <form aria-label="Iniciar sesión" class="panel" onsubmit={submit}>
      <div>
        <h1>Iniciar sesión</h1>
        <span>Para atender y resolver incidencias, consultar Tive en vivo y exportar.</span>
      </div>

      {#if session.expired || expiredParam}
        <p role="status" class="notice-expired">Tu sesión expiró. Vuelve a iniciar sesión para continuar.</p>
      {/if}
      {#if session.loginError !== null}
        <p role="alert" class="notice-error">Correo o contraseña incorrectos.</p>
      {/if}

      <label>
        Correo
        <input type="email" name="email" bind:value={email} autocomplete="username" placeholder="nombre@empresa.mx" aria-invalid={session.loginError !== null} class:field-error={session.loginError !== null} />
      </label>
      <label>
        Contraseña
        <input type="password" name="password" bind:value={password} autocomplete="current-password" placeholder="••••••••" aria-invalid={session.loginError !== null} class:field-error={session.loginError !== null} />
      </label>
      {#if session.submitting}
        <button type="button" disabled>Verificando…</button>
      {:else}
        <button type="submit">Entrar</button>
      {/if}
      <span>¿Olvidaste tu contraseña? Pídele a un admin que la restablezca.</span>
    </form>

    <div class="login-note">
      <strong>No necesitas sesión para ver el tablero</strong>
      <span>Sin sesión se ve todo lo que llega por webhook: incidencias, mapa, lecturas y analítica.</span>
      <a href="/" onclick={(e) => { e.preventDefault(); onNavigate('/'); }}>Volver al tablero público →</a>
    </div>
  </div>
</div>

<style>
  .login-page {
    min-height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px;
    box-sizing: border-box;
  }
  .login-card {
    width: 400px;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .login-brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  form {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
  }
  h1 + span {
    font-size: 13px;
    color: var(--muted);
  }
  form > div:first-child {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 500;
  }
  label input {
    height: 40px;
    padding: 0 12px;
    border-radius: 6px;
    border: 1px solid var(--line2);
    background: var(--panel2);
    color: var(--text);
    font: inherit;
    font-weight: 400;
  }
  .field-error {
    border-color: var(--crit) !important;
  }
  form button[type='submit'],
  form button[type='button'] {
    height: 42px;
    border-radius: 6px;
    border: 0;
    background: var(--accent);
    color: #ffffff;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  form button[type='button']:disabled {
    cursor: wait;
    opacity: 0.8;
  }
  form > span:last-child {
    font-size: 12px;
    color: var(--muted);
  }
  .notice-error {
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--crit-bg);
    color: var(--crit);
    font-size: 13px;
  }
  .notice-expired {
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--rel-bg);
    color: var(--rel);
    font-size: 13px;
  }
  .login-note {
    padding: 14px 16px;
    border-radius: 8px;
    border: 1px dashed var(--line2);
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
  }
  .login-note a {
    font-weight: 600;
    color: var(--text);
  }
</style>
