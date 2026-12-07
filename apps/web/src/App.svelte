<script lang="ts">
  import { onMount } from 'svelte';
  import { getAdminUsers } from './lib/api.ts';
  import { MX_LABEL } from './lib/format-mx.ts';
  import { login, logout, refreshSession, session } from './lib/auth.svelte.ts';
  import { DashboardStream, type StreamStatus } from './lib/sse.ts';
  import List from './pages/List.svelte';
  import Detail from './pages/Detail.svelte';

  let path = $state(window.location.pathname);
  let reloadToken = $state(0);
  let streamStatus: StreamStatus = $state('conectado');
  let email = $state('');
  let password = $state('');
  let adminCount: number | null = $state(null);

  function navigate(to: string): void {
    history.pushState({}, '', to);
    path = window.location.pathname;
  }

  function filterFromUrl(): string {
    const status = new URLSearchParams(window.location.search).get('status') ?? '';
    return status === 'open' || status === 'in_progress' || status === 'resolved' ? status : '';
  }

  let stream: DashboardStream | null = null;

  onMount(() => {
    const onPop = (): void => {
      path = window.location.pathname;
    };
    window.addEventListener('popstate', onPop);
    void refreshSession();
    stream = new DashboardStream(
      () => {
        reloadToken += 1;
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
    const match = /^\/incidents\/([^/]+)$/.exec(path);
    return match?.[1] ?? null;
  }

  async function submitLogin(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    await login(email, password);
  }

  async function probeAdmin(): Promise<void> {
    adminCount = null;
    try {
      adminCount = (await getAdminUsers()).length;
    } catch {
      adminCount = null;
    }
  }
</script>

<header>
  <h1>Tive · Gestor de Incidencias</h1>
  {#if session.user === null}
    <p>Vista pública · solo lectura</p>
    <button onclick={() => { session.loginOpen = true; }}>Iniciar sesión</button>
  {:else}
    <p class="mono">{session.user.email} · {session.user.role}</p>
    <button onclick={() => void logout()}>Salir</button>
    <button onclick={() => void probeAdmin()}>Administración</button>
    {#if adminCount !== null}<p class="mono">Usuarios: {adminCount}</p>{/if}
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
  {#if detailId() !== null}
    {@const currentId = detailId()}
    {#if currentId !== null}
      <Detail id={currentId} reloadToken={reloadToken} onBack={() => navigate('/')} />
    {/if}
  {:else}
    <List filter={filterFromUrl()} reloadToken={reloadToken} onNavigate={navigate} />
  {/if}
</main>

<footer>
  <p class="mono">
    {#if streamStatus === 'reconectando'}Reconectando · {:else}En vivo (SSE) · {/if}
    {MX_LABEL}
  </p>
</footer>
