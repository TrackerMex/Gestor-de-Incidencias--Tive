<script lang="ts">
  import { onMount } from 'svelte';
  import { getSelection, startAudit, getRun, updateRun, SupervisionError } from '@/lib/supervision-api.ts';
  import { LatestRequest } from '@/lib/latest-request.ts';
  import type { Account, Run, Result } from '@/lib/supervision-types.ts';
  import { mexicoTime } from '@/lib/supervision-view.ts';
  import SupervisionReport from './SupervisionReport.svelte';

  const phases = {
    waiting: 'En espera',
    inventory: 'Inventario',
    coverage: 'Cobertura',
    alerts: 'Alertas',
    finished: 'Finalizada',
  };
  const statusNames = {
    complete: 'Completa',
    partial: 'Parcial',
    running: 'En curso',
    error: 'Error',
    denied: 'Sin acceso',
  };
  const failures: Record<number, string> = {
    400: 'La selección ya no está disponible. Vuelve a cargar las cuentas.',
    401: 'Inicia sesión para consultar las cuentas.',
    403: 'Permisos insuficientes para consultar las cuentas.',
    404: 'La auditoría caducó. Inicia una nueva consulta.',
    409: 'Hay otra auditoría en curso. Actualiza el estado para recuperarla.',
    429: 'Se alcanzó el límite de consultas.',
    502: 'No fue posible acceder a Tive. Revisa la conexión y los permisos.',
    503: 'La supervisión de Tive no está disponible. Revisa la configuración.',
  };
  const requests = new LatestRequest();
  let accounts = $state<Account[]>([]);
  let keys = $state<string[]>([]);
  let run = $state.raw<Run | null>(null);
  let current = $state('');
  let busy = $state(true);
  let error = $state('');
  let now = $state(Date.now());
  let retryAt = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let result = $derived(run?.results.find((r) => r.key === current));
  let remaining = $derived(Math.max(0, Math.ceil((retryAt - now) / 1000)));
  let wait = $derived(Math.max(0, Math.ceil(((result?.retryAt ?? 0) - now) / 1000)));
  let locked = $derived(busy || !!run?.running || remaining > 0);
  let all = $derived(accounts.length > 0 && accounts.length === keys.length);
  let names = $derived(new Map(accounts.map((a) => [a.key, a.name])));

  type Task = 'load' | 'status' | 'start' | 'continue' | 'retry';
  // Solo consulta el estado local. También invalida un resultado final si expiran los permisos.
  function schedule() {
    clearTimeout(timer);
    if (run && !document.hidden) timer = setTimeout(() => void request('status'), run.running ? 1000 : 60000);
  }

  async function request(task: Task) {
    clearTimeout(timer);
    const signal = requests.begin();
    busy = task !== 'status';
    error = '';
    const previous = run;
    if (task === 'start' || task === 'load') {
      current = '';
      run = null;
    }
    try {
      if (task === 'load') {
        const list = await getSelection(signal);
        if (!requests.current(signal)) return;
        accounts = list.accounts;
        keys = [];
        run = list.current;
      } else if (task === 'start') {
        const next = await startAudit([...keys], signal);
        if (!requests.current(signal)) return;
        run = next;
      } else if (previous) {
        const next =
          task === 'status' ? await getRun(previous.id, signal) : await updateRun(previous.id, current, task, signal);
        if (!requests.current(signal) || next.id !== previous.id) return;
        run = next;
      }
      if (!run?.results.some((r) => r.key === current)) current = run?.results[0]?.key ?? '';
      schedule();
    } catch (reason) {
      if (!requests.current(signal)) return;
      const code = reason instanceof SupervisionError ? reason.status : 0;
      error = failures[code] ?? 'No se pudo completar la consulta.';
      if (code === 429 && reason instanceof SupervisionError) retryAt = Date.now() + reason.seconds * 1000;
      if (code === 401 || code === 403 || code === 400) {
        accounts = [];
        keys = [];
      }
      run = null;
      current = '';
    } finally {
      if (requests.current(signal)) busy = false;
    }
  }

  onMount(() => {
    void request('load');
    const tick = setInterval(() => {
      now = Date.now();
    }, 1000);
    function visibility() {
      if (document.hidden) clearTimeout(timer);
      else if (!busy && run) void request('status');
    }
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      clearTimeout(timer);
      clearInterval(tick);
      requests.cancel();
    };
  });

  function progress(item: Result) {
    return phases[item.phase] + ' · ' + item.done + (item.total === null ? '' : ' / ' + item.total);
  }
