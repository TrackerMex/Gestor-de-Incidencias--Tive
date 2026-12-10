<script lang="ts">
  import uPlot from 'uplot';
  import GuidedCloseDialog from '@/components/GuidedCloseDialog.svelte';
  import 'uplot/dist/uPlot.min.css';
  import {
    ApiError,
    getCatalog,
    getIncident,
    getOperations,
    getTelemetry,
    postAttend,
    postObservation,
    postRequeue,
    type OperationsSync,
    type OperationsView,
  } from '@/lib/api.ts';
  import { onMount } from 'svelte';
  import { session } from '@/lib/auth.svelte.ts';
  import TiveLivePanel from '@/components/TiveLivePanel.svelte';
  import { MX_LABEL, formatMxDateTime } from '@/lib/format-mx.ts';
  import { reconcileProtocolMarks } from '@/lib/protocol-marks.ts';
  import { onThemeChange, themeColor } from '@/lib/theme-colors.ts';
  import {
    severityLabel,
    statusLabel,
    type AlertCatalogEntry,
    type IncidentDetail,
    type IncidentSummary,
    type Telemetry,
  } from '@/lib/types.ts';

  interface Props {
    id: string;
    reloadToken: number;
    onBack: () => void;
  }
  let { id, reloadToken, onBack }: Props = $props();

  type Sensor = 'temperatureCelsius' | 'humidityPercent' | 'lightLux' | 'batteryPercent';
  const SENSORS: Array<{ key: Sensor; label: string; unit: string }> = [
    { key: 'temperatureCelsius', label: 'Temperatura', unit: '°C' },
    { key: 'humidityPercent', label: 'Humedad', unit: '%' },
    { key: 'lightLux', label: 'Luz', unit: 'lx' },
    { key: 'batteryPercent', label: 'Batería', unit: '%' },
  ];

  type State =
    | { kind: 'loading' }
    | { kind: 'ready'; detail: IncidentDetail; telemetry: Telemetry }
    | { kind: 'notfound' }
    | { kind: 'error'; detail: IncidentDetail | null; telemetry: Telemetry | null };

  let view: State = $state({ kind: 'loading' });
  let requestId = 0;
  let sensor: Sensor = $state('temperatureCelsius');
  let checkedSteps: boolean[] = $state([]);
  // Un refresco de la misma incidencia que falló (R7 de #21): se conserva lo
  // anterior y se avisa sin bloquear.
  let refreshFailed = $state(false);
  let seen = $state({ id: '', token: -1 });
  let catalog: AlertCatalogEntry[] = $state([]);

  // Operativa de #10 (R12–R14, R16): solo con sesión; la vista pública no la ve.
  let ops: OperationsView | null = $state(null);
  let opsLoading = $state(false);
  let opsRequestId = 0;
  let busy = $state(false);
  let actionError: string | null = $state(null);
  let obsText = $state('');
  // Consulta en vivo a Tive (#18): el botón vive en la cabecera del detalle
  // (Main.dc.html) y el panel muestra el resultado en una tarjeta.
  let liveToken = $state(0);
  let liveBusy = $state(false);
  function handleLiveBusy(busy: boolean): void {
    liveBusy = busy;
  }
  let guidedOpen = $state(false);
  let guidedIncident = $state<IncidentSummary | null>(null);
  let resolveButton = $state<HTMLButtonElement>();
  let detailFocus = $state<HTMLElement>();

  const syncLabel = (sync: OperationsSync): string => {
    switch (sync.state) {
      case 'pending':
        return 'Pendiente de sincronizar';
      case 'retrying':
        return 'Reintentando';
      case 'synced':
        return 'Sincronizada';
      case 'failed':
        return 'Sincronización fallida';
      case 'not_applicable':
        return 'No aplicable · Sin alerta de envío vinculada';
      case 'blocked':
        return 'Bloqueada · Vínculo con Tive sin confirmar';
      case 'read_only':
        return 'Solo lectura: no se envía a Tive';
    }
  };

  const opsStatusLabel = (): string => {
    if (ops === null) return '';
    if (ops.incident.status === 'resolved') return 'Resuelta';
    if (ops.incident.status === 'in_progress') {
      return ops.attendedBy === null ? 'En progreso' : `En progreso · ${ops.attendedBy.email}`;
    }
    return 'Abierta';
  };

  const eventLabel = (kind: string): string => {
    if (kind === 'observation_added') return 'Observación';
    if (kind === 'resolved') return 'Resuelta';
    if (kind === 'attended') return 'Atendida';
    if (kind === 'sync_requeued') return 'Sincronización reprogramada';
    return kind;
  };

  const eventText = (detail: unknown): string | null => {
    if (typeof detail !== 'object' || detail === null) return null;
    const text = (detail as Record<string, unknown>)['text'];
    const closing = (detail as Record<string, unknown>)['closingNotes'];
    if (typeof text === 'string' && text !== '') return text;
    if (typeof closing === 'string' && closing !== '') return closing;
    return null;
  };

  async function loadOps(): Promise<void> {
    if (session.user === null) {
      ops = null;
      return;
    }
    const current = ++opsRequestId;
    opsLoading = true;
    try {
      const next = await getOperations(id);
      if (current !== opsRequestId) return;
      ops = next;
    } catch (error) {
      if (current !== opsRequestId) return;
      // 401: el guardia de #9 abre el login; 404: carrera con el cierre.
      if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 404)) {
        ops = null;
      }
    } finally {
      if (current === opsRequestId) opsLoading = false;
    }
  }

  function handleActionError(error: unknown): void {
    if (error instanceof ApiError && error.status === 401) return; // El login modal ya avisa.
    if (error instanceof ApiError && error.status === 403) return; // El aviso de permisos ya se muestra.
    if (error instanceof ApiError && error.status === 409) {
      const current = (error.body as { status?: unknown } | null)?.status;
      actionError = `La incidencia cambió${typeof current === 'string' ? ` (estado: ${current})` : ''}. Datos actualizados; tus campos se conservan, reintenta.`;
      void refreshAll();
      return;
    }
    if (error instanceof ApiError && (error.status === 400 || error.code === 'invalid_request')) {
      actionError = 'Revisa los campos: resultado y notas de cierre son obligatorios.';
      return;
    }
    if (error instanceof ApiError && error.status === 503) {
      actionError = 'No se pudo guardar. Reintenta más tarde.';
      return;
    }
    actionError = 'Error inesperado. Reintenta.';
  }

  async function refreshAll(): Promise<void> {
    await load();
    await loadOps();
  }

  async function attend(): Promise<void> {
    if (busy || ops === null) return;
    busy = true;
    actionError = null;
    try {
      await postAttend(id, { expectedStatus: ops.incident.status, idempotencyKey: crypto.randomUUID() });
      await refreshAll();
    } catch (error) {
      handleActionError(error);
    } finally {
      busy = false;
    }
  }

  async function observe(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;
    busy = true;
    actionError = null;
    try {
      await postObservation(id, { text: obsText, idempotencyKey: crypto.randomUUID() });
      obsText = '';
      await refreshAll();
    } catch (error) {
      handleActionError(error);
    } finally {
      busy = false;
    }
  }

  async function requeue(): Promise<void> {
    if (busy || ops?.sync?.failedJobId === null || ops?.sync?.failedJobId === undefined) return;
    busy = true;
    actionError = null;
    try {
      await postRequeue(id, { failedOperationId: ops.sync.failedJobId, idempotencyKey: crypto.randomUUID() });
      await refreshAll();
    } catch (error) {
      handleActionError(error);
    } finally {
      busy = false;
    }
  }

  let chartEl: HTMLElement | null = $state(null);
  let chart: uPlot | null = null;
  let tooltipEl: HTMLElement | null = $state(null);

  /**
   * Carga el detalle. Si ya se muestra esta misma incidencia es un refresco
   * (R4–R8 de #21): la vista sigue en su sitio hasta que llega la respuesta y
   * las marcas del protocolo se concilian con las de ese momento. Si no, es
   * una carga inicial o un cambio de incidencia: estado de carga y sin marcas.
   */
  async function load(): Promise<void> {
    const current = ++requestId;
    const refreshing = detail()?.id === id;
    if (!refreshing) {
      view = { kind: 'loading' };
      checkedSteps = [];
      refreshFailed = false;
    }
    void getCatalog()
      .then((entries) => {
        if (current === requestId) catalog = entries;
      })
      .catch(() => {});
    try {
      const next = await getIncident(id);
      if (current !== requestId) return;
      let telemetry: Telemetry | null;
      try {
        telemetry = await getTelemetry(id);
      } catch (error) {
        if (current !== requestId) return;
        if (!(error instanceof ApiError && (error.code === 'not_found' || error.code === 'invalid_request')))
          throw error;
        telemetry = null;
      }
      if (current !== requestId) return;
      checkedSteps = refreshing
        ? reconcileProtocolMarks(detail()?.protocolSteps ?? [], checkedSteps, next.protocolSteps)
        : next.protocolSteps.map(() => false);
      view =
        telemetry === null
          ? { kind: 'error', detail: next, telemetry: null }
          : { kind: 'ready', detail: next, telemetry };
      refreshFailed = false;
    } catch (error) {
      if (current !== requestId) return;
      if (error instanceof ApiError && error.code === 'not_found') {
        view = { kind: 'notfound' };
        refreshFailed = false;
      } else if (refreshing) {
        refreshFailed = true;
      } else {
        view = { kind: 'error', detail: null, telemetry: null };
      }
    }
  }

  $effect(() => {
    const currentId = id;
    const token = reloadToken;
    if (currentId !== seen.id || token !== seen.token) {
      seen = { id: currentId, token };
      void load();
      void loadOps();
    }
  });

  // Al iniciar o cerrar sesión se muestra u oculta la operativa sin recargar la página.
  $effect(() => {
    if (session.user === null) {
      opsRequestId += 1;
      opsLoading = false;
      ops = null;
    } else {
      void loadOps();
    }
  });

  function retry(): void {
    void load();
  }

  // Atajos de la consola (R7): `A` atiende y `C` abre el cierre guiado.
  // Si la vista se está recargando (SSE) el primer intento puede fallar;
  // se reintenta en los próximos frames para no perder la pulsación.
  function tryAttend(): boolean {
    if (session.user === null || busy || ops === null || ops.incident.status !== 'open') return false;
    void attend();
    return true;
  }

  function onConsoleAttend(): void {
    if (tryAttend()) return;
    let attempts = 0;
    const retry = (): void => {
      attempts += 1;
      if (tryAttend() || attempts >= 30) return;
      requestAnimationFrame(retry);
    };
    requestAnimationFrame(retry);
  }

  function tryOpenResolve(): boolean {
    const current = detail();
    const status = ops?.incident.status;
    if (
      session.user === null ||
      busy ||
      current === null ||
      resolveButton === undefined ||
      (status !== 'open' && status !== 'in_progress')
    )
      return false;
    resolveButton.focus({ preventScroll: true });
    guidedIncident = { ...current, status };
    guidedOpen = true;
    return true;
  }

  let resolveFrame = 0;
  function onConsoleResolve(): void {
    if (guidedOpen || session.user === null) return;
    cancelAnimationFrame(resolveFrame);
    if (tryOpenResolve()) return;
    let attempts = 0;
    const retry = (): void => {
      attempts += 1;
      if (session.user === null || tryOpenResolve() || attempts >= 30) return;
      resolveFrame = requestAnimationFrame(retry);
    };
    resolveFrame = requestAnimationFrame(retry);
  }

  onMount(() => {
    window.addEventListener('ui-console:attend', onConsoleAttend);
    window.addEventListener('ui-console:open-resolve', onConsoleResolve);
    return () => {
      window.removeEventListener('ui-console:attend', onConsoleAttend);
      window.removeEventListener('ui-console:open-resolve', onConsoleResolve);
      cancelAnimationFrame(resolveFrame);
    };
  });

  const telemetry = (): Telemetry | null =>
    view.kind === 'ready' ? view.telemetry : view.kind === 'error' ? view.telemetry : null;
  const detail = (): IncidentDetail | null =>
    view.kind === 'ready' ? view.detail : view.kind === 'error' ? view.detail : null;

  /** Nombre legible del tipo de alerta según el catálogo (#12). */
  const typeLabel = (alertType: string | null): string => {
    if (alertType === null) return 'Sin tipo';
    return catalog.find((e) => e.alertType === alertType)?.label ?? alertType;
  };

  /** Duración `H h MM m` (o `M:SS` bajo la hora) y nota de meta. */
  const ageParts = (minutes: number | null, target: number | null): { value: string; note: string; late: boolean } => {
    if (minutes === null) return { value: '—', note: 'Sin datos', late: false };
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const value = h > 0 ? `${h} h ${String(m).padStart(2, '0')} m` : `${m}:00`;
    if (target === null) return { value, note: 'Sin meta definida', late: false };
    const late = minutes > target;
    return {
      value,
      note: late ? `Excede la meta de atención [${target} min]` : `Dentro de la meta [${target} min]`,
      late,
    };
  };

  const availableSensors = (): Array<{ key: Sensor; label: string; unit: string }> => {
    const points = telemetry()?.points ?? [];
    return SENSORS.filter((s) => s.key === 'temperatureCelsius' || points.some((p) => p[s.key] !== null));
  };

  const lastReading = (): { value: number; entryTime: string; unit: string } | null => {
    const points = telemetry()?.points ?? [];
    const current = SENSORS.find((s) => s.key === sensor) ?? SENSORS[0];
    if (current === undefined) return null;
    for (let i = points.length - 1; i >= 0; i -= 1) {
      const value = points[i]?.[current.key];
      if (typeof value === 'number') return { value, entryTime: points[i]?.entryTime ?? '', unit: current.unit };
    }
    return null;
  };

  /** Minutos desde la apertura para la tarjeta «Tiempo sin cerrar». */
  const ageMinutes = (): number | null => {
    const d = detail();
    if (d === null) return null;
    return Math.max(0, Math.floor((Date.now() - Date.parse(d.openedAt)) / 60000));
  };

  const eventDot = (kind: string): string => {
    if (kind === 'resolved') return 'ev-dot-ok';
    if (kind === 'attended') return 'ev-dot-rel';
    if (kind === 'observation_added') return 'ev-dot-line';
    return 'ev-dot-muted';
  };

  $effect(() => {
    const points = telemetry()?.points ?? [];
    const el = chartEl;
    if (chart !== null) {
      chart.destroy();
      chart = null;
    }
    if (el === null || points.length === 0) return;
    const current = SENSORS.find((s) => s.key === sensor) ?? SENSORS[0];
    if (current === undefined) return;
    const xs = points.map((p) => Date.parse(p.entryTime) / 1000);
    const ys = points.map((p) => p[current.key]);
    // Ticks explícitos desde los datos (máximo 6): con un solo punto el
    // rango degenerado de uPlot repetía etiquetas idénticas.
    const tickCount = Math.min(points.length, 6);
    const tickVals =
      tickCount <= 1
        ? [xs[0] as number]
        : Array.from(
            { length: tickCount },
            (_, i) => xs[Math.round((i * (xs.length - 1)) / (tickCount - 1))] as number,
          );
    const tooltip = tooltipEl;
    // El canvas no resuelve var(--*): los colores se leen de los tokens en cada dibujo y se
    // vuelven a pintar al cambiar el tema, como en Analítica (#25 R1, R3).
    const muted = () => themeColor('--muted');
    const hairline = () => themeColor('--line');
    const tooltipPlugin = (): uPlot.Plugin => ({
      hooks: {
        setCursor: (u) => {
          const idx = u.cursor.idx;
          if (tooltip === null || idx === null || idx === undefined) return;
          const point = points[idx];
          tooltip.textContent =
            point === undefined
              ? ''
              : `${formatMxDateTime(point.entryTime)} · ${point[current.key] === null ? 'sin dato' : `${point[current.key]} ${current.unit}`}`;
        },
      },
    });
    chart = new uPlot(
      {
        width: Math.max(el.clientWidth, 280),
        height: 220,
        series: [
          {},
          {
            label: `${current.label} (${current.unit})`,
            stroke: () => themeColor('--chart-line'),
            spanGaps: false,
            points: { show: false },
          },
        ],
        axes: [
          {
            stroke: muted,
            grid: { stroke: hairline, width: 1 },
            splits: () => tickVals,
            values: (_u, ticks) =>
              ticks.map((t) => formatMxDateTime(new Date(Number(t) * 1000).toISOString()).slice(11, 16)),
          },
          {
            stroke: muted,
            grid: { stroke: hairline, width: 1 },
            values: (_u, ticks) => ticks.map(String),
          },
        ],
        plugins: [tooltipPlugin()],
      },
      [xs, ys],
      el,
    );
    const stopTheme = onThemeChange(() => chart?.redraw());
    // La columna del detalle cambia de ancho con el layout y con el tamaño de letra: la gráfica la sigue.
    const resize = new ResizeObserver(() => {
      const width = Math.max(el.clientWidth, 280);
      if (chart !== null && chart.width !== width) chart.setSize({ width, height: 220 });
    });
    resize.observe(el);
    return () => {
      resize.disconnect();
      stopTheme();
      chart?.destroy();
      chart = null;
    };
  });
