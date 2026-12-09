<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    ApiError,
    getAdminUsers,
    getCatalog,
    getMe,
    getReconciliationStatus,
    postReconciliationRun,
    updateCatalogEntry,
    type ReconciliationStatusView,
  } from '@/lib/api.ts';
  import AuditLogView from '@/components/AuditLogView.svelte';
  import { session } from '@/lib/auth.svelte.ts';
  import { SEVERITY_LABELS, type AlertCatalogEntry, type AlertSeverity } from '@/lib/types.ts';
  import { formatMxDateTime, MX_LABEL } from '@/lib/format-mx.ts';

  interface Props {
    onNavigate: (path: string) => void;
    refreshToken: number;
  }
  let { onNavigate, refreshToken }: Props = $props();

  type View =
    | { kind: 'loading' }
    | { kind: 'forbidden' }
    | { kind: 'ready'; users: number; entries: AlertCatalogEntry[] };

  type Section = 'usuarios' | 'catalogo' | 'auditoria' | 'conciliacion';
  const initialSection = (): Section => {
    try {
      if (window.location.pathname.endsWith('/auditoria')) return 'auditoria';
      if (window.location.hash === '#sec-auditoria') return 'auditoria';
    } catch {
      // Sin ventana (pruebas): sección por defecto.
    }
    return 'usuarios';
  };
  let section: Section = $state(initialSection());

  let view: View = $state({ kind: 'loading' } as View);
  const auditActorId = $derived(session.user?.id ?? null);
  const auditCanRead = $derived((view as View).kind === 'ready');
  let seenToken = $state(-1);
  let editing: string | null = $state(null);
  let draftSeverity: AlertSeverity = $state('relevante');
  let draftSteps = $state('');
  let draftTarget = $state('10');
  let draftLabel = $state('');
  let confirm: string | null = $state(null);
  let formError: string | null = $state(null);

  // Conciliación (R8 de #7): estado, última ronda y disparo manual.
  type ReconView = { kind: 'loading' } | { kind: 'ready'; status: ReconciliationStatusView } | { kind: 'error' };
  let recon: ReconView = $state({ kind: 'loading' });
  let reconBusy = $state(false);
  let reconNotice: string | null = $state(null);
  let pollTimer: ReturnType<typeof setTimeout> | null = null;

  onDestroy(() => {
    if (pollTimer !== null) clearTimeout(pollTimer);
  });

  const RECON_REASONS: Record<string, string> = {
    scheduled: 'Programada',
    manual: 'Manual',
    startup: 'Arranque',
    silence: 'Silencio',
  };

  const RECON_STATUS: Record<string, string> = {
    ok: 'Correcta',
    partial: 'Parcial',
    failed: 'Fallida',
  };

  async function loadRecon(): Promise<void> {
    try {
      recon = { kind: 'ready', status: await getReconciliationStatus() };
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return;
      recon = { kind: 'error' };
    }
  }

  function pollRecon(attempts: number): void {
    if (pollTimer !== null) clearTimeout(pollTimer);
    if (attempts <= 0) {
      reconBusy = false;
      return;
    }
    pollTimer = setTimeout(() => {
      void (async () => {
        try {
          const status = await getReconciliationStatus();
          recon = { kind: 'ready', status };
          if (status.running) pollRecon(attempts - 1);
          else reconBusy = false;
        } catch {
          reconBusy = false;
        }
      })();
    }, 1000);
  }

  async function runNow(): Promise<void> {
    if (reconBusy) return;
    reconBusy = true;
    reconNotice = null;
    try {
      await postReconciliationRun();
      reconNotice = 'Ronda iniciada';
      await loadRecon();
      pollRecon(30);
    } catch (error) {
      reconBusy = false;
      if (error instanceof ApiError && error.status === 409) {
        reconNotice = 'Ya hay una ronda en curso';
        await loadRecon();
        return;
      }
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return;
      reconNotice = 'No se pudo iniciar la ronda';
    }
  }

  async function load(): Promise<void> {
    view = { kind: 'loading' };
    formError = null;
    editing = null;
    const me = await getMe();
    if (me?.role !== 'admin') {
      view = { kind: 'forbidden' };
      return;
    }
    try {
      const [users, entries] = await Promise.all([getAdminUsers(), getCatalog()]);
      view = { kind: 'ready', users: users.length, entries };
      recon = { kind: 'loading' };
      await loadRecon();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        view = { kind: 'forbidden' };
        return;
      }
      view = { kind: 'loading' };
    }
  }

  $effect(() => {
    if (refreshToken !== seenToken) {
      seenToken = refreshToken;
      void load();
    }
  });

  function startEdit(entry: AlertCatalogEntry): void {
    editing = entry.alertType;
    draftSeverity = entry.severity;
    draftSteps = entry.protocolSteps.join('\n');
    draftTarget = String(entry.responseTargetMinutes);
    draftLabel = entry.label;
    confirm = null;
    formError = null;
  }

  async function save(entry: AlertCatalogEntry): Promise<void> {
    formError = null;
    confirm = null;
    const steps = draftSteps
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const target = Number(draftTarget);
    try {
      await updateCatalogEntry(entry.alertType, {
        label: draftLabel.trim() === '' ? entry.label : draftLabel.trim(),
        severity: draftSeverity,
        protocolSteps: steps,
        responseTargetMinutes: target,
      });
      confirm = 'Catálogo actualizado';
      await load();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid_request') {
        formError = 'Revisa los datos: severidad válida, pasos no vacíos y meta mayor que 0';
        return;
      }
      throw error;
    }
  }
