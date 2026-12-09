<script lang="ts">
  import { onDestroy } from 'svelte';
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';
  import { getAnalytics, type AnalyticsSummary } from '../lib/api.ts';
  import { MX_LABEL, formatMxDate, formatMxDateTime, mxDayEndUtc, mxDayStartUtc } from '../lib/format-mx.ts';

  type View =
    | { kind: 'loading' }
    | { kind: 'ready'; summary: AnalyticsSummary }
    | { kind: 'error' };

  let view: View = $state({ kind: 'loading' });
  let requestId = 0;

  let period: 'today' | '7d' | '30d' | 'custom' = $state('7d');
  let fromDay = $state('');
  let toDay = $state('');

  let chartEl: HTMLElement | null = $state(null);
  let chart: uPlot | null = $state(null);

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

  function drawChart(summary: AnalyticsSummary): void {
    if (chart !== null) {
      chart.destroy();
      chart = null;
    }
    const el = chartEl;
    if (el === null || summary.hourly.length === 0) return;
    const xs = summary.hourly.map((b) => Date.parse(b.hour) / 1000);
    const ys = summary.hourly.map((b) => b.count);
    chart = new uPlot({
      width: Math.max(Math.min(el.clientWidth, 720), 280),
      height: 220,
      series: [{}, { label: 'Incidencias', stroke: '#2563eb', points: { show: false } }],
      axes: [{}, { label: `Hora (${MX_LABEL})` }],
    }, [xs, ys], el);
  }

  $effect(() => {
    if (view.kind === 'ready') drawChart(view.summary);
  });

  onDestroy(() => {
    chart?.destroy();
    chart = null;
  });

  void load();
</script>

