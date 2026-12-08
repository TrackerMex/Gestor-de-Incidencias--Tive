<script lang="ts">
  import { onMount } from 'svelte';
  import { getAdminUsers } from './lib/api.ts';
  import { MX_LABEL } from './lib/format-mx.ts';
  import { login, logout, refreshSession, session } from './lib/auth.svelte.ts';
  import { initTheme, theme, toggleTheme } from './lib/theme.svelte.ts';
  import { DashboardStream, type StreamStatus } from './lib/sse.ts';
  import { audioSignal, initAudioBoard } from './lib/audio-board.svelte.ts';
  import { initWebhookStatus, refreshWebhookStatus } from './lib/webhook-status-board.svelte.ts';
  import WebhookIndicator from './components/WebhookIndicator.svelte';
  import List from './pages/List.svelte';
  import Detail from './pages/Detail.svelte';
  import Admin from './pages/Admin.svelte';
  import Analytics from './pages/Analytics.svelte';

  let href = $state(window.location.href);
  let reloadToken = $state(0);
  let adminTick = $state(0);
  let streamStatus: StreamStatus = $state('conectado');
  let email = $state('');
  let password = $state('');

  function navigate(to: string): void {
    history.pushState({}, '', to);
    href = window.location.href;
  }

  function filterFromUrl(): string {
    const status = new URL(href).searchParams.get('status') ?? '';
    return status === 'open' || status === 'in_progress' || status === 'resolved' ? status : '';
  }

  function searchFromUrl(): string {
    return new URL(href).search;
  }

  let stream: DashboardStream | null = null;

  onMount(() => {
    const onPop = (): void => {
      href = window.location.href;
    };
    window.addEventListener('popstate', onPop);
    void refreshSession();
    initTheme();
    initAudioBoard();
    initWebhookStatus();
    stream = new DashboardStream(
      (signal) => {
        reloadToken += 1;
        audioSignal(signal);
        void refreshWebhookStatus();
      },
      (status) => {
        streamStatus = status;
      },
    );
    stream.connect();
    return () => {
      window.removeEventListener('popstate', onPop);
      stream?.disconnect();
    };
  });

  function detailId(): string | null {
    const match = /^\/incidents\/([^/]+)$/.exec(new URL(href).pathname);
    return match?.[1] ?? null;
  }

  function isAdminPath(): boolean {
    const pathname = new URL(href).pathname;
    return pathname === '/admin' || pathname.startsWith('/admin/');
  }

  function isAnalyticsPath(): boolean {
    return new URL(href).pathname === '/analytics';
  }

  async function submitLogin(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    await login(email, password);
  }

  async function openAdmin(): Promise<void> {
    if (session.user?.role === 'admin') {
      if (isAdminPath()) adminTick += 1;
      else navigate('/admin');
      return;
    }
    // Sin rol admin la sonda ejerce la guardia: 401 reabre el login y 403 avisa.
    try {
      await getAdminUsers();
    } catch {
      // Lo gestionan los handlers de sesión (modal o aviso).
    }
  }
</script>

<header>
  <div style="display: flex; align-items: center; gap: 12px">
    <div aria-hidden="true" class="brand-mark">TM</div>
    <div class="brand-text">
      <strong>Gestor de Incidencias</strong>
      <span>TRACKER MÉXICO GPS</span>
    </div>
  </div>
  <h1 class="sr">Tive · Gestor de Incidencias</h1>
  <WebhookIndicator disconnected={streamStatus !== 'conectado'} />
  <button type="button" class="only-wide ghost" aria-label={theme.name === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'} title="Tema oscuro/claro" onclick={() => toggleTheme()}>
    {#if theme.name === 'dark'}☾{:else}☀{/if}
  </button>
  {#if session.user === null}
    <p>Vista pública · solo lectura</p>
    <button onclick={() => { session.loginOpen = true; }}>Iniciar sesión</button>
  {:else}
    <p class="mono">{session.user.email} · {session.user.role}</p>
    <button onclick={() => void logout()}>Salir</button>
    <button onclick={() => void openAdmin()}>Administración</button>
  {/if}
  {#if session.forbiddenNotice}
    <p role="alert">Permisos insuficientes <button onclick={() => { session.forbiddenNotice = false; }}>Cerrar</button></p>
  {/if}
</header>

{#if session.loginOpen}
  <div role="dialog" aria-label="Iniciar sesión">
    <form onsubmit={submitLogin}>
      <label>Correo <input type="email" name="email" bind:value={email} autocomplete="username" /></label>
      <label>Contraseña <input type="password" name="password" bind:value={password} autocomplete="current-password" /></label>
      {#if session.loginError !== null}<p role="alert">{session.loginError}</p>{/if}
      <button type="submit">Entrar</button>
      <button type="button" onclick={() => { session.loginOpen = false; }}>Cancelar</button>
    </form>
  </div>
{/if}

<main>
  {#if isAdminPath()}
    <Admin onNavigate={navigate} refreshToken={adminTick} />
  {:else if isAnalyticsPath()}
    <Analytics />
  {:else if detailId() !== null}
    {@const currentId = detailId()}
    {#if currentId !== null}
      <Detail id={currentId} reloadToken={reloadToken} onBack={() => navigate('/')} />
    {/if}
  {:else}
    <List filter={filterFromUrl()} search={searchFromUrl()} reloadToken={reloadToken} onNavigate={navigate} />
  {/if}
</main>

<footer>
  <nav aria-label="Vistas">
    <a href="/" onclick={(e) => { e.preventDefault(); navigate('/'); }}>Monitoreo</a>
    <a href="/analytics" onclick={(e) => { e.preventDefault(); navigate('/analytics'); }}>Analítica</a>
  </nav>
  <p class="mono">
    {#if streamStatus === 'reconectando'}Reconectando · {:else}En vivo (SSE) · {/if}
    {MX_LABEL}
  </p>
</footer>