</script>

<section aria-label="Administración" class="admin-page">
  <header class="admin-header">
    <h1>Administración</h1>
    <button class="ghost back-btn" onclick={() => onNavigate('/')}>Volver al listado</button>
  </header>

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'forbidden'}
    <p role="alert">Permisos insuficientes</p>
  {:else}
    <div class="admin-cols">
      <nav aria-label="Secciones de administración">
        <a
          href="#sec-usuarios"
          aria-current={section === 'usuarios' ? 'page' : undefined}
          class:admin-active={section === 'usuarios'}
          onclick={(e) => {
            e.preventDefault();
            section = 'usuarios';
          }}>Usuarios y roles <span>Altas, bajas y permisos</span></a
        >
        <a
          href="#sec-catalogo"
          aria-current={section === 'catalogo' ? 'page' : undefined}
          class:admin-active={section === 'catalogo'}
          onclick={(e) => {
            e.preventDefault();
            section = 'catalogo';
          }}>Catálogo de severidad <span>Severidad y protocolo por tipo</span></a
        >
        <a
          href="#sec-auditoria"
          aria-current={section === 'auditoria' ? 'page' : undefined}
          class:admin-active={section === 'auditoria'}
          onclick={(e) => {
            e.preventDefault();
            section = 'auditoria';
          }}>Auditoría <span>Quién hizo qué y cuándo</span></a
        >
        <a
          href="#sec-conciliacion"
          aria-current={section === 'conciliacion' ? 'page' : undefined}
          class:admin-active={section === 'conciliacion'}
          onclick={(e) => {
            e.preventDefault();
            section = 'conciliacion';
          }}>Conciliación con Tive <span>Recuperar alertas faltantes</span></a
        >
      </nav>
      <div class="admin-main">
        {#if section === 'usuarios'}
          <section id="sec-usuarios" aria-label="Usuarios y roles">
            <h2>Usuarios y roles</h2>
            <p class="mono">Usuarios: {view.users}</p>
            <div class="role-cards">
              <div class="panel role-card">
                <h3>Monitorista</h3>
                <p>Atiende y resuelve incidencias, añade observaciones y exporta a Excel.</p>
              </div>
              <div class="panel role-card">
                <h3>Admin</h3>
                <p>Gestiona usuarios y el catálogo de severidad, y concilia con Tive.</p>
              </div>
            </div>
            <p class="admin-note">Cada cambio de rol, alta o baja queda en la auditoría.</p>
          </section>
        {:else if section === 'catalogo'}
          <section id="sec-catalogo" aria-label="Catálogo de severidad">
            <h2>Catálogo de severidad</h2>
            <p role="note" class="admin-note-warn"
              >Tive no envía severidad. Estos valores iniciales son una propuesta y el admin los ajusta. Si la prueba en
              vivo (#4) muestra que Tive la envía, se usa la de Tive.</p
            >
            {#if confirm !== null}<p role="status">{confirm}</p>{/if}
            {#if formError !== null}<p role="alert">{formError}</p>{/if}
            <div class="panel adaptive-data catalog-table">
              <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
              <table class="adaptive-table" role="table">
                <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                <thead role="rowgroup">
                  <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                  <tr role="row"
                    ><th role="columnheader">Tipo de alerta (Tive)</th><th role="columnheader">Severidad</th><th
                      role="columnheader">Protocolo sugerido</th
                    ><th role="columnheader">Meta de atención</th><th role="columnheader"
                      ><span class="sr">Acciones</span></th
                    ></tr
                  ></thead
                >
                <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                <tbody role="rowgroup">
                  {#each view.entries as entry (entry.alertType)}
                    <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                    <tr role="row">
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Tipo de alerta (Tive)</span><div class="cell-value"
                          ><span>{entry.label}</span><br /><span class="mono admin-code">{entry.alertType}</span></div
                        ></td
                      >
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Severidad</span><div class="cell-value"
                          ><span class={`sev sev-${entry.severity.toUpperCase()}`}
                            >{SEVERITY_LABELS[entry.severity]}</span
                          ></div
                        ></td
                      >
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Protocolo sugerido</span><div class="cell-value"
                          >{entry.protocolSteps.length} pasos{#if entry.protocolSteps.length > 0}
                            · {entry.protocolSteps[0]}{/if}{#if entry.isDefaultPending}
                            · <span>Pendiente de revisión</span>{/if}</div
                        ></td
                      >
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Meta de atención</span><div class="cell-value"
                          >{entry.responseTargetMinutes} min</div
                        ></td
                      >
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Acciones</span><div class="cell-value"
                          >{#if editing === entry.alertType}
                            <label
                              >Severidad
                              <select bind:value={draftSeverity}>
                                <option value="critica">Crítica</option>
                                <option value="relevante">Relevante</option>
                                <option value="ordinaria">Ordinaria</option>
                              </select>
                            </label>
                            <label>Etiqueta <input bind:value={draftLabel} /></label>
                            <label
                              >Pasos del protocolo (uno por línea)
                              <textarea rows="4" bind:value={draftSteps}></textarea>
                            </label>
                            <label
                              >Meta de atención (minutos)
                              <input type="number" min="1" bind:value={draftTarget} />
                            </label>
                            <button class="primary-action" onclick={() => void save(entry)}>Guardar</button>
                            <button
                              onclick={() => {
                                editing = null;
                              }}>Cancelar</button
                            >
                          {:else}
                            <button onclick={() => startEdit(entry)}>Editar</button>
                          {/if}</div
                        ></td
                      >
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </section>
        {:else if section === 'auditoria'}
          <div id="sec-auditoria">
            <AuditLogView actorId={auditActorId} canRead={auditCanRead} />
          </div>
        {:else}
          <section id="sec-conciliacion" aria-label="Conciliación">
            <h2>Conciliación · {MX_LABEL}</h2>
            {#if recon.kind === 'loading'}
              <p>Cargando conciliación…</p>
            {:else if recon.kind === 'error'}
              <p>No se pudo cargar la conciliación · <button onclick={() => void loadRecon()}>Reintentar</button></p>
            {:else}
              <div class="panel recon-card">
                <p
                  >Compara las alertas de la API de Tive con las que llegaron por webhook y recupera las que falten.
                  Queda en la auditoría.</p
                >
                {#if recon.status.lastRun === null && !recon.status.running}
                  <p>Sin rondas registradas</p>
                {/if}
                <button class="primary-action" aria-disabled={reconBusy} onclick={() => void runNow()}
                  >Conciliar ahora</button
                >
              </div>
              <div class="panel recon-card">
                <h3>Última ejecución</h3>
                <p>{recon.status.running ? 'Ronda en curso' : 'Sin ronda en curso'}</p>
                {#if recon.status.lastRun !== null}
                  {@const last = recon.status.lastRun}
                  <dl class="recon-dl">
                    <div
                      ><dt>Última ronda</dt><dd class="mono" title={last.startedAt}
                        >{formatMxDateTime(last.startedAt)} → {formatMxDateTime(last.finishedAt)}</dd
                      ></div
                    >
                    <div><dt>Motivo</dt><dd>{RECON_REASONS[last.reason] ?? last.reason}</dd></div>
                    <div><dt>Estado</dt><dd>{RECON_STATUS[last.status] ?? last.status}</dd></div>
                    <div
                      ><dt>Envíos</dt><dd>{last.shipmentsProcessed} procesados · {last.shipmentsFailed} fallidos</dd
                      ></div
                    >
                    <div
                      ><dt>Recuperados</dt><dd
                        >{last.readingsRecovered} lecturas · {last.alertsRecovered} alertas · {last.incidentsAffected} incidencias</dd
                      ></div
                    >
                    {#if last.parkedShipments.length > 0}
                      <div><dt>Apartados</dt><dd class="mono">{last.parkedShipments.join(', ')}</dd></div>
                    {/if}
                    {#if last.errors.length > 0}
                      <div
                        ><dt>Errores</dt><dd>
                          <ul>
                            {#each last.errors as item}
                              <li class="mono">{item.shipmentId === '' ? '(ronda)' : item.shipmentId} · {item.code}</li>
                            {/each}
                          </ul>
                        </dd></div
                      >
                    {/if}
                  </dl>
                {/if}
              </div>
            {/if}
            {#if reconNotice !== null}<p role="status">{reconNotice}</p>{/if}
          </section>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .admin-page {
    width: var(--shell-width);
    margin: var(--space-4) auto var(--space-8);
  }
  .admin-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
  }
  h1 {
    margin: 0;
    font:
      600 var(--type-title) 'IBM Plex Sans',
      sans-serif;
  }
  h2 {
    margin: 0 0 var(--space-3);
    font:
      600 var(--type-section) 'IBM Plex Sans',
      sans-serif;
  }
  .admin-cols {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    padding: var(--space-1);
    background: var(--panel);
  }
  nav a {
    min-height: var(--touch-target);
    display: block;
    color: var(--text);
    text-decoration: none;
    border-radius: var(--radius-control);
    padding: var(--space-2) var(--space-3);
  }
  nav a span {
    display: block;
    color: var(--muted);
    font-size: 0.8125rem;
  }
  nav a:hover {
    background: var(--hover);
  }
  nav a.admin-active {
    background: var(--selected);
    box-shadow: inset 3px 0 0 var(--accent);
    font-weight: 600;
  }
  .admin-main {
    min-width: 0;
  }
  .role-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: var(--space-3);
  }
  .role-card,
  .recon-card {
    padding: var(--space-4);
    margin-bottom: var(--space-3);
  }
  .role-card h3,
  .recon-card h3 {
    font-size: 1rem;
    margin: 0 0 var(--space-1);
  }
  .role-card p {
    margin: 0;
    color: var(--muted);
  }
  .admin-note,
  .admin-code {
    color: var(--muted);
  }
  .admin-note-warn {
    background: var(--rel-bg);
    color: var(--rel);
    padding: var(--space-3);
    border-radius: var(--radius-control);
  }
  .catalog-table label {
    display: grid;
    gap: var(--space-1);
    margin-bottom: var(--space-2);
  }
  .catalog-table :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
  }
  .recon-card {
    display: grid;
    gap: var(--space-2);
  }
  .recon-card p {
    margin: 0;
  }
  .recon-card button {
    justify-self: start;
  }
  .recon-dl {
    display: grid;
    gap: var(--space-2);
    margin: 0;
  }
  .recon-dl > div {
    border-top: 1px solid var(--line);
    padding-top: var(--space-2);
    display: grid;
    grid-template-columns: minmax(5.75rem, 1fr) minmax(0, 3fr);
    gap: var(--space-2);
  }
  .recon-dl dt {
    color: var(--muted);
  }
  .recon-dl dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  @media (min-width: 768px) {
    nav {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  @media (min-width: 1024px) {
    .admin-cols {
      grid-template-columns: clamp(12rem, 17vw, 16rem) minmax(0, 1fr);
      align-items: start;
    }
    nav {
      grid-template-columns: 1fr;
      position: sticky;
      top: var(--space-3);
    }
  }
  @media (min-width: 1024px) {
    h1 {
      font:
        600 var(--type-title-wide) 'IBM Plex Sans',
        sans-serif;
    }
  }
</style>
