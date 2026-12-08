<script lang="ts">
  import { getIncidents, getKpis, downloadExport, type DashboardKpis, type IncidentPage } from '../lib/api.ts';
  import { audioUi, dismissAudioNotice, enableAudioBoard, setAudioMode } from '../lib/audio-board.svelte.ts';
  import type { AudioMode } from '../lib/audio-modes.ts';
  import { MX_LABEL, formatMxDate, mxDayEndUtc, mxDayStartUtc } from '../lib/format-mx.ts';
  import { severityLabel, statusLabel, type IncidentSummary } from '../lib/types.ts';
  import { session } from '../lib/auth.svelte.ts';
  import AudioLogView from '../components/AudioLogView.svelte';
  import AudioNotice from '../components/AudioNotice.svelte';

  const AUDIO_MODES: Array<[AudioMode, string]> = [
    ['all', 'Todas'],
    ['critical-relevant', 'Críticas y relevantes'],
    ['critical', 'Solo críticas'],
    ['muted', 'Silenciada'],
  ];

  interface Props {
    filter: string;
    search: string;
    reloadToken: number;
    onNavigate: (path: string) => void;
  }
  let { filter, search, reloadToken, onNavigate }: Props = $props();

  type State =
    | { kind: 'loading'; items: IncidentSummary[] }
    | { kind: 'ready'; page: IncidentPage }
    | { kind: 'error'; message: string; items: IncidentSummary[] };

  let view: State = $state({ kind: 'loading', items: [] });
  let requestId = 0;
  let seen = $state({ search: '∅', token: -1 });

  // Filtros combinables (R1/R3): estado clásico + vistas + búsqueda + rango MX.
  let viewChip = $state('all');
  let alertType = $state('');
  let severity = $state('');
  let deviceId = $state('');
  let shipmentId = $state('');
  let fromDay = $state('');
  let toDay = $state('');
  let q = $state('');
  let statusFromUrl = $state('');

  let kpis: DashboardKpis | null = $state(null);
  let kpisError: string | null = $state(null);
  let exportNotice: string | null = $state(null);
  let exportError: string | null = $state(null);
  let exporting = $state(false);

  const FILTERS: Array<[string, string]> = [
    ['', 'Todos'],
    ['open', 'Abiertas'],
    ['in_progress', 'En progreso'],
    ['resolved', 'Resueltas'],
  ];

  const VIEWS: Array<[string, string]> = [
    ['all', 'Historial completo'],
    ['critical', 'Críticas'],
    ['unattended', 'Sin atender'],
    ['mine', 'Mías'],
    ['simulations', 'Simulaciones'],
  ];

  function parseSearch(value: string): void {
    const params = new URLSearchParams(value.startsWith('?') ? value.slice(1) : value);
    statusFromUrl = params.get('status') ?? '';
    viewChip = params.get('view') ?? 'all';
    alertType = params.get('alertType') ?? '';
    severity = params.get('severity') ?? '';
    deviceId = params.get('deviceId') ?? '';
    shipmentId = params.get('shipmentId') ?? '';
    q = params.get('q') ?? '';
    fromDay = params.get('fromDay') ?? '';
    toDay = params.get('toDay') ?? '';
  }

  function listParams(cursor: string | null): URLSearchParams {
    const params = new URLSearchParams();
    const status = statusFromUrl;
    if (status !== '') params.set('status', status);
    if (viewChip !== 'all') params.set('view', viewChip);
    if (alertType.trim() !== '') params.set('alertType', alertType.trim());
    if (severity !== '') params.set('severity', severity);
    if (deviceId.trim() !== '') params.set('deviceId', deviceId.trim());
    if (shipmentId.trim() !== '') params.set('shipmentId', shipmentId.trim());
    if (q.trim() !== '') params.set('q', q.trim());
    if (fromDay !== '') params.set('from', mxDayStartUtc(fromDay));
    if (toDay !== '') params.set('to', mxDayEndUtc(toDay));
    params.set('limit', '25');
    if (cursor !== null) params.set('cursor', cursor);
    return params;
  }

  function kpiParams(): URLSearchParams {
    const params = listParams(null);
    params.delete('limit');
    params.delete('cursor');
    return params;
  }

  function exportParams(): URLSearchParams {
    return kpiParams();
  }

  function currentPath(): string {
    const params = new URLSearchParams();
    if (statusFromUrl !== '') params.set('status', statusFromUrl);
    if (viewChip !== 'all') params.set('view', viewChip);
    if (alertType.trim() !== '') params.set('alertType', alertType.trim());
    if (severity !== '') params.set('severity', severity);
    if (deviceId.trim() !== '') params.set('deviceId', deviceId.trim());
    if (shipmentId.trim() !== '') params.set('shipmentId', shipmentId.trim());
    if (q.trim() !== '') params.set('q', q.trim());
    if (fromDay !== '') params.set('fromDay', fromDay);
    if (toDay !== '') params.set('toDay', toDay);
    const query = params.toString();
    return query === '' ? '/' : `/?${query}`;
  }

  function previousItems(): IncidentSummary[] {
    if (view.kind === 'ready') return [...view.page.items];
    return [...view.items];
  }

  const items: IncidentSummary[] = $derived.by(() => {
    if (view.kind === 'ready') return view.page.items;
    return view.items;
  });

  async function load(cursor: string | null, append: boolean): Promise<void> {
    const id = ++requestId;
    const params = listParams(cursor);
    const previous = previousItems();
    if (!append) view = { kind: 'loading', items: previous };
    try {
      const page = await getIncidents(params);
      if (id !== requestId) return; // Respuesta tardía: no reemplaza el filtro actual.
      view = {
        kind: 'ready',
        page: append ? { items: [...previous, ...page.items], nextCursor: page.nextCursor } : page,
      };
    } catch {
      if (id !== requestId) return;
      view = { kind: 'error', message: 'No se pudo cargar · Reintentar', items: previous };
    }
    try {
      if (viewChip === 'mine' && session.user === null) {
        kpis = null;
        kpisError = 'Inicia sesión para ver Mis incidencias';
      } else {
        kpis = await getKpis(kpiParams());
        kpisError = null;
      }
    } catch {
      kpisError = 'No se pudieron cargar los KPIs';
    }
  }

  function syncUrl(): void {
    onNavigate(currentPath());
  }

  function setFilter(next: string): void {
    statusFromUrl = next;
    syncUrl();
  }

  function setView(next: string): void {
    viewChip = next;
    syncUrl();
  }

  function applyFilters(event: SubmitEvent): void {
    event.preventDefault();
    syncUrl();
  }

  function clearFilters(): void {
    statusFromUrl = '';
    viewChip = 'all';
    alertType = '';
    severity = '';
    deviceId = '';
    shipmentId = '';
    fromDay = '';
    toDay = '';
    q = '';
    syncUrl();
  }

  async function exportExcel(): Promise<void> {
    exportNotice = null;
    exportError = null;
    exporting = true;
    try {
      const { truncated } = await downloadExport(exportParams());
      exportNotice = truncated
        ? 'Exportación truncada a las 5000 más recientes'
        : 'Exportación descargada';
    } catch (error) {
      exportError = (error as { status?: number }).status === 401
        ? 'Inicia sesión para exportar'
        : 'No se pudo exportar · Reintentar';
    } finally {
      exporting = false;
    }
  }

  function retry(): void {
    void load(null, false);
  }

  function more(): void {
    if (view.kind === 'ready' && view.page.nextCursor !== null) {
      void load(view.page.nextCursor, true);
    }
  }

  // Recarga por filtro, token SSE o primera carga.
  $effect(() => {
    const currentSearch = search;
    const currentFilter = filter;
    const currentToken = reloadToken;
    // `filter` es el estado clásico (?status=) para compatibilidad con #11.
    const combined = currentSearch !== '' ? currentSearch : currentFilter !== '' ? `?status=${currentFilter}` : '';
    if (combined !== seen.search || currentToken !== seen.token) {
      seen = { search: combined, token: currentToken };
      parseSearch(combined);
      void load(null, false);
    }
  });