<section aria-label="Analítica">
  <div class="an-head">
    <h1>Analítica de incidencias</h1>
    <span class="mono an-range" data-testid="rango">{#if view.kind === 'ready'}{formatMxDate(view.summary.from)} – {formatMxDate(view.summary.to)} · hora de México{/if}</span>
  </div>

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

  {#if view.kind === 'loading'}
    <p>Cargando…</p>
  {:else if view.kind === 'error'}
    <p>No se pudo cargar · <button onclick={retry}>Reintentar</button></p>
  {:else}
    <div class="an-kpis" role="list" aria-label="KPIs">
      <div class="panel an-kpi" role="listitem"><span class="an-kpi-top">Total: <strong class="mono an-kpi-valor">{view.summary.totalIncidents}</strong></span><span class="kpi-nota">Incidencias en el periodo</span></div>
      <div class="panel an-kpi" role="listitem"><span class="an-kpi-top">Tiempo medio de atención: {#if view.summary.meanAttentionMinutes === null}<span class="an-kpi-nodata">sin datos</span>{:else}<strong class="mono an-kpi-valor">{view.summary.meanAttentionMinutes} min</strong>{/if}</span><span class="kpi-nota">Meta: 5 min</span></div>
      <div class="panel an-kpi" role="listitem"><span class="an-kpi-top">Tasa dentro de meta: {#if view.summary.attentionRateWithinTarget === null}<span class="an-kpi-nodata">sin datos</span>{:else}<strong class="mono an-kpi-valor">{view.summary.attentionRateWithinTarget} %</strong>{/if}</span><span class="kpi-nota">Resueltas dentro de la meta</span></div>
      <div class="panel an-kpi" role="listitem"><span class="an-kpi-top">Dispositivos reincidentes: <strong class="mono an-kpi-valor">{view.summary.repeatDeviceCount}</strong></span><span class="kpi-nota">3 o más del mismo tipo</span></div>
      <div class="panel an-kpi" role="listitem">
        <span class="an-kpi-top">Dispositivos monitoreados: <strong class="mono an-kpi-valor">{view.summary.monitoredDeviceCount}</strong></span>
      </div>
      <div class="panel an-kpi" role="listitem">
        <span class="an-kpi-top">Con incidencias: <strong class="mono an-kpi-valor">{view.summary.devicesWithIncidentsCount}</strong></span>
      </div>
      <div class="panel an-kpi" role="listitem">
        <span class="an-kpi-top">Sin incidencias: <strong class="mono an-kpi-valor">{view.summary.devicesWithoutIncidentsCount}</strong></span>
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
            <span class="an-bar"><span style={`width: ${(100 * row.count) / Math.max(1, ...view.summary.byType.map((t) => t.count))}%`}></span></span>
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
        <div class="an-stack" aria-hidden="true"><span class="seg-crit" style={`width: ${(100 * view.summary.bySeverity.critica) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}></span><span class="seg-rel" style={`width: ${(100 * view.summary.bySeverity.relevante) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}></span><span class="seg-ord" style={`width: ${(100 * view.summary.bySeverity.ordinaria) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria)}%`}></span></div>
      {/if}
      <ul class="an-sev">
        <li><span class="sev sev-CRITICA" aria-hidden="true">Crítica</span> <span>Crítica: {view.summary.bySeverity.critica}</span>{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span class="mono">{Math.round((100 * view.summary.bySeverity.critica) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria))} %</span>{/if}</li>
        <li><span class="sev sev-RELEVANTE" aria-hidden="true">Relevante</span> <span>Relevante: {view.summary.bySeverity.relevante}</span>{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span class="mono">{Math.round((100 * view.summary.bySeverity.relevante) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria))} %</span>{/if}</li>
        <li><span class="sev sev-ORDINARIA" aria-hidden="true">Ordinaria</span> <span>Ordinaria: {view.summary.bySeverity.ordinaria}</span>{#if view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria > 0}<span class="mono">{Math.round((100 * view.summary.bySeverity.ordinaria) / (view.summary.bySeverity.critica + view.summary.bySeverity.relevante + view.summary.bySeverity.ordinaria))} %</span>{/if}</li>
      </ul>
    </section>

    <section aria-label="Top 10" class="an-card">
      <h2 id="hTop">Top 10 de dispositivos</h2>
      {#if view.summary.topDevices.length === 0}
        <p>Sin datos</p>
      {:else}
        <table>
          <thead><tr><th>#</th><th>Dispositivo</th><th>Más frecuente</th><th style="text-align:right">Incidencias</th><th>Última</th></tr></thead>
          <tbody>
            {#each view.summary.topDevices as row, i (`${row.deviceId}-${row.alertType}`)}
              <tr>
                <td class="mono">{i + 1}</td>
                <td>{row.deviceId}</td>
                <td>{row.alertType ?? 'Sin tipo'}</td>
                <td style="text-align:right">{row.count}</td>
                <td>{formatMxDateTime(row.lastOpenedAt)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>
    </div>

    <section aria-label="Reincidentes" class="an-card an-full">
      <h2 id="hRein">Dispositivos reincidentes</h2><span class="an-sub">3 o más incidencias del mismo tipo en el periodo</span>
      {#if view.summary.repeatDevices.length === 0}
        <p>Sin reincidentes en el periodo</p>
      {:else}
        <table>
          <thead><tr><th>#</th><th>Dispositivo</th><th>Tipo que se repite</th><th style="text-align:right">Veces</th><th>Última</th></tr></thead>
          <tbody>
            {#each view.summary.repeatDevices as row, i (`${row.deviceId}-${row.alertType}`)}
              <tr>
                <td class="mono">{i + 1}</td>
                <td>{row.deviceId}</td>
                <td>{row.alertType ?? 'Sin tipo'}</td>
                <td class="mono crit-count" style="text-align:right">{row.count}</td>
                <td>{formatMxDateTime(row.lastOpenedAt)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>
  {/if}
  <p class="an-foot"><span>Visible sin sesión: se calcula con los datos que llegan por webhook</span><span class="an-spacer"></span><span>Exportar a Excel requiere sesión</span></p>
</section>

<style>
  section[aria-label='Analítica'] {
    max-width: 100%;
  }
  .an-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .an-head h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .an-head .an-range {
    margin-left: auto;
    font-size: 12px;
    color: var(--muted);
  }
  section[aria-label='Analítica'] .chart {
    max-width: 100%;
    overflow-x: auto;
  }
  .periodo .pill {
    border-radius: 999px;
    padding: 6px 12px;
    font-size: 12px;
  }
  .periodo .pill[aria-pressed='true'] {
    background: var(--hover);
    border-color: var(--line2);
    color: var(--text);
    font-weight: 600;
  }
  .periodo .pill[aria-pressed='false'] {
    background: transparent;
    color: var(--muted);
    font-weight: 400;
  }
  section[aria-label='Analítica'] table {
    display: block;
    max-width: 100%;
    overflow-x: auto;
    border-collapse: collapse;
  }
  /* Las tablas accesibles ocultas no deben crear regiones con scroll. */
  section[aria-label='Analítica'] .sr table {
    display: table;
    overflow: visible;
  }
  section[aria-label='Analítica'] form,
  div[role='group'] {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    max-width: 100%;
  }
  .an-kpis {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .an-kpis .an-kpi {
    flex: 1 1 220px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 14px 18px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    min-width: 0;
  }
  .an-kpi-top {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: var(--muted);
  }
  .an-kpi .an-kpi-valor {
    font-size: 28px;
    font-weight: 600;
    font-family: 'IBM Plex Mono', ui-monospace, monospace;
    color: var(--text);
  }
  .an-kpi-nodata {
    font-size: 13px;
    color: var(--muted);
  }
  .an-sev {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .an-sev li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .kpi-nota {
    font-size: 12px;
    color: var(--muted);
  }
  .an-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  @media (max-width: 1023.98px) {
    .an-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .an-card {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 16px 20px;
    min-width: 0;
  }
  .an-card > h2 {
    margin: 0 0 4px;
    font-size: 15px;
    font-weight: 600;
  }
  .an-sub {
    font-size: 12px;
    color: var(--muted);
  }
  .an-bars {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .an-bars li {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr) 48px;
    align-items: center;
    gap: 8px;
  }
  .an-bar {
    display: block;
    height: 14px;
    border-radius: 3px;
    background: var(--panel2);
    overflow: hidden;
  }
  .an-bar > span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .an-stack {
    display: flex;
    height: 22px;
    border-radius: 4px;
    overflow: hidden;
    margin-top: 12px;
  }
  .an-stack .seg-crit {
    background: var(--crit);
  }
  .an-stack .seg-rel {
    background: var(--rel);
  }
  .an-stack .seg-ord {
    background: var(--ord);
  }
  .crit-count {
    color: var(--crit);
    font-weight: 600;
  }
  .an-foot {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    font-size: 12px;
    color: var(--muted);
  }
  .an-spacer {
    flex: 1 1 auto;
  }
</style>
