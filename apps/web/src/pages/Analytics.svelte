<script lang="ts">
  import { onDestroy } from 'svelte';
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';
  import { getAnalytics, type AnalyticsSummary } from '../lib/api.ts';
  import { MX_LABEL, formatMxDateTime, mxDayEndUtc, mxDayStartUtc } from '../lib/format-mx.ts';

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
  <h2>Analítica</h2>

  <div role="group" aria-label="Periodo">
    {#each PERIODS as [value, label]}
      <button class="chip" aria-pressed={period === value} onclick={() => choose(value)}>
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
  {:else if view.summary.totalIncidents === 0}
    <p>Sin incidencias en el periodo</p>
  {:else}
    <ul aria-label="KPIs">
      <li>Total: {view.summary.totalIncidents}</li>
      <li>Tiempo medio de atención: {view.summary.meanAttentionMinutes === null ? 'sin datos' : `${view.summary.meanAttentionMinutes} min`}</li>
      <li>Tasa dentro de meta: {view.summary.attentionRateWithinTarget === null ? 'sin datos' : `${view.summary.attentionRateWithinTarget} %`}</li>
      <li>Dispositivos reincidentes: {view.summary.repeatDeviceCount}</li>
    </ul>

    <section aria-label="Evolución por hora">
      <h3>Evolución por hora ({MX_LABEL})</h3>
      <div bind:this={chartEl} class="chart"></div>
      <table>
        <caption>Incidencias por hora en {MX_LABEL}</caption>
        <thead><tr><th>Hora ({MX_LABEL})</th><th>Incidencias</th></tr></thead>
        <tbody>
          {#each view.summary.hourly.filter((b) => b.count > 0) as bucket (bucket.hour)}
            <tr><td>{bucket.label}</td><td>{bucket.count}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>

    <section aria-label="Por tipo">
      <h3>Por tipo</h3>
      <table>
        <thead><tr><th>Tipo</th><th>Etiqueta</th><th>Incidencias</th></tr></thead>
        <tbody>
          {#each view.summary.byType as row (`${row.alertType}`)}
            <tr><td>{row.alertType ?? 'Sin tipo'}</td><td>{row.label}</td><td>{row.count}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>

    <section aria-label="Por severidad">
      <h3>Por severidad</h3>
      <ul>
        <li>Crítica: {view.summary.bySeverity.critica}</li>
        <li>Relevante: {view.summary.bySeverity.relevante}</li>
        <li>Ordinaria: {view.summary.bySeverity.ordinaria}</li>
      </ul>
    </section>

    <section aria-label="Top 10">
      <h3>Top 10 de dispositivos</h3>
      {#if view.summary.topDevices.length === 0}
        <p>Sin datos</p>
      {:else}
        <table>
          <thead><tr><th>Dispositivo</th><th>Tipo</th><th>Incidencias</th><th>Última</th></tr></thead>
          <tbody>
            {#each view.summary.topDevices as row (`${row.deviceId}-${row.alertType}`)}
              <tr>
                <td>{row.deviceId}</td>
                <td>{row.alertType ?? 'Sin tipo'}</td>
                <td>{row.count}</td>
                <td>{formatMxDateTime(row.lastOpenedAt)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>

    <section aria-label="Reincidentes">
      <h3>Dispositivos reincidentes</h3>
      {#if view.summary.repeatDevices.length === 0}
        <p>Sin reincidentes en el periodo</p>
      {:else}
        <table>
          <thead><tr><th>Dispositivo</th><th>Tipo</th><th>Incidencias</th><th>Última</th></tr></thead>
          <tbody>
            {#each view.summary.repeatDevices as row (`${row.deviceId}-${row.alertType}`)}
              <tr>
                <td>{row.deviceId}</td>
                <td>{row.alertType ?? 'Sin tipo'}</td>
                <td>{row.count}</td>
                <td>{formatMxDateTime(row.lastOpenedAt)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </section>
  {/if}
</section>

<style>
  section[aria-label='Analítica'] {
    max-width: 100%;
  }
  section[aria-label='Analítica'] .chart {
    max-width: 100%;
    overflow-x: auto;
  }
  section[aria-label='Analítica'] table {
    max-width: 100%;
    border-collapse: collapse;
  }
  section[aria-label='Analítica'] form,
  div[role='group'] {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    max-width: 100%;
  }
</style>