</script>

<section aria-label="Avisos audibles">
  <div role="group" aria-label="Modalidad de avisos">
    {#each AUDIO_MODES as [value, label]}
      <button class="chip" aria-pressed={audioUi.mode === value} onclick={() => setAudioMode(value)}>
        {label}
      </button>
    {/each}
  </div>
  {#if !audioUi.audioOn}
    <button onclick={() => void enableAudioBoard()}>Activar audio</button>
  {:else}
    <p>Audio activado</p>
  {/if}
  {#if audioUi.denied}<p role="alert">El navegador denegó el audio: vuelve a pulsar «Activar audio».</p>{/if}
  {#if audioUi.blocked}<p role="alert">Reproducción bloqueada: vuelve a pulsar «Activar audio».</p>{/if}
  {#if audioUi.feedError}<p role="alert">Avisos no disponibles; el listado sigue en vivo.</p>{/if}
  <AudioNotice notice={audioUi.notice} onNavigate={onNavigate} onDismiss={dismissAudioNotice} />
  <button aria-expanded={audioUi.logOpen} onclick={() => { audioUi.logOpen = !audioUi.logOpen; }}>
    Bitácora de avisos ({audioUi.log.length})
  </button>
  {#if audioUi.logOpen}
    <AudioLogView log={audioUi.log} onNavigate={onNavigate} />
  {/if}
</section>

<section aria-label="Histórico">
  <h2>Histórico</h2>
  <div role="group" aria-label="Filtrar por estado">
    {#each FILTERS as [value, label]}
      <button type="button" class="chip" aria-current={statusFromUrl === value ? 'true' : 'false'} onclick={() => setFilter(value)}>
        {label}
      </button>
    {/each}
  </div>
  <div role="group" aria-label="Vistas guardadas">
    {#each VIEWS as [value, label]}
      {#if value !== 'mine' || session.user !== null}
        <button class="chip" aria-pressed={viewChip === value} onclick={() => setView(value)}>
          {label}
        </button>
      {/if}
    {/each}
  </div>

  <form aria-label="Filtros combinables" onsubmit={applyFilters}>
    <details>
      <summary>Filtros avanzados</summary>
      <label>Tipo de alerta <input name="alertType" bind:value={alertType} placeholder="TEMP_HIGH" /></label>
      <label>Severidad
        <select name="severity" bind:value={severity}>
          <option value="">Todas</option>
          <option value="critica">Crítica</option>
          <option value="relevante">Relevante</option>
          <option value="ordinaria">Ordinaria</option>
        </select>
      </label>
      <label>Dispositivo <input name="deviceId" bind:value={deviceId} placeholder="dev-1" /></label>
      <label>Envío <input name="shipmentId" bind:value={shipmentId} placeholder="S1" /></label>
      <label>Desde (MX) <input type="date" name="fromDay" bind:value={fromDay} /></label>
      <label>Hasta (MX) <input type="date" name="toDay" bind:value={toDay} /></label>
      <label>Buscar <input type="search" name="q" bind:value={q} placeholder="dispositivo, envío, id…" /></label>
      <button type="submit">Aplicar filtros</button>
      <button type="button" onclick={clearFilters}>Limpiar</button>
    </details>
  </form>

  <section aria-label="KPIs">
    {#if kpisError !== null}
      <p>{kpisError}</p>
    {:else if kpis !== null}
      <ul>
        <li>Abiertas: {kpis.openCount}</li>
        <li>Críticas: {kpis.criticalCount}</li>
        <li>Críticas sin atender: {kpis.criticalUnattendedCount}</li>
        <li>Relevantes: {kpis.relevantCount}</li>
        <li>Ordinarias: {kpis.ordinaryCount}</li>
        <li>Resueltas en turno: {kpis.resolvedInShiftCount}</li>
        {#if kpis.oldestUnattended !== null}
          <li>Más antigua sin atender: {kpis.oldestUnattended.id} · hace {kpis.oldestUnattended.elapsedMinutes} min{#if kpis.oldestUnattended.targetMinutes !== null} (meta {kpis.oldestUnattended.targetMinutes} min){/if}</li>
        {/if}
      </ul>
    {:else}
      <p>Cargando KPIs…</p>
    {/if}
  </section>

  {#if session.user !== null}
    <button onclick={() => void exportExcel()} disabled={exporting}>Exportar Excel</button>
  {/if}
  {#if exportNotice !== null}<p role="status">{exportNotice}</p>{/if}
  {#if exportError !== null}<p role="alert">{exportError}</p>{/if}
</section>

<section aria-label="Lista de incidencias">
  <p class="mono">Apertura en {MX_LABEL}</p>

  {#if view.kind === 'loading' && view.items.length === 0}
    <p>Cargando…</p>
  {:else if view.kind === 'error' && view.items.length === 0}
    <p>{view.message}</p>
    <button onclick={retry}>Reintentar</button>
  {:else}
    {#if view.kind === 'error'}
      <p>{view.message} (puede estar desactualizado)</p>
      <button onclick={retry}>Reintentar</button>
    {/if}
    {#if items.length === 0}
      <p>Sin incidencias</p>
    {:else}
      <ul>
        {#each items as item (item.id)}
          <li class="panel">
            <a href={`/incidents/${item.id}`} onclick={(e) => { e.preventDefault(); onNavigate(`/incidents/${item.id}`); }}>
              {item.id}
            </a>
            <span>{statusLabel(item)}</span>
            {#if item.severity !== null}
              <span>Severidad: {severityLabel(item.severity)}{#if item.catalogPending} · Pendiente de revisión{/if}</span>
            {/if}
            <span class="mono">{item.deviceId}</span>
            {#if item.shipmentId !== null}<span class="mono">{item.shipmentId}</span>{/if}
            <span class="mono" title={item.openedAt}>{formatMxDate(item.openedAt)}</span>
            {#if item.alertType !== null}<span>{item.alertType}</span>{/if}
          </li>
        {/each}
      </ul>
      {#if view.kind === 'ready' && view.page.nextCursor !== null}
        <button onclick={more}>Siguiente</button>
      {/if}
    {/if}
  {/if}
</section>

<style>
  section[aria-label='Histórico'] form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    max-width: 100%;
  }
  section[aria-label='Histórico'] label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    max-width: 100%;
  }
  section[aria-label='Histórico'] input,
  section[aria-label='Histórico'] select {
    max-width: 100%;
  }
  div[role='group'] {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    max-width: 100%;
  }
  ul {
    max-width: 100%;
  }
  li.panel {
    overflow-wrap: anywhere;
    max-width: 100%;
  }
</style>
