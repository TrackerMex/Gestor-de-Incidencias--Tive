<script lang="ts">
  import L from 'leaflet';
  import uPlot from 'uplot';
  import 'leaflet/dist/leaflet.css';
  import 'uplot/dist/uPlot.min.css';
  import { ApiError, getIncident, getTelemetry } from '../lib/api.ts';
  import { MX_LABEL, formatMxDateTime } from '../lib/format-mx.ts';
  import { severityLabel, statusLabel, type IncidentDetail, type Telemetry } from '../lib/types.ts';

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
  let seen = $state({ id: '', token: -1 });

  let mapEl: HTMLElement | null = $state(null);
  let map: L.Map | null = null;
  let chartEl: HTMLElement | null = $state(null);
  let chart: uPlot | null = null;
  let tooltipEl: HTMLElement | null = $state(null);

  async function load(): Promise<void> {
    const current = ++requestId;
    view = { kind: 'loading' };
    try {
      const detail = await getIncident(id);
      if (current !== requestId) return;
      let telemetry: Telemetry;
      try {
        telemetry = await getTelemetry(id);
      } catch (error) {
        if (current !== requestId) return;
        if (error instanceof ApiError && (error.code === 'not_found' || error.code === 'invalid_request')) {
          view = { kind: 'error', detail, telemetry: null };
          return;
        }
        throw error;
      }
      if (current !== requestId) return;
      view = { kind: 'ready', detail, telemetry };
      checkedSteps = detail.protocolSteps.map(() => false);
    } catch (error) {
      if (current !== requestId) return;
      if (error instanceof ApiError && error.code === 'not_found') view = { kind: 'notfound' };
      else view = { kind: 'error', detail: null, telemetry: null };
    }
  }

  $effect(() => {
    const currentId = id;
    const token = reloadToken;
    if (currentId !== seen.id || token !== seen.token) {
      seen = { id: currentId, token };
      void load();
    }
  });

  function retry(): void {
    void load();
  }

  const telemetry = (): Telemetry | null => (view.kind === 'ready' ? view.telemetry : view.kind === 'error' ? view.telemetry : null);
  const detail = (): IncidentDetail | null =>
    view.kind === 'ready' ? view.detail : view.kind === 'error' ? view.detail : null;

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

  // Mapa Leaflet con teselas OSM y atribución visible; el marcador usa las coordenadas exactas.
  $effect(() => {
    const location = telemetry()?.location;
    const el = mapEl;
    if (map !== null) {
      map.remove();
      map = null;
    }
    if (el === null || location === null || location === undefined) return;
    const instance = L.map(el).setView([location.latitude, location.longitude], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(instance);
    L.circleMarker([location.latitude, location.longitude], { radius: 8 }).addTo(instance);
    map = instance;
    return () => {
      instance.remove();
      if (map === instance) map = null;
    };
  });

  // Gráfica uPlot: nulos como huecos, ceros conservados, eje en Hora de México.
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
    const tooltip = tooltipEl;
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
            stroke: '#2563eb',
            spanGaps: false,
            points: { show: false },
          },
        ],
        axes: [
          {},
          {
            values: (_u, ticks) => ticks.map((t) => formatMxDateTime(new Date(Number(t) * 1000).toISOString())),
          },
        ],
        plugins: [tooltipPlugin()],
      },
      [xs, ys],
      el,
    );
    return () => {
      chart?.destroy();
      chart = null;
    };
  });
</script>

<section aria-label="Detalle de la incidencia">
  <button onclick={onBack}>Volver al listado</button>

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'notfound'}
    <p>Incidencia no encontrada</p>
  {:else if view.kind === 'error' && detail() === null}
    <p>No se pudo cargar · Reintentar</p>
    <button onclick={retry}>Reintentar</button>
  {:else}
    {@const d = detail()}
    {#if d !== null}
      <h2 class="mono">{d.id}</h2>
      <p>{statusLabel(d)} · {MX_LABEL}</p>
      {#if d.severity !== null}
        <p>Severidad: {severityLabel(d.severity)}{#if d.catalogPending} · Pendiente de revisión{/if}</p>
      {/if}
      {#if d.protocolSteps.length > 0}
        <h3>Protocolo sugerido</h3>
        {#if d.responseTargetMinutes !== null}<p>Meta de atención: {d.responseTargetMinutes} min</p>{/if}
        <ul>
          {#each d.protocolSteps as step, i}
            <li>
              <label><input type="checkbox" checked={checkedSteps[i] ?? false} onchange={() => { checkedSteps[i] = !(checkedSteps[i] ?? false); }} /> {step}</label>
            </li>
          {/each}
        </ul>
      {/if}
      <dl>
        <div><dt>Estado</dt><dd>{d.status}</dd></div>
        <div><dt>Apertura</dt><dd class="mono" title={d.openedAt}>{formatMxDateTime(d.openedAt)}</dd></div>
        {#if d.closedAt !== null}
          <div><dt>Cierre de la condición</dt><dd class="mono" title={d.closedAt}>{formatMxDateTime(d.closedAt)}</dd></div>
        {/if}
        <div><dt>Dispositivo</dt><dd class="mono">{d.deviceId}</dd></div>
        {#if d.shipmentId !== null}<div><dt>Envío</dt><dd class="mono">{d.shipmentId}</dd></div>{/if}
        {#if d.alertId !== null}<div><dt>Alerta</dt><dd class="mono">{d.alertId}</dd></div>{/if}
        {#if d.alertType !== null}<div><dt>Tipo</dt><dd>{d.alertType}</dd></div>{/if}
      </dl>
      {#if d.alerts.length > 0}
        <h3>Fases de la alerta</h3>
        <ul>
          {#each d.alerts as phase}
            <li>
              {phase.isClosed ? 'Cierre' : 'Apertura'} ·
              {phase.alertType ?? 'sin tipo'} ·
              <span class="mono">{phase.occurredAt === null ? 'sin fecha' : formatMxDateTime(phase.occurredAt)}</span>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}

    {@const t = telemetry()}
    {#if t === null}
      <p>No se pudo cargar · Reintentar</p>
      <button onclick={retry}>Reintentar</button>
    {:else}
      {#if t.truncated}<p>Mostrando las 1000 lecturas más recientes del rango.</p>{/if}
      {#if t.location === null}
        <p>Ubicación no disponible</p>
      {:else}
        <p class="mono">
          Ubicación: {t.location.latitude}, {t.location.longitude}
          {#if t.location.address !== null}· {t.location.address}{/if}
          · <span title={t.location.entryTime}>{formatMxDateTime(t.location.entryTime)}</span>
        </p>
        <div bind:this={mapEl} style="height: 240px;" role="img" aria-label="Mapa de la ubicación" data-lat={t.location.latitude} data-lng={t.location.longitude}></div>
      {/if}

      {#if t.points.length === 0}
        <p>Sin datos para este sensor</p>
      {:else}
        <div role="group" aria-label="Elegir sensor">
          {#each availableSensors() as option}
            <button aria-pressed={sensor === option.key} onclick={() => { sensor = option.key; }}>{option.label}</button>
          {/each}
        </div>
        {@const last = lastReading()}
        {#if last === null}
          <p>Sin datos para este sensor</p>
        {:else}
          <p class="mono">Última lectura: {last.value} {last.unit} · {formatMxDateTime(last.entryTime)}</p>
        {/if}
        <div bind:this={chartEl} role="img" aria-label="Gráfica de temperatura"></div>
        <div bind:this={tooltipEl} class="mono" aria-live="polite"></div>
      {/if}
    {/if}
  {/if}
</section>
