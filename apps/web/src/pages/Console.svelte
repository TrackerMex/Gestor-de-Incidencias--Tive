<script lang="ts">
  import { alertLabel, alertCode } from '@/lib/alert-label.ts';
  import { tick, untrack } from 'svelte';
  import {
    ApiError,
    getAnalytics,
    getCatalog,
    getIncidents,
    getKpis,
    downloadExport,
    type AnalyticsSummary,
    type DashboardKpis,
    type IncidentPage,
  } from '@/lib/api.ts';
  import { adjacentPage, recoverPage, type Direction, type QueuePages } from '@/lib/queue-pages.ts';
  import { incidentPath, normalizeQueueSearch, queuePath } from '@/lib/queue-url.ts';
  import { LatestRequest } from '@/lib/latest-request.ts';
  import { isEditableTarget, resolveShortcut } from '@/lib/shortcuts.ts';
  import { formatMxDateTime, mxDayEndUtc, mxDayStartUtc } from '@/lib/format-mx.ts';
  import { severityLabel, statusLabel, type IncidentSummary } from '@/lib/types.ts';
  import { session } from '@/lib/auth.svelte.ts';
  import { onVisualArrival } from '@/lib/audio-board.svelte.ts';
  import { decideVisualSelect, isNewerSeq, type VisualArrival } from '@/lib/arrival-select.ts';
  import HourlyChart from '@/components/HourlyChart.svelte';
  import KpiStrip from '@/components/KpiStrip.svelte';
  import ContextPanel from '@/components/ContextPanel.svelte';
  import Detail from './Detail.svelte';

  interface Props {
    filter: string;
    search: string;
    reloadToken: number;
    selectedId: string | null;
    onNavigate: (path: string, opts?: { replace?: boolean }) => void;
    /** `true` en `/history` (filtros completos); `false` en Monitoreo (una fila de chips). */
    history: boolean;
    presentation?: 'full' | 'history-only' | 'detail-only';
    onDetailBack?: (() => void) | undefined;
  }
  let {
    filter,
    search,
    reloadToken,
    selectedId,
    onNavigate,
    history,
    presentation = 'full',
    onDetailBack,
  }: Props = $props();

  type State =
    | { kind: 'loading'; items: IncidentSummary[] }
    | { kind: 'ready'; page: IncidentPage }
    | { kind: 'error'; message: string; items: IncidentSummary[] };

  let view: State = $state({ kind: 'loading', items: [] });
  let requestId = 0;
  let seen = { search: '∅', token: -1 };
  let pages = $state.raw<QueuePages>([null]);
  let paging = $state(false);
  const paginated = $derived.by(() => view.kind === 'ready' && (pages.length > 1 || view.page.nextCursor !== null));
  // No confundir los filtros aplicados con los campos aún sin enviar.
  const applied = $derived(normalizeQueueSearch(search || (filter ? '?status=' + filter : '')));

  // Filtros combinables: estado clásico + vistas + búsqueda + rango MX.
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
  let catalogLabels: Record<string, string> = $state({});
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
    ['all', 'Todas'],
    ['critical', 'Críticas'],
    ['unattended', 'Sin atender'],
    ['mine', 'Mías'],
    ['simulations', 'Simulaciones'],
  ];

  function parseSearch(value: string): void {
    const params = new URLSearchParams(value.startsWith('?') ? value.slice(1) : value);
    statusFromUrl = params.get('status') ?? '';
    viewChip = params.get('view') ?? 'all';
    const code = params.get('alertType') ?? '';
    alertType = alertLabel(code, catalogLabels[code]);
    severity = params.get('severity') ?? '';
    deviceId = params.get('deviceId') ?? '';
    shipmentId = params.get('shipmentId') ?? '';
    q = params.get('q') ?? '';
    fromDay = params.get('fromDay') ?? '';
    toDay = params.get('toDay') ?? '';
  }

  function apiParams(query: string): URLSearchParams {
    const params = new URLSearchParams(query);
    const from = params.get('fromDay');
    const to = params.get('toDay');
    params.delete('fromDay');
    params.delete('toDay');
    if (from) params.set('from', mxDayStartUtc(from));
    if (to) params.set('to', mxDayEndUtc(to));
    return params;
  }

  function detailPath(id: string): string {
    return presentation === 'full' ? incidentPath(id, applied, history) : '/incidents/' + id;
  }

  function draftSearch(): string {
    const params = new URLSearchParams();
    if (statusFromUrl !== '') params.set('status', statusFromUrl);
    if (viewChip !== 'all') params.set('view', viewChip);
    if (alertType.trim() !== '') {
      const previous = new URLSearchParams(applied).get('alertType');
      params.set('alertType', alertCode(alertType, catalogLabels, previous));
    }
    if (severity !== '') params.set('severity', severity);
    if (deviceId.trim() !== '') params.set('deviceId', deviceId.trim());
    if (shipmentId.trim() !== '') params.set('shipmentId', shipmentId.trim());
    if (q.trim() !== '') params.set('q', q.trim());
    if (fromDay !== '') params.set('fromDay', fromDay);
    if (toDay !== '') params.set('toDay', toDay);
    return params.toString();
  }

  function criterion(): string {
    const params = new URLSearchParams(applied);
    const parts = [];
    if (paginated) parts.push('Página ' + pages.length);
    parts.push(items.length + ' en lista');
    const selectedView = params.get('view');
    if (selectedView) parts.push('vista ' + (VIEWS.find(([v]) => v === selectedView)?.[1] ?? selectedView));
    if (params.has('q')) parts.push('con búsqueda');
    const status = params.get('status');
    if (status) parts.push('estado ' + (FILTERS.find(([v]) => v === status)?.[1] ?? status));
    return parts.join(' · ');
  }

  function ageText(item: IncidentSummary): { text: string; late: boolean; title: string } {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(item.openedAt)) / 60000));
    const late = item.responseTargetMinutes !== null && minutes > item.responseTargetMinutes;
    // Punto H: `hace 3 h 05 m` / `hace 42 min` (el `hace N (min|h|d)` lo exige R2).
    let text: string;
    if (minutes < 60) text = `hace ${minutes} min`;
    else if (minutes < 2880) text = `hace ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} m`;
    else text = `hace ${Math.floor(minutes / 1440)} d`;
    return { text, late, title: formatMxDateTime(item.openedAt) };
  }

  function ownerOf(item: IncidentSummary): { text: string; taken: boolean } {
    if (item.status === 'in_progress') return { text: 'En progreso', taken: true };
    if (item.status === 'resolved') return { text: 'Resuelta', taken: false };
    return { text: 'Sin atender', taken: false };
  }

  const items = $derived.by(() => (view.kind === 'ready' ? view.page.items : view.items));

  // Una respuesta tardía, incluido un reintento con otro cursor, nunca sustituye la consulta actual.
  async function requestPage(target: QueuePages, id: number): Promise<IncidentPage | null> {
    const previous = items;
    const params = apiParams(applied);
    params.set('limit', '25');
    try {
      while (id === requestId) {
        const cursor = target.at(-1);
        if (cursor) params.set('cursor', cursor);
        else params.delete('cursor');
        let page: IncidentPage;
        try {
          page = await getIncidents(params);
        } catch (error) {
          const first = error instanceof ApiError && error.status === 400 ? recoverPage(target, 'rejected') : null;
          if (!first) throw error;
          target = first;
          continue;
        }
        if (id !== requestId) return null;
        const fallback = page.items.length === 0 ? recoverPage(target, 'empty') : null;
        if (fallback) {
          target = fallback;
          continue;
        }
        pages = target;
        view = { kind: 'ready', page };
        return page;
      }
    } catch {
      if (id === requestId) view = { kind: 'error', message: 'No se pudo cargar · Reintentar', items: previous };
    }
    return null;
  }

  async function load(): Promise<void> {
    const token = seen;
    paging = false;
    view = { kind: 'loading', items };
    await requestPage(pages, ++requestId);
    if (token !== seen) return;
    try {
      if (viewChip === 'mine' && session.user === null) {
        kpis = null;
        kpisError = 'Inicia sesión para ver Mis incidencias';
      } else {
        const summary = await getKpis(apiParams(applied));
        if (token !== seen) return;
        kpis = summary;
        kpisError = null;
      }
    } catch {
      if (token !== seen) return;
      kpisError = 'No se pudieron cargar los KPIs';
    }
    void loadCounts();
  }

  function syncUrl(): void {
    const query = draftSearch();
    onNavigate(
      selectedId !== null && presentation === 'full'
        ? incidentPath(selectedId, query, history)
        : queuePath(query, history),
    );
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
      const { truncated } = await downloadExport(apiParams(draftSearch()));
      exportNotice = truncated ? 'Exportación truncada a las 5000 más recientes' : 'Exportación descargada';
    } catch (error) {
      exportError =
        (error as { status?: number }).status === 401
          ? 'Inicia sesión para exportar'
          : 'No se pudo exportar · Reintentar';
    } finally {
      exporting = false;
    }
  }

  function retry(): void {
    void load();
  }

  function openRow(row: IncidentSummary): void {
    revealId = row.id;
    onNavigate(detailPath(row.id));
  }

  // La intención de cambiar de página pertenece a la selección y la cola de origen.
  // Al salir o elegir otra fila, conservar la página confirmada y descartar el salto pendiente.
  $effect(() => {
    void selectedId;
    return () => {
      if (paging) {
        requestId += 1;
        paging = false;
      }
    };
  });

  async function changePage(direction: Direction, keyboard = false): Promise<void> {
    if (paging || view.kind !== 'ready') return;
    const target = adjacentPage(pages, direction, view.page.nextCursor);
    if (!target) return;
    const id = ++requestId;
    paging = true;
    try {
      const page = await requestPage(target, id);
      if (!page || id !== requestId) return;
      if (keyboard) {
        const row = page.items.at(direction === 'next' ? 0 : -1);
        if (row && pages === target) openRow(row);
        return;
      }
      await tick();
      if (id !== requestId) return;
      const first = queueRowsEl?.querySelector<HTMLElement>('a.q-row');
      first?.focus({ preventScroll: true });
      reveal(first);
    } finally {
      if (id === requestId) paging = false;
    }
  }

  function selectedItem(): IncidentSummary | null {
    if (selectedId === null) return null;
    return items.find((item) => item.id === selectedId) ?? null;
  }

  // Selección visual de altas SSE (R4–R5): independiente del motor de audio,
  // sin robar foco ni historial; lo manual o protegido solo se señala.
  type VisualPending = {
    seq: string;
    incidentId: string;
    origin: VisualArrival['origin'];
    gap: boolean;
    selectedAt: string | null;
    genAtArrival: number;
    attempts: number;
  };
  let pending: VisualPending | null = $state(null);
  let lastAutoId: string | null = $state(null);
  let lastAutoSeq: string | null = $state(null);
  let highlightId: string | null = $state(null);
  // Fila de la cola que J/K acaba de abrir: se desplaza a la vista cuando el detalle la marca (R23).
  let revealId: string | null = null;
  let queueRowsEl: HTMLElement | undefined = $state();
  let pillId: string | null = $state(null);
  /** Generación de la cola visible; avanza con cada recarga. */
  let listGen = $state(0);
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;

  function scheduleEvaluate(ms: number): void {
    if (pendingTimer !== null) return;
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      evaluateVisual();
    }, ms);
  }

  function evaluateVisual(): void {
    const current = pending;
    if (current === null) return;
    // Solo contra página confirmada: en 'loading'/'error' la copia puede ser vieja.
    if (view.kind !== 'ready' && current.attempts < 5) {
      current.attempts += 1;
      scheduleEvaluate(700);
      return;
    }
    const visible = items.some((item) => item.id === current.incidentId);
    const editing = isEditableTarget(document.activeElement);
    const dialogOpen = document.querySelector('dialog[open]') !== null || session.loginOpen;
    // La protección decide de inmediato; sin protección y sin fila visible se
    // espera brevemente por si la recarga aún no incorporó el alta.
    if (!editing && !dialogOpen && !visible && listGen <= current.genAtArrival && current.attempts < 5) {
      current.attempts += 1;
      scheduleEvaluate(700);
      return;
    }
    const decision = decideVisualSelect({
      arrival: { seq: current.seq, incidentId: current.incidentId, simulation: false, origin: current.origin },
      gap: current.gap,
      visibleInQueue: visible,
      editing,
      dialogOpen,
      selectedNow: selectedId,
      selectedAtArrival: current.selectedAt,
      lastAutoId,
      hasSelection: selectedId !== null,
    });
    if (decision.kind === 'select') {
      lastAutoId = decision.incidentId;
      lastAutoSeq = current.seq;
      pending = null;
      highlightId = null;
      pillId = null;
      onNavigate(detailPath(decision.incidentId), { replace: true });
    } else if (decision.kind === 'highlight') {
      highlightId = decision.incidentId;
      pillId = null;
      pending = null;
    } else if (decision.kind === 'pill') {
      pillId = decision.incidentId;
      highlightId = null;
      pending = null;
    } else {
      pending = null;
      if (pillId === current.incidentId) pillId = null;
      if (highlightId === current.incidentId) highlightId = null;
    }
  }

  function onKeydown(event: KeyboardEvent): void {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      session.loginOpen ||
      document.querySelector('dialog[open]') !== null
    )
      return;
    const selected = selectedItem();
    const action = resolveShortcut(event.key, {
      inField: isEditableTarget(event.target),
      hasSelection: selectedId !== null,
      canAttend: selectedId !== null && (selected === null || selected.status === 'open') && session.user !== null,
      canResolve: selectedId !== null && selected?.status !== 'resolved' && session.user !== null,
    });
    if (action === null || (presentation === 'detail-only' && action !== 'attend' && action !== 'open-resolve')) return;
    event.preventDefault();
    if (action === 'next' || action === 'prev') {
      if (paging) return;
      const index = items.findIndex((item) => item.id === selectedId);
      const row = items[index + (action === 'next' ? 1 : -1)];
      if (row) openRow(row);
      else if (index >= 0) void changePage(action, true);
    } else if (action === 'focus-search') {
      const input = document.getElementById('cola-buscar');
      const details = input?.closest('details');
      if (details instanceof HTMLDetailsElement && !details.open) details.open = true;
      (input as HTMLElement | null)?.focus();
    } else if (action === 'attend') {
      window.dispatchEvent(new CustomEvent('ui-console:attend'));
    } else if (action === 'open-resolve') {
      window.dispatchEvent(new CustomEvent('ui-console:open-resolve'));
    }
  }

  // Con una incidencia abierta, la cola va junto al detalle bajo los KPIs (R23) y su fila marcada puede quedar
  // bajo el pliegue: J/K la traen a la vista lo justo, sin animación con movimiento reducido (pregunta 6 a).
  $effect(() => {
    const current = selectedId;
    if (current === null || current !== revealId) return;
    revealId = null;
    reveal(queueRowsEl?.querySelector<HTMLElement>('a.q-row[aria-current="page"]'));
  });

  function reveal(row: HTMLElement | null | undefined): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  }

  // Etiquetas legibles del catálogo (#12) para títulos y filas.
  $effect(() => {
    if (presentation === 'detail-only') return;
    void getCatalog()
      .then((entries) => {
        catalogLabels = Object.fromEntries(entries.map((e) => [e.alertType, e.label]));
      })
      .catch(() => {});
  });

  // Conteos por vista para los chips de Monitoreo (mismo endpoint
  // público de KPIs variando solo `view`; sin sesión Mías no cuenta).
  let countsRequestId = 0;
  let viewCounts: Record<string, number | null> = $state({});

  async function loadCounts(): Promise<void> {
    const id = ++countsRequestId;
    const logged = session.user !== null;
    const base = apiParams(applied);
    base.delete('view');
    const results = await Promise.all(
      VIEWS.map(async ([value]) => {
        if (value === 'mine' && !logged) return [value, null] as const;
        try {
          const params = new URLSearchParams(base);
          if (value !== 'all') params.set('view', value);
          const kpis = await getKpis(params);
          return [value, kpis.openCount] as const;
        } catch {
          return [value, null] as const;
        }
      }),
    );
    if (id !== countsRequestId) return;
    viewCounts = Object.fromEntries(results);
  }

  $effect(() => {
    // Recarga los conteos al iniciar o cerrar sesión (chip Mías).
    void session.user;
    if (presentation !== 'detail-only') void loadCounts();
  });

  function typeLabel(alertType: string | null): string {
    if (alertType === null) return 'Sin tipo';
    return alertLabel(alertType, catalogLabels[alertType]);
  }

  // Recarga por filtro, token SSE o primera carga.
  $effect(() => {
    if (presentation === 'detail-only') return;
    const changed = applied !== seen.search;
    if (!changed && reloadToken === seen.token) return;
    seen = { search: applied, token: reloadToken };
    untrack(() => {
      if (changed) {
        pages = [null];
        parseSearch(applied);
      }
      void load();
    });
  });

  // Suscripción visual a altas SSE (R4–R5): solo en Monitoreo.
  $effect(() => {
    if (history) return;
    return onVisualArrival((arrival, gap) => {
      if (arrival.simulation) return;
      if (!isNewerSeq(arrival.seq, lastAutoSeq)) return;
      pending = {
        seq: arrival.seq,
        incidentId: arrival.incidentId,
        origin: arrival.origin,
        gap,
        selectedAt: selectedId,
        genAtArrival: listGen,
        attempts: 0,
      };
      evaluateVisual();
      scheduleEvaluate(1500);
    });
  });

  // La lista asentada puede revelar la pendiente (R4). La generación solo
  // avanza con páginas confirmadas, nunca con copias de carga; sin
  // seguimiento dentro del efecto para no realimentarlo.
  $effect(() => {
    const confirmed = view.kind === 'ready';
    void items;
    untrack(() => {
      if (confirmed) listGen += 1;
      if (pending !== null) evaluateVisual();
    });
  });

  // Una selección manual descarta píldora, resaltado y pendiente (R5).
  $effect(() => {
    const id = selectedId;
    if (id !== lastAutoId) {
      pending = null;
      pillId = null;
      highlightId = null;
    }
  });

  // «Incidencias por hora» (R19): solo en Monitoreo, sin incidencia abierta y a más de 480 px (a ese
  // ancho Monitoreo es Guardia y el detalle va solo). Pide la serie de todas las incidencias, sin los
  // filtros de la cola; una petición en vuelo y, si llegan señales SSE durante ella, una más al terminar.
  type ChartPeriod = 'today' | '7d' | '30d';
  type ChartView = { kind: 'loading' } | { kind: 'ready'; summary: AnalyticsSummary } | { kind: 'error' };
  const CHART_PERIODS: Array<[ChartPeriod, string, string]> = [
    ['today', 'Hoy', 'Hoy'],
    ['7d', '7 días', 'Últimos 7 días'],
    ['30d', '30 días', 'Últimos 30 días'],
  ];
  const showChart = $derived(!history && presentation === 'full' && selectedId === null);
  let chartPeriod: ChartPeriod = $state('7d');
  let chart: ChartView = $state.raw({ kind: 'loading' });
  const chartRequest = new LatestRequest();
  /** Petición de la serie en curso; `null` si no hay ninguna. */
  let chartActive: AbortSignal | null = null;
  let chartQueued = false;

  async function fetchChart(): Promise<void> {
    const signal = chartRequest.begin();
    chartActive = signal;
    chartQueued = false;
    const period = chartPeriod;
    try {
      const summary = await getAnalytics(new URLSearchParams({ period }));
      if (chartRequest.current(signal)) chart = { kind: 'ready', summary };
    } catch {
      if (chartRequest.current(signal)) chart = { kind: 'error' };
    } finally {
      if (chartActive === signal) {
        chartActive = null;
        if (chartQueued) void fetchChart();
      }
    }
  }

  /** Señal SSE o primera carga: se pide ya o, si hay una petición en vuelo, una sola vez al terminar. */
  function refreshChart(): void {
    if (chartActive !== null) chartQueued = true;
    else void fetchChart();
  }

  /** Periodo nuevo o «Volver a cargar la gráfica»: sustituye a la petición en vuelo, cuya respuesta se descarta. */
  function reloadChart(): void {
    chart = { kind: 'loading' };
    void fetchChart();
  }

  function chooseChartPeriod(next: ChartPeriod): void {
    chartPeriod = next;
    reloadChart();
  }

  $effect(() => {
    if (!showChart) return;
    void reloadToken;
    untrack(refreshChart);
  });

  function goPill(): void {
    const id = pillId;
    pillId = null;
    highlightId = null;
    if (id !== null) onNavigate(detailPath(id));
  }
