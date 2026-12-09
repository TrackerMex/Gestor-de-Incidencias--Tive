<script lang="ts">
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';
  import { getAnalytics, type AnalyticsSummary } from '@/lib/api.ts';
  import { MX_LABEL, formatMxDate, formatMxDateTime, mxDayEndUtc, mxDayStartUtc } from '@/lib/format-mx.ts';

  type View = { kind: 'loading' } | { kind: 'ready'; summary: AnalyticsSummary } | { kind: 'error' };

  let view: View = $state({ kind: 'loading' });
  let requestId = 0;

  let period: 'today' | '7d' | '30d' | 'custom' = $state('7d');
  let fromDay = $state('');
  let toDay = $state('');

  let chartEl: HTMLElement | null = $state(null);

  const PERIODS: Array<['today' | '7d' | '30d', string]> = [
    ['today', 'Hoy'],
    ['7d', '7 días'],
    ['30d', '30 días'],
  ];

  function params(): URLSearchParams {
    const query = new URLSearchParams();
    if (period === 'custom') {
      if (fromDay !== '') query.set('from', mxDayStartUtc(fromDay));
      if (toDay !== '') query.set('to', mxDayEndUtc(toDay));
    } else {
      query.set('period', period);
    }
    return query;
  }

  function validCustom(): boolean {
    return fromDay !== '' && toDay !== '' && fromDay <= toDay;
  }

  async function load(): Promise<void> {
    if (period === 'custom' && !validCustom()) return;
    const id = ++requestId;
    view = { kind: 'loading' };
    try {
      const summary = await getAnalytics(params());
      if (id !== requestId) return;
      view = { kind: 'ready', summary };
    } catch {
      if (id !== requestId) return;
      view = { kind: 'error' };
    }
  }

  function choose(next: 'today' | '7d' | '30d'): void {
    period = next;
    void load();
  }

  function applyCustom(event: SubmitEvent): void {
    event.preventDefault();
    period = 'custom';
    void load();
  }

  function retry(): void {
    void load();
  }

  const chartTime = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const chartDate = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  $effect(() => {
    const el = chartEl;
    if (el === null || view.kind !== 'ready' || view.summary.hourly.length === 0) return;
    const hourly = view.summary.hourly;
    const timestamps = hourly.map((bucket) => Date.parse(bucket.hour) / 1000);
    const axisTime = (timestamps.at(-1) ?? 0) - (timestamps[0] ?? 0) < 86400 ? chartTime : chartDate;
    const palette = () => getComputedStyle(el);
    const chart = new uPlot(
      {
        width: Math.max(el.clientWidth, 1),
        height: 216,
        tzDate: (timestamp) => uPlot.tzDate(new Date(timestamp * 1000), 'America/Mexico_City'),
        series: [
          {
            label: 'Hora (MX)',
            value: (_plot, value) => (value == null ? '—' : formatMxDateTime(new Date(value * 1000).toISOString())),
          },
          { label: 'Incidencias', stroke: () => palette().getPropertyValue('--accent'), points: { show: false } },
        ],
        axes: [
          {
            stroke: () => palette().getPropertyValue('--muted'),
            values: (_plot, ticks) => ticks.map((tick) => axisTime.format(tick * 1000)),
            space: 84,
          },
          { label: 'Incidencias', stroke: () => palette().getPropertyValue('--muted') },
        ],
      },
      [timestamps, hourly.map((bucket) => bucket.count)],
      el,
    );
    const resize = new ResizeObserver(() => {
      if (el.clientWidth > 0 && chart.width !== el.clientWidth) {
        chart.setSize({ width: el.clientWidth, height: 216 });
      }
    });
    const theme = new MutationObserver(() => chart.redraw());
    resize.observe(el);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      resize.disconnect();
      theme.disconnect();
      chart.destroy();
    };
  });

  void load();
</script>