</script>

<div class="top">
  <h2>Supervisión de alertas Tive</h2>
  <span class="read">Solo lectura</span>
</div>
<p class="muted">Elige las cuentas que quieres revisar. La cuenta del tablero se mantiene sin cambios.</p>
{#if error}
  <div class="warning" role="alert"
    >{error}
    <button class="btn" disabled={remaining > 0 || busy} onclick={() => void request('load')}
      >{remaining ? 'Reintentar en ' + remaining + ' s' : 'Reintentar'}</button
    >
  </div>
{/if}
{#if accounts.length}
  <fieldset disabled={locked}>
    <legend class="sr">Cuentas de Tive</legend>
    <div class="selection">
      {#each accounts as account (account.key)}
        <label><input type="checkbox" bind:group={keys} value={account.key} />{account.name}</label>
      {/each}
    </div>
    <div class="actions">
      <label
        ><input
          type="checkbox"
          checked={all}
          indeterminate={!all && keys.length > 0}
          onchange={() => {
            keys = all ? [] : accounts.map((a) => a.key);
          }}
        />Seleccionar todas</label
      >
      <span class="muted">{keys.length} de {accounts.length}</span>
      <button
        class="btn btn-primary primary-action"
        disabled={locked || !keys.length}
        onclick={() => {
          if (!locked && keys.length) void request('start');
        }}>Auditar selección</button
      >
    </div>
  </fieldset>
{:else if !busy && !error}
  <p>Sin cuentas disponibles.</p>
{/if}
<div role="status" aria-live="polite" aria-atomic="true" class="summary">
  {#if busy}{accounts.length ? 'Preparando auditoría…' : 'Cargando cuentas…'}
  {:else if run}
    <strong>{run.running ? 'Auditoría en curso' : 'Consulta finalizada'}</strong>
    <span
      >{run.results.filter((r) => r.status !== 'running').length} de {run.results.length}
      {run.results.length === 1 ? 'cuenta revisada' : 'cuentas revisadas'}</span
    >
    <span>Hora de México</span>
    <span class="sr"
      >{run.results
        .map(
          (r) =>
            (names.get(r.key) ?? 'Cuenta') + ' · ' + (r.status === 'running' ? progress(r) : statusNames[r.status]),
        )
        .join('. ')}</span
    >
  {/if}
</div>
{#if run}
  <div class="results" role="group" aria-label="Resultados por cuenta">
    {#each run.results as item (item.key)}
      {@const name = names.get(item.key) ?? 'Cuenta'}
      <button
        class="btn item"
        aria-label={'Ver ' + name}
        aria-pressed={item.key === current}
        onclick={() => {
          current = item.key;
        }}
      >
        <strong>{name}</strong>
        <span class="badge" data-status={item.status}>{statusNames[item.status]}</span>
        {#if item.status === 'running'}
          <span class="muted">{progress(item)}</span>
          <progress aria-label={'Progreso de ' + name} max={item.total || 1} value={item.total ? item.done : undefined}
          ></progress>
        {/if}
      </button>
    {/each}
  </div>
  {#if result}
    <div class="detail">
      <div class="top">
        <h3>{names.get(current) ?? 'Cuenta'}</h3>
        {#if result.more}
          <button class="btn" disabled={locked || wait > 0} onclick={() => void request('continue')}>Continuar</button>
        {/if}
        {#if result.status === 'denied' || result.status === 'error' || result.status === 'partial'}
          <button class="btn" disabled={locked || wait > 0} onclick={() => void request('retry')}>Reintentar</button>
        {/if}
      </div>
      <div class="times">
        <span>Último intento <span class="mono">{mexicoTime(result.attempt)}</span></span>
        <span>Última lectura correcta <span class="mono">{mexicoTime(result.lastSuccess)}</span></span>
        <span>Duración <span class="mono">{(result.durationMs / 1000).toFixed(1)} s</span></span>
      </div>
      {#if result.more || result.errors.length || wait}
        <div class="warning" role="alert">
          {#if result.more}<p>Quedan detalles por revisar. Continúa con el siguiente lote de hasta 100 por recurso.</p
            >{/if}
          {#each result.errors as message}<p>{message}</p>{/each}
          {#if wait}<p>Reintento disponible en {wait} s.</p>{/if}
        </div>
      {/if}
      {#if result.report}
        {#key run.id + '|' + current}
          <SupervisionReport report={result.report} endMs={run.endMs} partial={result.status !== 'complete'} />
        {/key}
      {/if}
    </div>
  {/if}
{/if}

<style>
  .top,
  .actions,
  .summary,
  .times {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
  }
  .top h2 {
    font: 600 var(--type-section) var(--font-ui);
  }
  h3 {
    font: 600 var(--type-header) var(--font-ui);
    margin-right: auto;
    overflow-wrap: anywhere;
  }
  .read,
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font: 500 var(--type-label) var(--font-ui);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-label);
    background: var(--panel2);
    color: var(--muted);
  }
  .read {
    color: var(--focus);
    background: var(--selected);
  }
  .muted,
  .summary,
  .times {
    color: var(--muted);
    font: var(--type-label) var(--font-ui);
  }
  fieldset,
  .detail {
    min-width: 0;
    display: grid;
    gap: var(--space-3);
  }
  fieldset {
    border-bottom: 1px solid var(--line);
    padding-bottom: var(--space-3);
  }
  .selection,
  .results {
    display: grid;
    gap: var(--space-2);
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    cursor: pointer;
    min-height: var(--touch-target);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .selection label {
    background: var(--panel2);
    border-radius: var(--radius-control);
    padding-inline: var(--space-3);
    border: 1px solid transparent;
  }
  .selection label:has(:checked) {
    background: var(--selected);
    border-color: var(--focus);
  }
  label input[type='checkbox'] {
    accent-color: var(--accent);
    width: 1.125rem;
    height: 1.125rem;
    min-height: 0;
    padding: 0;
    flex: none;
  }
  .actions button {
    margin-inline-start: auto;
  }
  .summary:empty {
    display: none;
  }
  .summary strong {
    color: var(--text);
  }
  .summary > span:nth-child(3) {
    margin-inline-start: auto;
  }
  .item {
    flex-direction: column;
    align-items: flex-start;
    white-space: normal;
    text-align: start;
    overflow-wrap: anywhere;
    padding: var(--space-3);
    min-width: 0;
  }
  .item[aria-pressed='true'] {
    border-color: var(--focus);
    background: var(--selected);
  }
  .badge[data-status='complete'] {
    color: var(--ok);
    background: var(--ok-bg);
  }
  .badge[data-status='partial'] {
    color: var(--rel);
    background: var(--rel-bg);
  }
  .badge[data-status='error'] {
    color: var(--crit);
    background: var(--crit-bg);
  }
  progress {
    width: 100%;
    height: 6px;
    accent-color: var(--accent);
  }
  .times {
    row-gap: var(--space-1);
  }
  .times .mono {
    color: var(--text);
    white-space: nowrap;
  }
  .warning {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    border-radius: var(--radius-field);
    padding: var(--space-3);
    background: var(--rel-bg);
    color: var(--rel);
    overflow-wrap: anywhere;
  }
  @container admin (max-width:35.99rem) {
    .actions button {
      width: 100%;
    }
    .selection,
    .results {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .selection label,
    .item {
      padding-inline: var(--space-2);
    }
    .summary > span:nth-child(3) {
      margin-inline-start: 0;
    }
  }
</style>