</script>

<section aria-label="Detalle de la incidencia" bind:this={detailFocus} tabindex="-1">
  <button class="btn back-btn" onclick={onBack}>Volver al listado</button>

  {#if view.kind === 'loading'}
    <!-- Reserva el alto de la pantalla mientras carga, para que lo que va debajo no salte al llegar (R34). -->
    <p class="det-loading">Cargando…</p>
  {:else if view.kind === 'notfound'}
    <p>Incidencia no encontrada</p>
  {:else if view.kind === 'error' && detail() === null}
    <p>No se pudo cargar · Reintentar</p>
    <button onclick={retry}>Reintentar</button>
  {:else}
    {@const d = detail()}
    {#if d !== null}
      {@const lastCard = lastReading()}
      {@const age = ageMinutes()}
      {#if refreshFailed}
        <div class="refresh-failed" role="status">
          <span>No se pudo actualizar el detalle. Se muestran los últimos datos recibidos.</span>
          <button type="button" class="btn" onclick={retry}>Reintentar</button>
        </div>
      {/if}
      <div class="det-head">
        <div class="det-title">
          <span class="det-top">
            {#if d.severity !== null}
              <span class="sev" data-severity={d.severity}>{severityLabel(d.severity)}</span>
            {/if}
            <span class="mono det-id">ID {d.id}</span>
            <span class={ops?.attendedBy !== null && ops?.attendedBy !== undefined ? 'own-taken' : 'own-free'}
              >· {ops !== null ? opsStatusLabel() : statusLabel(d)}</span
            >
          </span>
          <h2 id="detTitle" class="det-event">{typeLabel(d.alertType)}</h2>
          <span class="det-sub"
            >{d.deviceId} · Envío {d.shipmentId ?? '—'} · Recibida {formatMxDateTime(d.openedAt)}</span
          >
        </div>
        <div class="det-actions">
          {#if session.user !== null && ops !== null && ops.incident.status === 'open'}
            <button type="button" class="attend-btn" disabled={busy} onclick={() => void attend()}
              >Atender <kbd aria-hidden="true">A</kbd></button
            >
          {/if}
          {#if session.user !== null}
            <button
              type="button"
              class="btn resolve-btn"
              title="Consulta en vivo a la API de Tive"
              disabled={liveBusy}
              onclick={() => {
                liveToken += 1;
              }}>Consultar en Tive</button
            >
          {/if}
          {#if session.user !== null && ops !== null && (ops.incident.status === 'open' || ops.incident.status === 'in_progress')}
            <button type="button" class="btn resolve-btn" bind:this={resolveButton} onclick={onConsoleResolve}
              >Resolver incidencia <kbd aria-hidden="true">C</kbd></button
            >
          {:else if session.user === null}
            <span class="det-notice">Inicia sesión para atender o resolver.</span>
          {/if}
        </div>
      </div>
      <h2 class="mono sr">{d.id}</h2>
      {@const ageInfo = ageParts(age, d.responseTargetMinutes)}
      <div class="cards">
        <div class="card">
          <span>Lectura de la alerta</span>
          <strong class="mono card-valor"
            >{lastCard === null ? 'sin dato' : `${lastCard.value} ${lastCard.unit}`}</strong
          >
          {#if lastCard !== null}<span class="mono card-note" title={lastCard.entryTime}
              >{formatMxDateTime(lastCard.entryTime)}</span
            >{/if}
        </div>
        <div class="card">
          <span>Tiempo sin cerrar</span>
          <strong class="mono card-valor card-num" class:age-late={ageInfo.late} class:age-ok={!ageInfo.late}
            >{ageInfo.value}</strong
          >
          <span class="card-note">{ageInfo.note}</span>
        </div>
        <div class="card">
          <span>Estado en Tive</span>
          {#if ops?.sync?.state === 'read_only'}
            <span class="card-note">Solo lectura: no se envía a Tive</span>
          {:else}
            <strong class="mono card-valor"
              >{ops?.sync === null || ops?.sync === undefined
                ? '—'
                : (syncLabel(ops.sync).split(' ·')[0] ?? '—')}</strong
            >
          {/if}
          <span class="card-note">Tipo: {typeLabel(d.alertType)}</span>
        </div>
      </div>
      {#if session.user !== null}
        <TiveLivePanel incidentId={d.id} actorId={session.user.id} consultToken={liveToken} onBusy={handleLiveBusy} />
      {:else}
        <p class="det-notice">Inicia sesión para consultar Tive.</p>
      {/if}
      {@const loc = telemetry()?.location ?? null}
      <div class="panel ubic-card">
        <span class="ubic-label">Ubicación</span>
        {#if loc === null}
          <span class="ubic-value">Sin datos de ubicación</span>
        {:else if loc.address !== null}
          <span class="ubic-value">{loc.address}</span>
        {:else}
          <!-- #24 R16: sin dirección, las coordenadas con la precisión recibida (0 incluido). -->
          <span class="ubic-value">{`${loc.latitude}, ${loc.longitude}`}</span>
        {/if}
      </div>
      <div class="duo">
        {#if d.protocolSteps.length > 0}
          {@const doneCount = checkedSteps.filter(Boolean).length}
          <section aria-label="Protocolo" class="panel duo-card">
            <div class="duo-head">
              <h3>Protocolo · {typeLabel(d.alertType)}</h3>
              <span class="mono duo-count">{doneCount} de {d.protocolSteps.length} pasos</span>
            </div>
            {#if d.responseTargetMinutes !== null}<p class="duo-meta">Meta de atención: {d.responseTargetMinutes} min</p
              >{/if}
            <div class="proto-bar" aria-hidden="true"
              ><div style={`width: ${(100 * doneCount) / d.protocolSteps.length}%`}></div></div
            >
            <ul class="checklist">
              {#each d.protocolSteps as step, i}
                <li class:done={checkedSteps[i] ?? false}>
                  <label
                    ><input
                      type="checkbox"
                      checked={checkedSteps[i] ?? false}
                      onchange={() => {
                        checkedSteps[i] = !(checkedSteps[i] ?? false);
                      }}
                    />
                    {step}</label
                  >
                </li>
              {/each}
            </ul>
          </section>
        {/if}
        <section aria-label="Observaciones del operador" class="panel duo-card">
          <h3>Observaciones del operador</h3>
          {#if session.user === null}
            <p>Las observaciones requieren iniciar sesión.</p>
          {:else}
            <form onsubmit={observe}>
              <h4>Añadir observación</h4>
              <label
                >Observación <textarea
                  bind:value={obsText}
                  rows="2"
                  placeholder="Qué verificaste, con quién hablaste y qué acordaron…"></textarea></label
              >
              <button type="submit" disabled={busy}>Añadir observación</button>
            </form>
          {/if}
        </section>
      </div>
      {#if session.user !== null}
        <section aria-label="Acciones operativas" class="panel ops-card">
          <h3>Operativa</h3>
          {#if opsLoading && ops === null}
            <p>Cargando operativa…</p>
          {:else if ops !== null}
            {#if ops.sync !== null}
              {#if ops.sync.state === 'read_only'}
                <p><span class="sync-readonly">Solo lectura: no se envía a Tive</span></p>
              {:else}
                <p>
                  Sincronización: {syncLabel(
                    ops.sync,
                  )}{#if ops.sync.state === 'retrying' && ops.sync.nextAttemptAt !== null}
                    · próximo intento <span class="mono" title={ops.sync.nextAttemptAt}
                      >{formatMxDateTime(ops.sync.nextAttemptAt)}</span
                    >{/if}{#if ops.sync.state === 'failed' && ops.sync.reasonCode !== null}
                    · motivo <span class="mono">{ops.sync.reasonCode}</span>{/if}
                </p>
              {/if}
              {#if ops.sync.state === 'failed' && session.user.role === 'admin' && ops.sync.failedJobId !== null}
                <button disabled={busy} onclick={requeue}>Reprogramar sincronización</button>
              {/if}
            {/if}
            {#if ops.events.length > 0}
              <h4>Bitácora operativa</h4>
              <ul class="timeline">
                {#each ops.events as event}
                  <li>
                    <span aria-hidden="true" class={`tl-dot ${eventDot(event.kind)}`}></span>
                    <span>
                      {eventLabel(event.kind)}
                      {#if event.actor !== null}
                        · {event.actor.email}{/if}
                      · <span class="mono" title={event.occurredAt}>{formatMxDateTime(event.occurredAt)}</span>
                      {#if eventText(event.detail) !== null}
                        · {eventText(event.detail)}{/if}
                    </span>
                  </li>
                {/each}
              </ul>
            {/if}
          {:else}
            <p>No se pudo cargar la operativa · <button onclick={() => void loadOps()}>Reintentar</button></p>
          {/if}
          {#if actionError !== null}<p role="alert">{actionError}</p>{/if}
        </section>
      {/if}

      {@const t = telemetry()}
      <section aria-label="Lecturas" class="panel lect-card">
        <h3>Lecturas</h3>
        {#if t === null}
          <p>No se pudo cargar · Reintentar</p>
          <button onclick={retry}>Reintentar</button>
        {:else}
          {#if t.truncated}<p>Mostrando las 1000 lecturas más recientes del rango.</p>{/if}

          {#if t.points.length === 0}
            <p>Sin datos para este sensor</p>
          {:else}
            <div role="group" aria-label="Elegir sensor" class="segmented">
              {#each availableSensors() as option}
                <button
                  aria-pressed={sensor === option.key}
                  onclick={() => {
                    sensor = option.key;
                  }}>{option.label}</button
                >
              {/each}
            </div>
            {@const last = lastReading()}
            {#if last === null}
              <p>Sin datos para este sensor</p>
            {:else}
              <p class="mono">Última lectura: {last.value} {last.unit} · {formatMxDateTime(last.entryTime)}</p>
            {/if}
            <div bind:this={chartEl} class="lect-chart" role="img" aria-label="Gráfica de temperatura"></div>
            <div bind:this={tooltipEl} class="mono" aria-live="polite"></div>
          {/if}
        {/if}
      </section>
    {/if}
  {/if}
</section>

{#if guidedIncident !== null}
  {@const liveStatus = ops?.incident.id === guidedIncident.id ? ops?.incident.status : undefined}
  <GuidedCloseDialog
    open={guidedOpen}
    incident={{
      ...guidedIncident,
      status:
        liveStatus === 'open' || liveStatus === 'in_progress' || liveStatus === 'resolved'
          ? liveStatus
          : guidedIncident.status,
    }}
    actor={session.user}
    initialChecked={checkedSteps}
    focusFallback={() => detailFocus ?? null}
    onClose={() => {
      guidedOpen = false;
    }}
    onResolved={() => {
      void refreshAll();
    }}
    onConflict={refreshAll}
  />
{/if}

<style>
  section[aria-label='Detalle de la incidencia'] {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .det-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 12px 20px;
  }
  .det-title {
    flex: 1 1 320px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .det-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 0.75rem;
  }
  .det-id {
    color: var(--muted);
    font-size: 0.75rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .det-event {
    margin: 0;
    font-size: 1.5rem;
    line-height: 1.75rem;
    font-weight: 600;
    letter-spacing: -0.01em;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .det-sub {
    font-size: 0.8125rem;
    color: var(--muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .det-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }
  .resolve-btn {
    min-height: 44px;
    padding: 0 14px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 500;
    transition:
      background-color var(--motion-hover) ease-out,
      border-color var(--motion-hover) ease-out;
  }
  .resolve-btn:hover {
    background: var(--hover);
  }
  .attend-btn {
    min-height: 44px;
    padding: 0 16px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--accent);
    color: var(--on-accent, #ffffff);
    font: inherit;
    cursor: pointer;
    transition: opacity var(--motion-hover) ease-out;
  }
  .attend-btn:hover {
    opacity: 0.9;
  }
  .attend-btn:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .attend-btn kbd {
    border-color: currentColor;
    color: var(--on-accent, #ffffff);
    opacity: 0.9;
  }
  .det-notice {
    font-size: 0.8125rem;
    color: var(--muted);
    max-width: 260px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .back-btn {
    align-self: flex-start;
    min-height: 44px;
    min-width: 44px;
    padding: 0 12px;
    transition: background-color var(--motion-hover) ease-out;
  }
  .back-btn:hover {
    background: var(--hover);
  }
  /* Aviso no bloqueante de un refresco fallido (R7 de #21), con tokens existentes. */
  .refresh-failed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 8px 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius-field);
    background: var(--panel2);
    font-size: 0.8125rem;
    line-height: 1.125rem;
    overflow-wrap: anywhere;
  }
  .refresh-failed button {
    min-height: 44px;
    min-width: 44px;
    padding: 0 12px;
  }
  .refresh-failed button:hover {
    background: var(--hover);
  }
  .cards {
    display: flex;
    flex-wrap: nowrap;
    gap: 12px;
  }
  @media (max-width: 1400px) {
    .cards {
      flex-wrap: wrap;
    }
  }
  .card {
    flex: 1 1 220px;
    min-width: 0;
    padding: 12px 14px;
    border-radius: var(--radius-panel);
    background: var(--panel2);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .ubic-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 16px;
    border-radius: var(--radius-panel);
    border: 1px solid var(--line);
  }
  .ubic-label {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .ubic-value {
    font-weight: 500;
  }
  .duo {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    align-items: start;
  }
  @media (max-width: 900px) {
    .duo {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .duo-card {
    min-width: 0;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .duo-card h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .duo-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .duo-head h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .duo-count {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .duo-meta {
    margin: 0;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .duo-card form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .duo-card form h4 {
    margin: 0;
    font-size: 0.875rem;
  }
  .duo-card form label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 0.8125rem;
  }
  .duo-card textarea {
    resize: vertical;
    width: 100%;
    box-sizing: border-box;
    min-height: 112px;
    padding: 10px 12px;
    border-radius: var(--radius-field);
    border: 1px solid var(--line2);
    background: var(--panel2);
    color: var(--text);
    font: inherit;
    font-size: 0.8125rem;
  }
  .duo-card form button[type='submit'] {
    align-self: flex-start;
    min-height: 44px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--accent);
    color: var(--on-accent, #ffffff);
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity var(--motion-hover) ease-out;
  }
  .duo-card form button[type='submit']:hover {
    opacity: 0.9;
  }
  .duo-card form button[type='submit']:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .lect-card {
    min-width: 0;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .lect-card h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .ops-card {
    min-width: 0;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .ops-card h3,
  .ops-card h4 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .ops-card p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .ops-card button {
    min-height: 44px;
    min-width: 44px;
    transition: background-color var(--motion-hover) ease-out;
  }
  .ops-card button:hover {
    background: var(--hover);
  }
  .sync-readonly {
    color: var(--muted);
  }
  /* Punto E: el dl heredado con etiquetas legibles, no valores crudos. */
  .card-valor {
    font-size: 1.75rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--text);
  }
  .card-note {
    font-size: 0.75rem;
    color: var(--muted);
  }
  /* Punto I: el valor nunca se parte en dos líneas. */
  .card-num {
    white-space: nowrap;
  }
  .proto-bar {
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--line);
    overflow: hidden;
  }
  .proto-bar > div {
    height: 4px;
    background: var(--accent);
  }
  .checklist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .checklist li.done {
    color: var(--muted);
    text-decoration: line-through;
  }
  .timeline {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .timeline li {
    display: flex;
    gap: 12px;
    padding-bottom: 12px;
  }
  .timeline li:last-child {
    padding-bottom: 0;
  }
  .tl-dot {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    margin-top: 5px;
    border-radius: 50%;
  }
  .ev-dot-ok {
    background: var(--ok);
  }
  .ev-dot-rel {
    background: var(--rel);
  }
  .ev-dot-line {
    background: var(--line2);
  }
  .ev-dot-muted {
    background: var(--muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .resolve-btn,
    .attend-btn,
    .duo-card form button[type='submit'],
    .ops-card button,
    .lect-card button,
    .back-btn {
      transition: none;
    }
  }
  .det-loading {
    min-height: 100dvh;
    margin: 0;
  }
  /* El lienzo se recorta a su columna hasta que el ResizeObserver lo ajusta: nunca desborda la página. */
  .lect-chart {
    min-width: 0;
    overflow: hidden;
  }
</style>