<section aria-label="Analítica">
  <div class="an-head">
    <h1>Analítica de incidencias</h1>
    <span class="mono an-range" data-testid="rango"
      >{#if view.kind === 'ready'}{formatMxDate(view.summary.from)} – {formatMxDate(view.summary.to)} · hora de México{/if}</span
    >
  </div>

  <div class="an-controls">
    <div role="group" aria-label="Periodo" class="periodo">
      {#each PERIODS as [value, label]}
        <button class="chip pill" aria-pressed={period === value} onclick={() => choose(value)}>
          {label}
        </button>
      {/each}
    </div>

    <form aria-label="Rango libre" onsubmit={applyCustom}>
      <label>Desde (MX) <input type="date" name="fromDay" bind:value={fromDay} /></label>
      <label>Hasta (MX) <input type="date" name="toDay" bind:value={toDay} /></label>
      <button type="submit" disabled={!validCustom()}>Aplicar rango</button>
    </form>
  </div>

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'error'}
    <p>No se pudo cargar · <button onclick={retry}>Reintentar</button></p>
  {:else}
    <div class="an-kpis" role="list" aria-label="KPIs">
      <div class="an-kpi" role="listitem"
        ><span class="an-kpi-top">Total: <strong class="mono an-kpi-valor">{view.summary.totalIncidents}</strong></span
        ><span class="kpi-nota">Incidencias en el periodo</span></div
      >
      <div class="an-kpi" role="listitem"
        ><span class="an-kpi-top"
          >Tiempo medio de atención: {#if view.summary.meanAttentionMinutes === null}<span class="an-kpi-nodata"
              >sin datos</span
            >{:else}<strong class="mono an-kpi-valor">{view.summary.meanAttentionMinutes} min</strong>{/if}</span
        ><span class="kpi-nota">Meta: 5 min</span></div
      >
      <div class="an-kpi" role="listitem"
        ><span class="an-kpi-top"
          >Tasa dentro de meta: {#if view.summary.attentionRateWithinTarget === null}<span class="an-kpi-nodata"
              >sin datos</span
            >{:else}<strong class="mono an-kpi-valor">{view.summary.attentionRateWithinTarget} %</strong>{/if}</span
        ><span class="kpi-nota">Resueltas dentro de la meta</span></div
      >
      <div class="an-kpi" role="listitem"
        ><span class="an-kpi-top"
          >Dispositivos reincidentes: <strong class="mono an-kpi-valor">{view.summary.repeatDeviceCount}</strong></span
        ><span class="kpi-nota">3 o más del mismo tipo</span></div
      >
      <div class="an-kpi" role="listitem">
        <span class="an-kpi-top"
          >Dispositivos monitoreados: <strong class="mono an-kpi-valor">{view.summary.monitoredDeviceCount}</strong
          ></span
        >
      </div>
      <div class="an-kpi" role="listitem">
        <span class="an-kpi-top"
          >Con incidencias: <strong class="mono an-kpi-valor">{view.summary.devicesWithIncidentsCount}</strong></span
        >
      </div>
      <div class="an-kpi" role="listitem">
        <span class="an-kpi-top"
          >Sin incidencias: <strong class="mono an-kpi-valor">{view.summary.devicesWithoutIncidentsCount}</strong></span
        >
      </div>
    </div>
    {#if view.summary.totalIncidents === 0}
      <p>Sin incidencias en el periodo</p>
    {/if}
  {/if}

  {#if view.kind === 'ready' && view.summary.totalIncidents > 0}
    <div class="an-grid">
      <section aria-label="Evolución por hora" class="an-card">
        <h2 id="hHora">Evolución por hora</h2><span class="an-sub">Hora de México</span>
        <div bind:this={chartEl} class="chart"></div>
        <div class="sr">
          <table>
            <caption>Incidencias por hora en {MX_LABEL}</caption>
            <thead><tr><th>Hora ({MX_LABEL})</th><th>Incidencias</th></tr></thead>
            <tbody>
              {#each view.summary.hourly.filter((b) => b.count > 0) as bucket (bucket.hour)}
                <tr><td>{bucket.label}</td><td>{bucket.count}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Por tipo" class="an-card">
        <h2 id="hTipo">Incidencias por tipo</h2>
        <ul class="an-bars">
          {#each view.summary.byType as row (`${row.alertType}`)}
            <li>
              <span class="an-bar-label">{row.label}</span>
              <span class="an-bar"
                ><span style={`width: ${(100 * row.count) / Math.max(1, ...view.summary.byType.map((t) => t.count))}%`}
                ></span></span
              >
              <span class="mono">{row.count}</span>
            </li>
          {/each}
        </ul>
        <div class="sr">
          <table>
            <caption>Incidencias por tipo</caption>
            <thead><tr><th>Tipo</th><th>Incidencias</th></tr></thead>
            <tbody>
              {#each view.summary.byType as row (`${row.alertType}`)}
                <tr><td>{row.alertType ?? 'Sin tipo'}</td><td>{row.count}</td></tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Por severidad" class="an-card">
        <h2 id="hSev">Distribución por severidad</h2><span class="an-sub">Según el catálogo</span>
        {#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}
          <div class="an-stack" aria-hidden="true"
            ><span
              class="seg-crit"
              style={`width: ${(100 * view.summary.bySeverity.critica) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}
            ></span><span
              class="seg-rel"
              style={`width: ${(100 * view.summary.bySeverity.relevante) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}
            ></span><span
              class="seg-ord"
              style={`width: ${(100 * view.summary.bySeverity.ordinaria) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}
            ></span></div
          >
        {/if}
        <ul class="an-sev">
          <li
            ><span class="sev sev-CRITICA" aria-hidden="true">Crítica</span>
            <span>Crítica: {view.summary.bySeverity.critica}</span
            >{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span
                class="mono"
                >{Math.round(
                  (100 * view.summary.bySeverity.critica) /
                    (view.summary.bySeverity.critica +
                      view.summary.bySeverity.relevante +
                      view.summary.bySeverity.ordinaria),
                )} %</span
              >{/if}</li
          >
          <li
            ><span class="sev sev-RELEVANTE" aria-hidden="true">Relevante</span>
            <span>Relevante: {view.summary.bySeverity.relevante}</span
            >{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span
                class="mono"
                >{Math.round(
                  (100 * view.summary.bySeverity.relevante) /
                    (view.summary.bySeverity.critica +
                      view.summary.bySeverity.relevante +
                      view.summary.bySeverity.ordinaria),
                )} %</span
              >{/if}</li
          >
          <li
            ><span class="sev sev-ORDINARIA" aria-hidden="true">Ordinaria</span>
            <span>Ordinaria: {view.summary.bySeverity.ordinaria}</span
            >{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span
                class="mono"
                >{Math.round(
                  (100 * view.summary.bySeverity.ordinaria) /
                    (view.summary.bySeverity.critica +
                      view.summary.bySeverity.relevante +
                      view.summary.bySeverity.ordinaria),
                )} %</span
              >{/if}</li
          >
        </ul>
      </section>

      <section aria-label="Top 10" class="an-card">
        <h2 id="hTop">Top 10 de dispositivos</h2>
        {#if view.summary.topDevices.length === 0}
          <p>Sin datos</p>
        {:else}
          <div class="adaptive-data">
            <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
            <table class="adaptive-table" role="table">
              <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
              <thead role="rowgroup">
                <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                <tr role="row"
                  ><th role="columnheader">#</th><th role="columnheader">Dispositivo</th><th role="columnheader"
                    >Más frecuente</th
                  ><th role="columnheader">Incidencias</th><th role="columnheader">Última</th></tr
                ></thead
              >
              <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
              <tbody role="rowgroup">
                {#each view.summary.topDevices as row, i (`${row.deviceId}-${row.alertType}`)}
                  <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                  <tr role="row">
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Posición</span><span class="cell-value">{i + 1}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Dispositivo</span><span class="cell-value"
                        >{row.deviceId}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Tipo</span><span class="cell-value"
                        >{row.alertType ?? 'Sin tipo'}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Incidencias</span><span class="cell-value"
                        >{row.count}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Última</span><span class="cell-value"
                        >{formatMxDateTime(row.lastOpenedAt)}</span
                      ></td
                    >
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </section>
    </div>

    <section aria-label="Reincidentes" class="an-card an-full">
      <h2 id="hRein">Dispositivos reincidentes</h2><span class="an-sub"
        >3 o más incidencias del mismo tipo en el periodo</span
      >
      {#if view.summary.repeatDevices.length === 0}
        <p>Sin reincidentes en el periodo</p>
      {:else}
        <div class="adaptive-data">
          <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
          <table class="adaptive-table" role="table">
            <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
            <thead role="rowgroup">
              <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
              <tr role="row"
                ><th role="columnheader">#</th><th role="columnheader">Dispositivo</th><th role="columnheader"
                  >Tipo que se repite</th
                ><th role="columnheader">Veces</th><th role="columnheader">Última</th></tr
              ></thead
            >
            <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
            <tbody role="rowgroup">
              {#each view.summary.repeatDevices as row, i (`${row.deviceId}-${row.alertType}`)}
                <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                <tr role="row">
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Posición</span><span class="cell-value">{i + 1}</span
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Dispositivo</span><span class="cell-value"
                      >{row.deviceId}</span
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Tipo</span><span class="cell-value"
                      >{row.alertType ?? 'Sin tipo'}</span
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Veces</span><span class="cell-value">{row.count}</span
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Última</span><span class="cell-value"
                      >{formatMxDateTime(row.lastOpenedAt)}</span
                    ></td
                  >
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}
  <p class="an-foot"
    ><span>Visible sin sesión: se calcula con los datos que llegan por webhook</span><span class="an-spacer"
    ></span><span>Exportar a Excel requiere sesión</span></p
  >
</section>

<style>
  section[aria-label='Analítica'] {
    width: var(--shell-width);
    margin: var(--space-4) auto var(--space-8);
    display: grid;
    gap: var(--space-4);
  }
  .an-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-4);
  }
  h1 {
    margin: 0;
    font:
      600 var(--type-title) 'IBM Plex Sans',
      sans-serif;
  }
  .an-range,
  .an-sub,
  .kpi-nota,
  .an-kpi-nodata,
  .an-foot {
    color: var(--muted);
    font-size: 0.8125rem;
  }
  .an-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-4);
    border-bottom: 1px solid var(--line);
    padding-bottom: var(--space-4);
  }
  .periodo,
  form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: end;
    min-width: 0;
  }
  form label {
    display: grid;
    gap: var(--space-1);
  }
  form input {
    min-width: 0;
    max-width: 100%;
  }
  .periodo button[aria-pressed='true'] {
    background: var(--selected);
    color: var(--text);
    border-color: var(--accent);
  }
  .an-kpis {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    overflow: hidden;
    background: var(--line);
  }
  .an-kpi {
    min-width: 0;
    padding: var(--space-3);
    background: var(--panel);
  }
  .an-kpi:last-child {
    grid-column: span 2;
  }
  .an-kpi:first-child {
    background: var(--selected);
  }
  .an-kpi-top {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--muted);
  }
  .an-kpi-valor {
    color: var(--text);
    font-size: 1.75rem;
    line-height: 2rem;
    font-weight: 600;
  }
  .an-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  .an-card {
    min-width: 0;
    padding: var(--space-4);
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
  }
  .an-card > h2 {
    margin: 0 0 var(--space-1);
    font:
      600 var(--type-section) 'IBM Plex Sans',
      sans-serif;
  }
  .chart {
    width: 100%;
    min-height: 216px;
    margin-top: var(--space-3);
  }
  .an-bars,
  .an-sev {
    display: grid;
    gap: var(--space-2);
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
  }
  .an-sev li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
  }
  .an-bars li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
  }
  .an-bar-label {
    overflow-wrap: anywhere;
  }
  .an-bar {
    display: block;
    height: 0.625rem;
    background: var(--panel2);
  }
  .an-bar > span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .an-stack {
    display: flex;
    height: 1rem;
    margin-top: var(--space-3);
  }
  .seg-crit {
    background: var(--crit);
  }
  .seg-rel {
    background: var(--rel);
  }
  .seg-ord {
    background: var(--ord);
  }
  .an-foot {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  .an-spacer {
    flex: 1 1 auto;
  }
  @media (min-width: 768px) {
    .an-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .an-kpis {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .an-kpi {
      grid-column: span 3;
    }
    .an-kpi:nth-child(n + 5) {
      grid-column: span 4;
    }
  }
  @media (min-width: 1200px) {
    .an-kpis {
      grid-template-columns: repeat(7, minmax(0, 1fr));
    }
    .an-kpi:nth-child(n) {
      grid-column: auto;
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
