<script lang="ts">
  import { login, session } from '@/lib/auth.svelte.ts';
  import { theme, toggleTheme } from '@/lib/theme.svelte.ts';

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

<main id="app-content" tabindex="-1" class="login-page">
  <div class="login-card">
    <div class="login-top">
      <div class="login-brand">
        <div aria-hidden="true" class="brand-mark">TM</div>
        <div class="brand-text">
          <strong>Gestor de Incidencias</strong>
          <span>TRACKER MÉXICO GPS</span>
          <span class="session-public">Vista pública · solo lectura</span>
        </div>
      </div>
      <button
        type="button"
        class="btn-icon"
        aria-label={theme.name === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        title="Tema oscuro/claro"
        onclick={() => toggleTheme()}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
        >
          {#if theme.name === 'dark'}<circle cx="12" cy="12" r="4" /><path
              d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"
            />
          {:else}<path d="M20 15a8 8 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z" />{/if}
        </svg>
      </button>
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
        <p role="alert" id="login-error" class="notice-error">Correo o contraseña incorrectos.</p>
      {/if}

      <label>
        Correo
        <input
          type="email"
          name="email"
          bind:value={email}
          autocomplete="username"
          placeholder="nombre@empresa.mx"
          aria-invalid={session.loginError !== null}
          aria-describedby={session.loginError !== null ? 'login-error' : undefined}
        />
      </label>
      <label>
        Contraseña
        <input
          type="password"
          name="password"
          bind:value={password}
          autocomplete="current-password"
          placeholder="••••••••"
          aria-invalid={session.loginError !== null}
          aria-describedby={session.loginError !== null ? 'login-error' : undefined}
        />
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
      <a
        href="/"
        onclick={(e) => {
          e.preventDefault();
          onNavigate('/');
        }}>Volver al tablero público →</a
      >
    </div>
  </div>
</main>

<style>
  .login-page {
    min-height: 100dvh;
    justify-content: center;
    padding: var(--space-8) var(--shell-gutter);
  }
  .login-card {
    width: min(100%, 27.5rem);
    margin-inline: auto;
    display: grid;
    gap: var(--space-4);
  }
  .login-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-bottom: var(--space-2);
  }
  .login-brand {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  .login-brand .session-public {
    white-space: normal;
  }
  form {
    padding: clamp(1rem, 3vw, 1.5rem);
    display: grid;
    gap: var(--space-4);
  }
  form > div:first-child,
  label {
    display: grid;
    gap: var(--space-1);
  }
  h1 {
    margin: 0;
    font: 600 var(--type-title) var(--font-ui);
  }
  label {
    font-weight: 500;
  }
  label input {
    width: 100%;
    min-width: 0;
    min-height: var(--touch-target);
    font-size: 1rem;
  }
  form button {
    min-height: var(--touch-target);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  form button:disabled {
    cursor: wait;
  }
  form span,
  .login-note span {
    color: var(--muted);
  }
  .notice-error,
  .notice-expired {
    margin: 0;
    padding: var(--space-3);
    border-radius: var(--radius-control);
  }
  .notice-error {
    background: var(--crit-bg);
    color: var(--crit);
  }
  .notice-expired {
    background: var(--rel-bg);
    color: var(--rel);
  }
  .login-note {
    border-top: 1px solid var(--line);
    padding-block: var(--space-3);
    display: grid;
    gap: var(--space-1);
  }
  .login-note a {
    color: var(--accent);
    font-weight: 600;
    display: inline-flex;
    min-height: var(--touch-target);
    align-items: center;
    justify-self: start;
  }
  @media (min-width: 1024px) {
    h1 {
      font: 600 var(--type-title) var(--font-ui);
    }
  }
</style>
