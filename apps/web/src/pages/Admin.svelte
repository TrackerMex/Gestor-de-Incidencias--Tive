<script lang="ts">
  import { onDestroy } from 'svelte';
  import { ApiError, getAdminUsers, getCatalog, getMe, getReconciliationStatus, postReconciliationRun, updateCatalogEntry, type ReconciliationStatusView } from '../lib/api.ts';
  import { SEVERITY_LABELS, type AlertCatalogEntry, type AlertSeverity } from '../lib/types.ts';
  import { formatMxDateTime, MX_LABEL } from '../lib/format-mx.ts';

  interface Props {
    onNavigate: (path: string) => void;
    refreshToken: number;
  }
  let { onNavigate, refreshToken }: Props = $props();

  type View =
    | { kind: 'loading' }
    | { kind: 'forbidden' }
    | { kind: 'ready'; users: number; entries: AlertCatalogEntry[] };

  let view: View = $state({ kind: 'loading' });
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

<section aria-label="Administración">
  <button onclick={() => onNavigate('/')}>Volver al listado</button>

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'forbidden'}
    <p role="alert">Permisos insuficientes</p>
  {:else}
    <div class="admin-cols">
      <nav aria-label="Secciones de administración">
        <a href="#sec-usuarios">Usuarios y roles <span>Altas, bajas y permisos</span></a>
        <a href="#sec-catalogo">Catálogo de severidad <span>Severidad y protocolo por tipo</span></a>
        <a href="#sec-conciliacion">Conciliación con Tive <span>Recuperar alertas faltantes</span></a>
      </nav>
      <div class="admin-main">
        <section id="sec-usuarios" aria-label="Usuarios y roles">
          <h2>Usuarios y roles</h2>
          <p class="mono">Usuarios: {view.users}</p>
          <p class="admin-note">Cada cambio de rol, alta o baja queda en la auditoría.</p>
        </section>
        <section id="sec-catalogo" aria-label="Catálogo de severidad">
          <h2>Catálogo de severidad</h2>
    {#if confirm !== null}<p role="status">{confirm}</p>{/if}
    {#if formError !== null}<p role="alert">{formError}</p>{/if}
    <ul>
      {#each view.entries as entry (entry.alertType)}
        <li class="panel">
          <span class="mono">{entry.alertType}</span>
          <span>{entry.label}</span>
          <span>{SEVERITY_LABELS[entry.severity]}</span>
          <span class="mono">{entry.responseTargetMinutes} min</span>
          {#if entry.isDefaultPending}<span>Pendiente de revisión</span>{/if}
          {#if editing === entry.alertType}
            <label>Severidad
              <select bind:value={draftSeverity}>
                <option value="critica">Crítica</option>
                <option value="relevante">Relevante</option>
                <option value="ordinaria">Ordinaria</option>
              </select>
            </label>
            <label>Etiqueta <input bind:value={draftLabel} /></label>
            <label>Pasos del protocolo (uno por línea)
              <textarea rows="4" bind:value={draftSteps}></textarea>
            </label>
            <label>Meta de atención (minutos)
              <input type="number" min="1" bind:value={draftTarget} />
            </label>
            <button onclick={() => void save(entry)}>Guardar</button>
            <button onclick={() => { editing = null; }}>Cancelar</button>
          {:else}
            <button onclick={() => startEdit(entry)}>Editar</button>
          {/if}
        </li>
      {/each}
    </ul>
        </section>
        <section id="sec-conciliacion" aria-label="Conciliación">
      <h2>Conciliación · {MX_LABEL}</h2>
      {#if recon.kind === 'loading'}
        <p>Cargando conciliación…</p>
      {:else if recon.kind === 'error'}
        <p>No se pudo cargar la conciliación · <button onclick={() => void loadRecon()}>Reintentar</button></p>
      {:else if recon.status.lastRun === null && !recon.status.running}
        <p>Sin rondas registradas</p>
        <button disabled={reconBusy} onclick={() => void runNow()}>Conciliar ahora</button>
      {:else}
        <p>{recon.status.running ? 'Ronda en curso' : 'Sin ronda en curso'}</p>
        {#if recon.status.lastRun !== null}
          {@const last = recon.status.lastRun}
          <dl>
            <div><dt>Última ronda</dt><dd class="mono" title={last.startedAt}>{formatMxDateTime(last.startedAt)} → {formatMxDateTime(last.finishedAt)}</dd></div>
            <div><dt>Motivo</dt><dd>{RECON_REASONS[last.reason] ?? last.reason}</dd></div>
            <div><dt>Estado</dt><dd>{RECON_STATUS[last.status] ?? last.status}</dd></div>
            <div><dt>Envíos</dt><dd>{last.shipmentsProcessed} procesados · {last.shipmentsFailed} fallidos</dd></div>
            <div><dt>Recuperados</dt><dd>{last.readingsRecovered} lecturas · {last.alertsRecovered} alertas · {last.incidentsAffected} incidencias</dd></div>
            {#if last.parkedShipments.length > 0}
              <div><dt>Apartados</dt><dd class="mono">{last.parkedShipments.join(', ')}</dd></div>
            {/if}
            {#if last.errors.length > 0}
              <div><dt>Errores</dt><dd>
                <ul>
                  {#each last.errors as item}
                    <li class="mono">{item.shipmentId === '' ? '(ronda)' : item.shipmentId} · {item.code}</li>
                  {/each}
                </ul>
              </dd></div>
            {/if}
          </dl>
        {/if}
        <button disabled={reconBusy} onclick={() => void runNow()}>Conciliar ahora</button>
      {/if}
      {#if reconNotice !== null}<p role="status">{reconNotice}</p>{/if}
    </section>
      </div>
    </div>
  {/if}
</section>

<style>
  .admin-cols {
    display: flex;
    gap: 20px;
    align-items: flex-start;
  }
  .admin-cols nav[aria-label='Secciones de administración'] {
    flex: 0 0 220px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    position: sticky;
    top: 12px;
  }
  .admin-cols nav a {
    display: block;
    padding: 10px 12px;
    border-radius: 6px;
    text-decoration: none;
    color: var(--text);
  }
  .admin-cols nav a small,
  .admin-cols nav a span {
    display: block;
    font-size: 12px;
    color: var(--muted);
  }
  .admin-cols nav a:hover {
    background: var(--hover);
  }
  .admin-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  @media (max-width: 1023.98px) {
    .admin-cols {
      flex-direction: column;
    }
    .admin-cols nav[aria-label='Secciones de administración'] {
      flex: 0 0 auto;
      flex-direction: row;
      flex-wrap: wrap;
      position: static;
    }
  }
</style>
