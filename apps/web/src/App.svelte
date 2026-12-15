<script lang="ts">
  import { onMount } from 'svelte';
  import { getAdminUsers } from './lib/api.ts';
  import { formatMxDateTime } from './lib/format-mx.ts';
  import { login, logout, refreshSession, session } from './lib/auth.svelte.ts';
  import { initTheme, theme, toggleTheme } from './lib/theme.svelte.ts';
  import { DashboardStream, type StreamStatus } from './lib/sse.ts';
  import {
    audioSignal,
    dismissAudioNotice,
    enableAudioBoard,
    initAudioBoard,
    setAudioSuspended,
  } from './lib/audio-board.svelte.ts';
  import { initWebhookStatus, refreshWebhookStatus, webhookUi } from './lib/webhook-status-board.svelte.ts';
  import WebhookIndicator from './components/WebhookIndicator.svelte';
  import AudioLogView from './components/AudioLogView.svelte';
  import AudioNotice from './components/AudioNotice.svelte';
  import Admin from './pages/Admin.svelte';
  import Analytics from './pages/Analytics.svelte';
  import Console from './pages/Console.svelte';
  import Login from './pages/Login.svelte';
  import Wall from './pages/Wall.svelte';
  import GuardMobile from './pages/GuardMobile.svelte';
  import { guardHref } from './lib/mobile-guard.ts';
  import { audioUi, setAudioMode, setVoiceUri, testVoice } from './lib/audio-board.svelte.ts';
  import type { AudioMode } from './lib/audio-modes.ts';

  let href = $state(window.location.href);
  const mobileQuery = window.matchMedia('(max-width: 480px)');
  let mobile = $state(mobileQuery.matches);
  // A ≤ 767 px el aviso de sesión pasa al panel «Vistas» (#25 R9): se pinta una sola vez.
  const compactQuery = window.matchMedia('(max-width: 767.98px)');
  let compact = $state(compactQuery.matches);
  let vistasOpen = $state(false);
  let vistasToggle: HTMLButtonElement | undefined = $state();
  let guardReturn = $state<string | null>(null);
  const guardUrl = $derived(isHistoryPath() ? guardHref(href, 'historico') : href);
  let reloadToken = $state(0);
  let queueVisit = $state(0);
  let adminTick = $state(0);
  let streamStatus: StreamStatus = $state('conectado');
  let email = $state('');
  let password = $state('');

  function readLocation(): void {
    const wasWall = isWallPath();
    href = window.location.href;
    if (wasWall && !isWallPath()) void refreshSession();
    guardReturn = typeof history.state?.guardReturn === 'string' ? history.state.guardReturn : null;
    setAudioSuspended(isWallPath());
    if (isWallPath()) audioMenuOpen = false;
  }

  function navigate(to: string, opts?: { replace?: boolean }): void {
    vistasOpen = false;
    const current = new URL(guardUrl, window.location.origin);
    const returnTo =
      mobile && to.startsWith('/incidents/') && (current.pathname === '/' || current.pathname === '/history')
        ? current.pathname + current.search
        : null;
    if (opts?.replace) history.replaceState({ guardReturn: returnTo }, '', to);
    else history.pushState({ guardReturn: returnTo }, '', to);
    readLocation();
  }

  function backFromGuardDetail(): void {
    if (guardReturn !== null) history.back();
    else navigate('/');
  }

  function showSessionDialog(dialog: HTMLDialogElement) {
    const previous = document.activeElement;
    dialog.showModal();
    return {
      destroy() {
        dialog.close();
        if (previous instanceof HTMLElement && previous.isConnected && !dialog.contains(previous)) {
          previous.focus();
        } else {
          document.querySelector<HTMLButtonElement>('.login-btn')?.focus();
        }
      },
    };
  }

  function cancelSessionDialog(event?: Event): void {
    event?.preventDefault();
    session.loginOpen = false;
    session.expired = false;
  }

  function filterFromUrl(): string {
    const status = new URL(href).searchParams.get('status') ?? '';
    return status === 'open' || status === 'in_progress' || status === 'resolved' ? status : '';
  }

  function searchFromUrl(): string {
    return new URL(href).search;
  }

  const AUDIO_MODES: Array<[AudioMode, string]> = [
    ['all', 'Todas'],
    ['critical-relevant', 'Críticas y relevantes'],
    ['critical', 'Solo críticas'],
    ['muted', 'Silenciada'],
  ];

  let stream: DashboardStream | null = null;
  let audioMenuOpen = $state(false);
  let voiceSel = $state('auto');
  let voiceTouched = $state(false);

  // La selección local refleja lo guardado hasta el primer gesto del
  // operador (así llega tarde o temprano la lectura inicial); después
  // publica cada cambio. Robusto al orden entre montaje e initAudioBoard.
  $effect(() => {
    if (!voiceTouched) {
      voiceSel = audioUi.voiceUri ?? 'auto';
    } else {
      const current = voiceSel;
      setVoiceUri(current === 'auto' ? null : current || null);
    }
  });

  const VOICE_LABEL: Record<AudioMode, string> = {
    all: 'Todas',
    'critical-relevant': 'Críticas y relevantes',
    critical: 'Solo críticas',
    muted: 'Silenciada',
  };

  function refreshNow(): void {
    reloadToken += 1;
    void refreshWebhookStatus();
  }

  function isActivePath(path: string): boolean {
    return new URL(href).pathname === path;
  }

  onMount(() => {
    readLocation();
    const onWidth = (): void => {
      mobile = mobileQuery.matches;
      compact = compactQuery.matches;
    };
    window.addEventListener('popstate', readLocation);
    mobileQuery.addEventListener('change', onWidth);
    compactQuery.addEventListener('change', onWidth);
    if (!isWallPath()) void refreshSession();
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
      window.removeEventListener('popstate', readLocation);
      mobileQuery.removeEventListener('change', onWidth);
      compactQuery.removeEventListener('change', onWidth);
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

  function isHistoryPath(): boolean {
    return new URL(href).pathname === '/history';
  }

  function queueSection(): 'history' | 'monitor' {
    if (isHistoryPath()) return 'history';
    if (!mobile && detailId() !== null && new URL(href).searchParams.get('section') === 'history') return 'history';
    return 'monitor';
  }

  // Entrar desde «Vistas» reinicia la página incluso si se elige la misma sección (#25 R41).
  function enterQueue(path: '/' | '/history'): void {
    queueVisit += 1;
    navigate(path);
  }

  function isAnalyticsPath(): boolean {
    return new URL(href).pathname === '/analytics';
  }

  function isWallPath(): boolean {
    return isActivePath('/muro') || isActivePath('/wall');
  }

  function isLoginPath(): boolean {
    return new URL(href).pathname === '/login';
  }

  /** Título de la cabecera de sección según la ruta y el ancho (#25 R10, «Títulos de sección»). */
  function sectionTitle(): string {
    if (isAnalyticsPath()) return 'Analítica de incidencias';
    if (isAdminPath()) return 'Administración';
    if (mobile && detailId() === null) return 'Guardia';
    return queueSection() === 'history' ? 'Histórico' : 'Monitoreo';
  }

  /** Cierra el panel «Vistas» con Escape y devuelve el foco a su botón (#25 R11). */
  function onVistasKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !vistasOpen) return;
    vistasOpen = false;
    vistasToggle?.focus();
  }

  /** Un clic fuera del panel «Vistas» y de su botón lo cierra (#25 R11). */
  function onOutsidePointer(event: PointerEvent): void {
    if (!vistasOpen) return;
    const target = event.target;
    if (target instanceof Element && target.closest('#vistas-panel, .vistas-toggle') !== null) return;
    vistasOpen = false;
  }

  /** Último evento del webhook en HH:MM:SS (hora de México) para el pie. */
  function lastEventMx(): string | null {
    const at = webhookUi.view?.lastWebhookAt ?? null;
    if (at === null) return null;
    return formatMxDateTime(at).slice(11);
  }

  function loginReturnTo(): string {
    const current = new URL(href);
    const back = `${current.pathname}${current.search}`;
    return back === '/login' || back.startsWith('/login?') ? '/' : back;
  }

  function openLogin(): void {
    session.loginError = null;
    navigate(`/login?next=${encodeURIComponent(loginReturnTo())}`);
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

<svelte:window onkeydown={onVistasKey} />
<svelte:document onpointerdown={onOutsidePointer} />

{#snippet navIcon(name: 'monitor' | 'history' | 'chart' | 'wall' | 'admin')}
  <svg
    aria-hidden="true"
    class="nav-icon"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {#if name === 'monitor'}<path d="M3 12h4l3-8 4 16 3-8h4" />
    {:else if name === 'history'}<path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" />
    {:else if name === 'chart'}<path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M3 20h18" />
    {:else if name === 'wall'}<rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8" /><path
        d="M12 16v4"
      />
    {:else}<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3z" /><path d="m9 12 2 2 4-4" />{/if}
  </svg>
{/snippet}

{#snippet sessionNotice()}
  {#if session.user === null}
    <span class="session-public">Vista pública · solo lectura</span>
  {:else}
    <span class="user-chip"
      ><span aria-hidden="true" class="avatar">{(session.user.email[0] ?? '?').toUpperCase()}</span><span
        class="user-email"
        title={`${session.user.email} · ${session.user.role}`}>{session.user.email} · {session.user.role}</span
      ></span
    >
  {/if}
{/snippet}

{#if isWallPath()}
  <Wall {reloadToken} {streamStatus} />
{:else if isLoginPath()}
  <Login onNavigate={navigate} />
{:else}
  <a class="skip-content" href="#app-content">Ir al contenido</a>
  <div class="app">
    <header class="app-sidebar">
      <div class="brand">
        <div aria-hidden="true" class="brand-mark">TM</div>
        <div class="brand-text">
          <strong>Gestor de Incidencias</strong>
          <span>TRACKER MÉXICO GPS</span>
        </div>
      </div>
      <button
        type="button"
        class="btn vistas-toggle"
        aria-expanded={vistasOpen}
        aria-controls="vistas-panel"
        bind:this={vistasToggle}
        onclick={() => {
          vistasOpen = !vistasOpen;
        }}
        ><svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg
        >Vistas</button
      >
      <div id="vistas-panel" class="vistas-panel" class:open={vistasOpen}>
        <nav aria-label="Vistas" class="vistas-nav">
          <a
            href="/"
            class="nav-item"
            aria-current={isActivePath('/') || (detailId() !== null && queueSection() === 'monitor')
              ? 'page'
              : undefined}
            onclick={(e) => {
              e.preventDefault();
              enterQueue('/');
            }}>{@render navIcon('monitor')}Monitoreo</a
          >
          <a
            href="/history"
            class="nav-item"
            aria-current={queueSection() === 'history' ? 'page' : undefined}
            onclick={(e) => {
              e.preventDefault();
              enterQueue('/history');
            }}>{@render navIcon('history')}Histórico</a
          >
          <a
            href="/analytics"
            class="nav-item"
            aria-current={isAnalyticsPath() ? 'page' : undefined}
            onclick={(e) => {
              e.preventDefault();
              navigate('/analytics');
            }}>{@render navIcon('chart')}Analítica</a
          >
          <a
            href="/muro"
            class="nav-item"
            onclick={(e) => {
              e.preventDefault();
              navigate('/muro');
            }}>{@render navIcon('wall')}Modo muro</a
          >
          {#if session.user?.role === 'admin'}
            <button
              type="button"
              class="nav-item"
              aria-current={isAdminPath() ? 'page' : undefined}
              onclick={() => {
                vistasOpen = false;
                void openAdmin();
              }}>{@render navIcon('admin')}Administración</button
            >
          {/if}
        </nav>
        {#if compact}
          <p class="panel-session">{@render sessionNotice()}</p>
        {/if}
      </div>
      <div class="session-block">
        {#if !compact}{@render sessionNotice()}{/if}
        {#if session.user === null}
          <button type="button" class="btn login-btn" onclick={() => openLogin()}>Iniciar sesión</button>
        {:else}
          <button type="button" class="btn session-exit" onclick={() => void logout()}>Salir</button>
        {/if}
      </div>
    </header>
    {#if vistasOpen}<div class="vistas-backdrop" aria-hidden="true"></div>{/if}

    {#if session.loginOpen}
      <dialog
        aria-labelledby="session-dialog-title"
        class="session-dialog dialog-card"
        use:showSessionDialog
        oncancel={cancelSessionDialog}
      >
        <form onsubmit={submitLogin}>
          <h2 id="session-dialog-title" class="dialog-title">Iniciar sesión</h2>
          <p>Para atender y resolver incidencias, consultar Tive en vivo y exportar.</p>
          {#if session.expired}<p role="status">Tu sesión expiró. Vuelve a iniciar sesión para continuar.</p>{/if}
          <!-- svelte-ignore a11y_autofocus (Foco inicial al abrir el diálogo de sesión) -->
          <label
            >Correo <input
              type="email"
              name="email"
              bind:value={email}
              autocomplete="username"
              autofocus
              aria-invalid={session.loginError !== null}
              aria-describedby={session.loginError === null ? undefined : 'session-dialog-error'}
            /></label
          >
          <label
            >Contraseña <input
              type="password"
              name="password"
              bind:value={password}
              autocomplete="current-password"
              aria-invalid={session.loginError !== null}
              aria-describedby={session.loginError === null ? undefined : 'session-dialog-error'}
            /></label
          >
          {#if session.loginError !== null}<p role="alert" id="session-dialog-error">{session.loginError}</p>{/if}
          {#if session.submitting}
            <button type="button" disabled>Verificando…</button>
          {:else}
            <button type="submit">Entrar</button>
          {/if}
          <button type="button" class="btn" onclick={() => cancelSessionDialog()}>Cancelar</button>
        </form>
      </dialog>
    {/if}

    <div class="app-panel">
      <main id="app-content" tabindex="-1">
        <div class="section-header">
          <h1>{sectionTitle()}</h1>
          <div class="head-tools">
            <WebhookIndicator disconnected={streamStatus !== 'conectado'} />
            <label class="only-wide voice-select" title="Voz">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                ><path d="M11 5 6 9H2v6h4l5 4V5z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path
                  d="M19 5a10 10 0 0 1 0 14"
                ></path></svg
              >
              <span class="voice-label">Voz</span>
              <select
                aria-label="Voz"
                class="field"
                value={audioUi.mode}
                onchange={(e) => setAudioMode((e.currentTarget as HTMLSelectElement).value as AudioMode)}
              >
                {#each AUDIO_MODES as [value, label]}
                  <option {value}>{label}</option>
                {/each}
              </select>
            </label>
            <button
              type="button"
              class="btn-icon"
              aria-label="Actualizar ahora"
              title="Actualizar ahora"
              onclick={() => refreshNow()}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path></svg
              >
            </button>
            <section aria-label="Avisos audibles" class="audio-menu">
              <button
                type="button"
                class="btn-icon"
                aria-label="Avisos"
                aria-expanded={audioMenuOpen}
                title="Avisos audibles"
                onclick={() => {
                  audioMenuOpen = !audioMenuOpen;
                }}
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  ><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.7 21a2 2 0 0 1-3.4 0"
                  ></path></svg
                >
              </button>
              {#if audioMenuOpen}
                <div class="audio-panel">
                  <div role="group" aria-label="Modalidad de avisos" class="segmented">
                    {#each AUDIO_MODES as [value, label]}
                      <button aria-pressed={audioUi.mode === value} onclick={() => setAudioMode(value)}>
                        {label}
                      </button>
                    {/each}
                  </div>
                  <label
                    >Voz del navegador
                    <select
                      aria-label="Voz del navegador"
                      class="field"
                      bind:value={voiceSel}
                      onchange={() => {
                        voiceTouched = true;
                      }}
                    >
                      <option value="auto">Automática</option>
                      {#each audioUi.voices as voice (voice.uri ?? voice.name)}
                        <option value={voice.uri ?? ''}>{voice.name} ({voice.lang})</option>
                      {/each}
                    </select>
                  </label>
                  <div>
                    <button type="button" class="btn" onclick={() => testVoice()}>Probar voz</button>
                  </div>
                  {#if audioUi.voiceTest !== null}<p role="status">{audioUi.voiceTest}</p>{/if}
                  {#if !audioUi.audioOn}
                    <button class="btn btn-primary" onclick={() => void enableAudioBoard()}>Activar audio</button>
                  {:else}
                    <p>Audio activado</p>
                  {/if}
                  {#if audioUi.denied}<p role="alert">El navegador denegó el audio: vuelve a pulsar «Activar audio».</p
                    >{/if}
                  {#if audioUi.blocked}<p role="alert">Reproducción bloqueada: vuelve a pulsar «Activar audio».</p>{/if}
                  {#if audioUi.feedError}<p role="alert">Avisos no disponibles; el listado sigue en vivo.</p>{/if}
                  <AudioNotice notice={audioUi.notice} onNavigate={navigate} onDismiss={dismissAudioNotice} />
                  <button
                    class="btn"
                    aria-expanded={audioUi.logOpen}
                    onclick={() => {
                      audioUi.logOpen = !audioUi.logOpen;
                    }}
                  >
                    Bitácora de avisos ({audioUi.log.length})
                  </button>
                  {#if audioUi.logOpen}
                    <AudioLogView log={audioUi.log} onNavigate={navigate} />
                  {/if}
                </div>
              {/if}
            </section>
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
        </div>
        {#if session.forbiddenNotice}
          <p role="alert" class="forbidden"
            >Permisos insuficientes <button
              type="button"
              class="btn"
              onclick={() => {
                session.forbiddenNotice = false;
              }}>Cerrar</button
            ></p
          >
        {/if}
        <div class="page">
          {#if isAdminPath()}
            <Admin onNavigate={navigate} refreshToken={adminTick} />
          {:else if isAnalyticsPath()}
            <Analytics />
          {:else if mobile && detailId() === null}
            <GuardMobile href={guardUrl} actor={session.user} onNavigate={navigate} {reloadToken} {streamStatus}>
              {#snippet history(input)}
                <Console filter="" {...input} selectedId={null} history presentation="history-only" />
              {/snippet}
            </GuardMobile>
          {:else}
            {#key mobile ? 'detail-only' : queueSection() + queueVisit}
              <Console
                filter={filterFromUrl()}
                search={searchFromUrl()}
                {reloadToken}
                selectedId={detailId()}
                onNavigate={navigate}
                history={queueSection() === 'history'}
                presentation={mobile ? 'detail-only' : 'full'}
                onDetailBack={mobile ? backFromGuardDetail : undefined}
              />
            {/key}
          {/if}
        </div>
      </main>

      {#if !mobile || detailId() !== null || isAnalyticsPath() || isAdminPath()}
        <footer class="app-footer">
          <p class="mono">
            {#if streamStatus === 'reconectando'}Reconectando ·
            {:else}En vivo (SSE){#if lastEventMx() !== null}
                · último evento {lastEventMx()}{/if} ·
            {/if}
            hora de México · Voz: {VOICE_LABEL[audioUi.mode]}
          </p>
          <p class="mono atajos"
            >Atajos <kbd>J</kbd>/<kbd>K</kbd> navegar <kbd>A</kbd> atender <kbd>C</kbd> resolver <kbd>/</kbd> buscar</p
          >
        </footer>
      {/if}
    </div>
  </div>
{/if}
