<script lang="ts">
  import { ApiError, getAdminUsers, getCatalog, getMe, updateCatalogEntry } from '../lib/api.ts';
  import { SEVERITY_LABELS, type AlertCatalogEntry, type AlertSeverity } from '../lib/types.ts';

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
    <p class="mono">Usuarios: {view.users}</p>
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
  {/if}
</section>