</script>

<svelte:window onkeydown={onKeydown} />
<div
  class={`console ${selectedId === null ? 'no-selection' : 'has-selection'}`}
  class:single-pane={presentation !== 'full'}
>
  {#if presentation !== 'detail-only'}<KpiStrip {kpis} error={kpisError} />{/if}
  {#if showChart}
    {@const range = CHART_PERIODS.find(([value]) => value === chartPeriod)?.[2] ?? ''}
    <section aria-label="Incidencias por hora" class="card chart-card">
      <div class="chart-head">
        <div class="chart-titles">
          <h2>Incidencias por hora</h2>
          <p class="chart-sub">
            {range} · hora de México · todas las incidencias; no aplica los filtros de la cola
          </p>
        </div>
        <div role="group" aria-label="Periodo de la gráfica" class="segmented">
          {#each CHART_PERIODS as [value, label] (value)}
            <button type="button" aria-pressed={chartPeriod === value} onclick={() => chooseChartPeriod(value)}
              >{label}</button
            >
          {/each}
        </div>
      </div>
      <!-- Alto reservado desde el primer render, con datos o sin ellos (R34). -->
      <div class="chart-body">
        {#if chart.kind === 'loading'}
          <p class="chart-state">Cargando gráfica…</p>
        {:else if chart.kind === 'error'}
          <div class="chart-state">
            <p>Gráfica no disponible</p>
            <button type="button" class="btn" onclick={reloadChart}>Volver a cargar la gráfica</button>
          </div>
        {:else if chart.summary.hourly.every((bucket) => bucket.count === 0)}
          <p class="chart-state">Ninguna incidencia en el periodo</p>
        {:else}
          <HourlyChart hourly={chart.summary.hourly} height={260} />
        {/if}
      </div>
    </section>
  {/if}

  <div class="console-cols">
    {#if presentation !== 'detail-only'}
      <section aria-label="Cola de incidencias" class="col-queue">
        <section aria-label="Histórico" class="queue-panel">
          <div class="queue-head">
            <h2>Cola de atención</h2>
            <span class="queue-sub">Severidad · antigüedad</span>
          </div>
          <!-- R21: primera fila, vistas guardadas y exportación; segunda, búsqueda, filtros de Histórico y
               píldora de altas. El orden del DOM es el visual, y con él el de tabulación. -->
          <div class="q-tools">
            <div role="group" aria-label="Vistas guardadas" class="segmented">
              {#each VIEWS as [value, label]}
                {@const count = viewCounts[value] ?? null}
                <button aria-pressed={viewChip === value} onclick={() => setView(value)}>
                  <span>{label}</span>{#if count !== null}<span class="count">{count}</span>{/if}
                </button>
              {/each}
            </div>
            {#if session.user !== null}
              <button type="button" class="btn export-btn" onclick={() => void exportExcel()} disabled={exporting}
                >Exportar Excel</button
              >
            {/if}
          </div>
          {#if exportNotice !== null}<p role="status" class="q-notice">{exportNotice}</p>{/if}
          {#if exportError !== null}<p role="alert" class="q-notice">{exportError}</p>{/if}
          <div class="q-tools">
            <label class="queue-search">
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg
              >
              <span class="sr">Buscar incidencias</span>
              <input
                type="search"
                name="q"
                id="cola-buscar"
                bind:value={q}
                placeholder="Rastreador, envío, ID o ubicación"
                onkeydown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    syncUrl();
                  }
                }}
              />
            </label>
            {#if history}
              <div role="group" aria-label="Filtrar por estado" class="segmented">
                {#each FILTERS as [value, label]}
                  <button
                    type="button"
                    aria-current={statusFromUrl === value ? 'true' : 'false'}
                    onclick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                {/each}
              </div>
              <form aria-label="Filtros combinables" class="q-advanced" onsubmit={applyFilters}>
                <details>
                  <summary>Filtros avanzados</summary>
                  <label
                    >Tipo de alerta <input
                      name="alertType"
                      bind:value={alertType}
                      placeholder="Temperatura alta"
                    /></label
                  >
                  <label
                    >Severidad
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
                  <button type="submit">Aplicar filtros</button>
                  <button type="button" onclick={clearFilters}>Limpiar</button>
                </details>
              </form>
            {/if}
            {#if pillId !== null}
              <button type="button" class="btn new-arrival-pill" onclick={() => goPill()}>Nueva incidencia</button>
            {/if}
          </div>
        </section>

        <!-- R20: tabla cuando el contenedor mide 46rem o más; filas etiquetadas por debajo. Cada fila sigue
             siendo el enlace `a.q-row` (nombre accesible = UUID); la fila de encabezados es solo visual. -->
        <section aria-label="Lista de incidencias" class="queue-list">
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
              <p class="q-empty">Sin incidencias</p>
            {:else}
              <div class="q-table">
                <div class="q-head" aria-hidden="true">
                  <span>Severidad</span><span>Incidencia</span><span>Rastreador</span><span>Envío</span><span
                    >Estado</span
                  ><span>Antigüedad</span>
                </div>
                <ul class="q-rows" bind:this={queueRowsEl}>
                  {#each items as item (item.id)}
                    {@const age = ageText(item)}
                    {@const owner = ownerOf(item)}
                    <li>
                      <a
                        href={detailPath(item.id)}
                        class={`q-row${highlightId === item.id ? ' new-arrival' : ''}`}
                        aria-label={item.id}
                        aria-current={selectedId === item.id ? 'page' : undefined}
                        onclick={(e) => {
                          e.preventDefault();
                          onNavigate(detailPath(item.id));
                        }}
                      >
                        <span class="row-top cell-sev">
                          {#if item.severity !== null}
                            <span class="sev" data-severity={item.severity}>{severityLabel(item.severity)}</span>
                          {/if}
                        </span>
                        <span class="cell cell-inc">
                          <span class="row-title">{typeLabel(item.alertType)}</span>
                          <span class="mono row-id" title={item.id}>{item.id.slice(0, 8)}</span>
                        </span>
                        <span class="cell cell-field"
                          ><span class="field-label">Rastreador</span>
                          <span class="mono field-value">{item.deviceId}</span></span
                        >
                        <span class="cell cell-field"
                          ><span class="field-label">Envío</span>
                          <span class="mono field-value">{item.shipmentId ?? '—'}</span></span
                        >
                        <span class="cell cell-state">
                          {#if !((item.status === 'open' && item.closedAt === null) || statusLabel(item) === owner.text)}
                            <span>{statusLabel(item)}</span>
                          {/if}
                          <span class="tag tag-status" data-attention={item.status}>{owner.text}</span>
                          {#if item.simulation}<span class="tag">Simulación</span>{/if}
                          {#if item.status === 'open' && item.closedAt !== null}
                            <span
                              class="tag"
                              title="Tive cerró la alerta; la incidencia sigue abierta hasta que una persona la resuelva"
                              >Condición cerrada</span
                            >
                          {/if}
                          {#if item.catalogPending}<span>· Pendiente de revisión</span>{/if}
                        </span>
                        <span class="cell cell-age"
                          ><span class={`mono row-age ${age.late ? 'age-late' : 'age-ok'}`} title={age.title}
                            ><svg
                              aria-hidden="true"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.4"
                              stroke-linecap="round"
                              ><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg
                            >{age.text}</span
                          ></span
                        >
                        <span class="sr">{item.id}</span>
                      </a>
                    </li>
                  {/each}
                </ul>
              </div>
            {/if}
          {/if}
          <div class="q-foot">
            <p class="active-criterion" role="status">
              {view.kind === 'ready' ? criterion() : 'Criterio aplicado a la cola'}
            </p>
            {#if paginated && view.kind === 'ready'}
              <nav aria-label="Páginas de la cola">
                <button
                  type="button"
                  class="btn"
                  disabled={pages.length === 1}
                  aria-disabled={paging || undefined}
                  onclick={() => changePage('prev')}
                >
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"><path d="m15 18-6-6 6-6"></path></svg
                  >
                  Anterior
                </button>
                <button
                  type="button"
                  class="btn"
                  disabled={view.page.nextCursor === null}
                  aria-disabled={paging || undefined}
                  onclick={() => changePage('next')}
                >
                  Siguiente
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"><path d="m9 18 6-6-6-6"></path></svg
                  >
                </button>
              </nav>
            {/if}
          </div>
        </section>
      </section>
    {/if}
    <!-- Sin incidencia abierta, la cola ocupa todo el ancho: no hay regiones de detalle ni de contexto. -->
    {#if presentation !== 'history-only' && selectedId !== null}
      <section aria-label="Detalle" class="col-detail">
        {#key selectedId}
          {@const sel = selectedItem()}
          {#if sel !== null}
            {@const selOwner = ownerOf(sel)}
            <section aria-label="Incidencia seleccionada" class="sel-strip panel">
              {#if sel.severity !== null}
                <span class="sev" data-severity={sel.severity}>{severityLabel(sel.severity) ?? sel.severity}</span>
              {/if}
              <span class="mono sel-device">{sel.deviceId}</span>
              <span class="sel-event">{typeLabel(sel.alertType)}</span>
              <span class={selOwner.taken ? 'own-taken' : 'own-free'}>{statusLabel(sel)} · {selOwner.text}</span>
              {#if sel.simulation}<span class="tag">Simulación</span>{/if}
            </section>
          {:else if presentation === 'full' && view.kind === 'loading' && view.items.length === 0}
            <!-- Hueco de una línea de la franja mientras llega la cola, para no bajar el detalle (R34). Con el
                 detalle solo (Guardia) la cola no se carga y no hay franja que esperar. -->
            <div class="sel-strip-slot" aria-hidden="true"></div>
          {/if}
          <Detail
            id={selectedId}
            {reloadToken}
            onBack={onDetailBack ?? (() => onNavigate(queuePath(applied, history)))}
          />
        {/key}
      </section>
    {/if}
    {#if presentation === 'full' && selectedId !== null}
      <div class="col-context">
        <ContextPanel incidentId={selectedId} {reloadToken} alertLabels={catalogLabels} />
      </div>
    {/if}
  </div>
</div>

<style>
  .console {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
    box-sizing: border-box;
    min-width: 0;
  }
  .console-cols {
    display: grid;
    gap: 16px;
    align-items: start;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'cola' 'detalle' 'contexto';
  }
  /* Sin incidencia abierta, la cola ocupa todo el ancho (R20, R23). */
  .console.no-selection .console-cols {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'cola';
  }
  /* R23, por debajo de 1280 con una incidencia abierta: la cola se oculta y el detalle ocupa el ancho del
     contenido, sin columna vacía; el contexto va debajo. */
  @media (max-width: 1279.98px) {
    .console.has-selection .console-cols {
      grid-template-areas: 'detalle' 'contexto';
    }
    .console.has-selection .col-queue {
      display: none;
    }
  }
  /* Desde 1280: cola compacta de 320 a 380 px a la izquierda, y el contexto bajo el detalle. */
  @media (min-width: 1280px) {
    .console.has-selection .console-cols {
      grid-template-columns: minmax(320px, 380px) minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      grid-template-areas: 'cola detalle' 'cola contexto';
    }
  }
  /* Desde 1920: tres columnas, con el contexto de 320 a 380 px. */
  @media (min-width: 1920px) {
    .console.has-selection .console-cols {
      grid-template-columns: minmax(320px, 380px) minmax(0, 1fr) minmax(320px, 380px);
      grid-template-rows: auto;
      grid-template-areas: 'cola detalle contexto';
    }
  }
  .chart-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    padding: 20px 24px;
  }
  .chart-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px 16px;
    min-width: 0;
  }
  .chart-titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .chart-titles h2 {
    margin: 0;
    font: 600 var(--type-section) var(--font-ui);
  }
  .chart-sub {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .chart-body {
    min-height: 260px;
    min-width: 0;
    display: grid;
  }
  .chart-state {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
    text-align: center;
  }
  .chart-state p {
    margin: 0;
  }
  @media (max-width: 767.98px) {
    .chart-card {
      padding: 16px;
    }
  }
  .single-pane {
    padding: 0;
  }
  .single-pane .console {
    padding: 0;
  }
  .single-pane .console-cols {
    display: block;
  }
  .single-pane .col-queue {
    display: flex;
  }
  .col-queue {
    grid-area: cola;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    /* Recorta a la tarjeta, salvo los 4 px del contorno de foco de las filas a sangre (2 px separado 2 px,
       R16): con `hidden` se perdían sus lados (R32). El pie cierra la tarjeta: ninguna fila llega a sus
       esquinas redondeadas. */
    overflow: clip;
    overflow-clip-margin: 4px;
  }
  .col-queue > section {
    padding: 14px 14px 12px;
    border-bottom: 1px solid var(--line);
    min-width: 0;
  }
  .col-queue > section:last-child {
    border-bottom: 0;
  }
  .queue-panel h2 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.5rem;
  }
  .queue-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
  }
  /* R21: dos filas de herramientas que se pliegan cuando no caben. */
  .q-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-top: 12px;
    min-width: 0;
  }
  .q-tools .export-btn {
    margin-left: auto;
  }
  .q-notice {
    margin: 8px 0 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
  }
  /* «Filtros avanzados» abierto ocupa su propia línea. */
  .q-advanced:has(details[open]) {
    flex-basis: 100%;
  }
  .queue-sub {
    font-size: 0.8125rem;
    color: var(--muted);
  }
  .q-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 12px 14px;
    border-top: 1px solid var(--line);
    min-width: 0;
  }
  .active-criterion {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .q-foot nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    margin-left: auto;
  }
  /* Vacío en un recuadro de borde discontinuo (C-25). */
  .q-empty {
    padding: 24px 16px;
    border: 1px dashed var(--line2);
    border-radius: var(--radius-control);
    color: var(--muted);
    text-align: center;
  }
  .queue-search {
    flex: 1 1 16rem;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 10px;
    border: 1px solid var(--line2);
    border-radius: var(--radius-field);
    background: var(--panel2);
    color: var(--muted);
    min-width: 0;
    transition:
      border-color var(--motion-hover) ease-out,
      background-color var(--motion-hover) ease-out;
  }
  .queue-search:hover {
    background: var(--hover);
  }
  .queue-search input {
    flex: 1 1 auto;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.875rem;
    line-height: 1.25rem;
    outline-offset: 4px;
    min-height: 44px;
  }
  .export-btn {
    min-height: 44px;
    padding: 0 14px;
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    transition: background-color var(--motion-hover) ease-out;
  }
  .export-btn:hover {
    background: var(--hover);
  }
  .q-row.new-arrival {
    box-shadow: inset 0 0 0 2px var(--accent);
  }
  @media (prefers-reduced-motion: reduce) {
    .sel-strip {
      animation: none;
    }
    .queue-search,
    .export-btn,
    .q-row,
    .new-arrival-pill,
    .col-queue button {
      transition: none;
    }
  }
  .sel-strip {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    padding: 10px 12px;
    font-size: 0.875rem;
    line-height: 1.25rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .sel-strip-slot {
    min-height: 2.625rem;
  }
  .sel-strip .sel-device,
  .sel-strip .sel-event {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .new-arrival-pill {
    transition: background-color var(--motion-hover) ease-out;
  }
  .new-arrival-pill:hover {
    background: var(--hover);
  }
  .col-detail {
    grid-area: detalle;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .col-context {
    grid-area: contexto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    max-width: 100%;
  }
  form label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    max-width: 100%;
  }
  form input,
  form select {
    max-width: 100%;
  }
  div[role='group'] {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    max-width: 100%;
  }
  /* Cola (R20). Por debajo de 46rem de contenedor, filas etiquetadas: severidad y antigüedad arriba,
     el tipo con el ID corto, rastreador y envío con su etiqueta, y el estado. */
  .col-queue > .queue-list {
    container-type: inline-size;
    padding: 0;
  }
  .queue-list > p,
  .queue-list > button {
    margin: 14px;
  }
  .q-head {
    display: none;
  }
  .q-rows {
    max-width: 100%;
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .q-rows > li {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .q-rows > li + li {
    border-top: 1px solid var(--line);
  }
  .q-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    padding: 12px 14px;
    text-decoration: none;
  }
  .q-row > .row-top {
    order: 0;
    margin-right: auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .q-row > .cell-age {
    order: 1;
  }
  .q-row > .cell-inc {
    order: 2;
    flex: 1 1 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 8px;
    min-width: 0;
  }
  .q-row > .cell-field {
    order: 3;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px;
    min-width: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .q-row > .cell-state {
    order: 4;
    flex: 1 1 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-width: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .row-title {
    font-weight: 500;
    font-size: 0.875rem;
    line-height: 1.25rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .row-id {
    font-size: 0.75rem;
    line-height: 1rem;
    color: var(--muted);
  }
  .row-age {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    line-height: 1rem;
    white-space: nowrap;
  }
  .field-label {
    color: var(--muted);
    font-size: 0.75rem;
  }
  .field-value {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* Tabla desde 46rem (pregunta 12): encabezados, `ul`, `li` y `a.q-row` comparten las columnas con
     subgrid. Las columnas mínimas del diseño suman 58rem y no caben entre 46 y 58rem. Para que ningún dato
     se recorte (R33) sin desplazamiento horizontal (pregunta 8 a), Severidad y Antigüedad, que no se
     parten, miden su contenido, y Estado su píldora más ancha. Incidencia, Rastreador y Envío se reparten
     el resto en la proporción del diseño (2:1:1) y parten sus identificadores en varias líneas. */
  @container (min-width: 46rem) {
    .q-table {
      display: grid;
      grid-template-columns:
        max-content minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(min-content, 1.5fr)
        max-content;
    }
    .q-head,
    .q-rows,
    .q-rows > li,
    .q-row {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: subgrid;
    }
    .q-head {
      min-height: 44px;
      align-items: center;
      background: var(--panel2);
      border-bottom: 1px solid var(--line);
      color: var(--muted);
      font: 500 var(--type-caption) var(--font-ui);
    }
    .q-head > span,
    .q-row > .row-top,
    .q-row > .cell {
      padding: 0 12px;
      min-width: 0;
    }
    .q-row {
      min-height: 53px;
      align-items: center;
      gap: 0;
      padding: 8px 0;
    }
    .q-row > .row-top,
    .q-row > .cell {
      order: 0;
      margin: 0;
    }
    .q-row > .cell-inc {
      flex-direction: column;
      align-items: flex-start;
      gap: 0;
    }
    .q-row > .cell-field {
      display: block;
    }
    .q-row .field-label {
      display: none;
    }
  }
  .q-row {
    transition: background-color var(--motion-hover) ease-out;
  }
  .q-row:hover {
    background: var(--hover);
  }
  /* Fila abierta en el detalle (R9 y R10 de #21): fondo --selected y barra de
     4 px de --accent con sombra interior, que no desplaza el contenido. Va
     después de :hover y .new-arrival para ganarles con la misma especificidad. */
  .q-row[aria-current='page'],
  .q-row[aria-current='page']:hover {
    background: var(--selected);
    box-shadow: inset 4px 0 0 var(--accent);
  }
  .q-row[aria-current='page'].new-arrival {
    box-shadow:
      inset 4px 0 0 var(--accent),
      inset 0 0 0 2px var(--accent);
  }
  .col-detail button,
  .col-queue button {
    min-height: 44px;
    min-width: 44px;
  }
</style>
