<script lang="ts">
  import { alertLabel } from '@/lib/alert-label.ts';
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
  import SupervisionView from '@/components/SupervisionView.svelte';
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

  type Section = 'usuarios' | 'catalogo' | 'auditoria' | 'conciliacion' | 'supervision';
  const initialSection = (): Section => {
    try {
      if (window.location.pathname.endsWith('/supervision') || window.location.hash === '#sec-supervision')
        return 'supervision';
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
    draftLabel = alertLabel(entry.alertType, entry.label);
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
        label:
          draftLabel.trim() === '' || draftLabel.trim() === alertLabel(entry.alertType, entry.label)
            ? entry.label
            : draftLabel.trim(),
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
    <button class="btn back-btn" onclick={() => onNavigate('/')}>Volver al listado</button>
  </header>

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'forbidden'}
    <p role="alert">Permisos insuficientes</p>
  {:else}
    <!-- R27: secciones en un grupo segmentado horizontal que se ajusta en varias líneas, y debajo el contenido
         de la sección en una tarjeta. Los enlaces conservan `href`, `aria-current` y su descripción. -->
    <div class="admin-body">
      <nav aria-label="Secciones de administración" class="segmented admin-sections">
        <a
          href="#sec-usuarios"
          aria-current={section === 'usuarios' ? 'page' : undefined}
          onclick={(e) => {
            e.preventDefault();
            section = 'usuarios';
          }}>Usuarios y roles <span>Altas, bajas y permisos</span></a
        >
        <a
          href="#sec-catalogo"
          aria-current={section === 'catalogo' ? 'page' : undefined}
          onclick={(e) => {
            e.preventDefault();
            section = 'catalogo';
          }}>Catálogo de severidad <span>Severidad y protocolo por tipo</span></a
        >
        <a
          href="#sec-auditoria"
          aria-current={section === 'auditoria' ? 'page' : undefined}
          onclick={(e) => {
            e.preventDefault();
            section = 'auditoria';
          }}>Auditoría <span>Quién hizo qué y cuándo</span></a
        >
        <a
          href="#sec-conciliacion"
          aria-current={section === 'conciliacion' ? 'page' : undefined}
          onclick={(e) => {
            e.preventDefault();
            section = 'conciliacion';
          }}>Conciliación con Tive <span>Recuperar alertas faltantes</span></a
        >
        {#if session.user?.role === 'admin'}
          <a
            href="#sec-supervision"
            aria-current={section === 'supervision' ? 'page' : undefined}
            onclick={(e) => {
              e.preventDefault();
              section = 'supervision';
            }}>Supervisión de alertas Tive <span>Cobertura y duplicados</span></a
          >
        {/if}
      </nav>
      <div class="admin-main">
        {#if section === 'usuarios'}
          <section id="sec-usuarios" aria-label="Usuarios y roles" class="card admin-card">
            <h2>Usuarios y roles</h2>
            <p class="mono">Usuarios: {view.users}</p>
            <div class="role-cards">
              <div class="role-card">
                <h3>Monitorista</h3>
                <p>Atiende y resuelve incidencias, añade observaciones y exporta a Excel.</p>
              </div>
              <div class="role-card">
                <h3>Admin</h3>
                <p>Gestiona usuarios y el catálogo de severidad, y concilia con Tive.</p>
              </div>
            </div>
            <p class="admin-note">Cada cambio de rol, alta o baja queda en la auditoría.</p>
          </section>
        {:else if section === 'catalogo'}
          <section id="sec-catalogo" aria-label="Catálogo de severidad" class="card admin-card admin-table-card">
            <h2>Catálogo de severidad</h2>
            <p role="note" class="admin-note-warn"
              >Tive no envía severidad. Estos valores iniciales son una propuesta y el admin los ajusta. Si la prueba en
              vivo (#4) muestra que Tive la envía, se usa la de Tive.</p
            >
            {#if confirm !== null}<p role="status">{confirm}</p>{/if}
            {#if formError !== null}<p role="alert">{formError}</p>{/if}
            <div class="adaptive-data catalog-table">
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
                          ><span>{alertLabel(entry.alertType, entry.label)}</span></div
                        ></td
                      >
                      <td role="cell"
                        ><span class="cell-label" aria-hidden="true">Severidad</span><div class="cell-value"
                          ><span class="sev" data-severity={entry.severity}>{SEVERITY_LABELS[entry.severity]}</span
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
                            <button class="btn btn-primary primary-action" onclick={() => void save(entry)}
                              >Guardar</button
                            >
                            <button
                              class="btn"
                              onclick={() => {
                                editing = null;
                              }}>Cancelar</button
                            >
                          {:else}
                            <button class="btn" onclick={() => startEdit(entry)}>Editar</button>
                          {/if}</div
                        ></td
                      >
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </section>
        {:else if section === 'supervision'}
          {#if session.user?.role === 'admin'}
            <section id="sec-supervision" aria-label="Supervisión de alertas Tive" class="card admin-card">
              {#key session.user}
                <SupervisionView />
              {/key}
            </section>
          {:else}
            <p role="alert">Permisos insuficientes</p>
          {/if}
        {:else if section === 'auditoria'}
          <div id="sec-auditoria" class="card admin-card">
            <AuditLogView actorId={auditActorId} canRead={auditCanRead} />
          </div>
        {:else}
          <section id="sec-conciliacion" aria-label="Conciliación" class="card admin-card">
            <h2>Conciliación · {MX_LABEL}</h2>
            {#if recon.kind === 'loading'}
              <p>Cargando conciliación…</p>
            {:else if recon.kind === 'error'}
              <p
                >No se pudo cargar la conciliación · <button class="btn" onclick={() => void loadRecon()}
                  >Reintentar</button
                ></p
              >
            {:else}
              <div class="recon-block">
                <p
                  >Compara las alertas de la API de Tive con las que llegaron por webhook y recupera las que falten.
                  Queda en la auditoría.</p
                >
                {#if recon.status.lastRun === null && !recon.status.running}
                  <p>Sin rondas registradas</p>
                {/if}
                <button class="btn btn-primary primary-action" aria-disabled={reconBusy} onclick={() => void runNow()}
                  >Conciliar ahora</button
                >
              </div>
              <div class="recon-block recon-last">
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
    min-width: 0;
  }
  .admin-header {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 16px;
  }
  /* «Volver al listado» solo existe por debajo de 1280 px: sin él, la cabecera no ocupa sitio. */
  @media (min-width: 1280px) {
    .admin-header {
      display: none;
    }
  }
  /* Rejilla de tarjetas: 16 px entre bloques y 24 px desde 768 px (design.md, «Geometría»). */
  .admin-body {
    container: admin / inline-size;
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  @media (min-width: 768px) {
    .admin-body {
      gap: 24px;
    }
  }
  /* Grupo segmentado de R16 con dos líneas por enlace: la sección y su descripción. */
  .admin-sections > a {
    flex: 1 1 11rem;
    min-width: 0;
    overflow-wrap: anywhere;
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
    padding: var(--space-1) var(--space-3);
  }
  .admin-sections a span {
    font-size: 0.8125rem;
    line-height: 1.125rem;
    font-weight: 400;
    color: var(--muted);
  }
  .admin-main {
    min-width: 0;
  }
  /* Contenido de cada sección en una tarjeta (R27). `--bleed` es su relleno horizontal: las tablas lo
     anulan para ir a sangre, con el estilo de la cola (R20). */
  .admin-card {
    --bleed: 24px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    min-width: 0;
    padding: 20px var(--bleed);
    overflow: clip;
  }
  @container admin (max-width: 35.99rem) {
    .admin-card {
      --bleed: 16px;
      padding-block: 16px;
    }
  }
  .admin-table-card {
    padding-bottom: 0;
  }
  h2 {
    margin: 0;
    font: 600 var(--type-section) var(--font-ui);
  }
  .admin-card p {
    margin: 0;
  }
  .role-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
    gap: 12px;
  }
  .role-card {
    padding: 16px;
    background: var(--panel2);
    border-radius: var(--radius-control);
  }
  .role-card h3,
  .recon-block h3 {
    font-size: 1rem;
    line-height: 1.5rem;
    margin: 0 0 4px;
  }
  .role-card p {
    margin: 0;
    color: var(--muted);
  }
  .admin-note {
    color: var(--muted);
  }
  .admin-note-warn {
    background: var(--rel-bg);
    color: var(--rel);
    padding: 12px;
    border-radius: var(--radius-control);
  }
  .catalog-table {
    margin-inline: calc(-1 * var(--bleed));
  }
  /* En modo tabla, «Editar» no se parte a mitad de palabra (R33). */
  @container (width > 37rem) {
    .catalog-table td button {
      overflow-wrap: normal;
      white-space: nowrap;
    }
    .catalog-table :is(th, td):first-child {
      padding-inline-start: var(--bleed);
    }
    .catalog-table :is(th, td):last-child {
      padding-inline-end: var(--bleed);
    }
  }
  @container (max-width: 37rem) {
    .catalog-table tr {
      padding-inline: 8px;
    }
  }
  .catalog-table label {
    display: grid;
    gap: 4px;
    margin-bottom: 8px;
  }
  .catalog-table :is(input, textarea, select) {
    width: 100%;
    min-width: 0;
  }
  .catalog-table .btn + .btn {
    margin-inline-start: 8px;
  }
  .recon-block {
    display: grid;
    gap: 8px;
  }
  .recon-block button {
    justify-self: start;
  }
  .recon-last {
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .recon-dl {
    display: grid;
    gap: 8px;
    margin: 0;
  }
  .recon-dl > div {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    display: grid;
    grid-template-columns: minmax(5.75rem, 1fr) minmax(0, 3fr);
    gap: 8px;
  }
  .recon-dl dt {
    color: var(--muted);
  }
  .recon-dl dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
