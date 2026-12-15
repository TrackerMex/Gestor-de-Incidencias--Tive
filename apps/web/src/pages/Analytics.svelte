<script lang="ts">
  import { alertLabel } from '@/lib/alert-label.ts';
  import HourlyChart from '@/components/HourlyChart.svelte';
  import { getAnalytics, type AnalyticsSummary } from '@/lib/api.ts';
  import { formatMxDate, formatMxDateTime, mxDayEndUtc, mxDayStartUtc } from '@/lib/format-mx.ts';

  type View = { kind: 'loading' } | { kind: 'ready'; summary: AnalyticsSummary } | { kind: 'error' };

  let view: View = $state({ kind: 'loading' });
  let requestId = 0;

  let period: 'today' | '7d' | '30d' | 'custom' = $state('7d');
  let fromDay = $state('');
  let toDay = $state('');

  const PERIODS: Array<['today' | '7d' | '30d', string]> = [
    ['today', 'Hoy'],
    ['7d', '7 días'],
    ['30d', '30 días'],
  ];

  /** Los siete KPIs (R26): cuatro de actividad y tres de dispositivos, con su nota fija. */
  const KPIS: Array<{ label: string; note?: string; value: (summary: AnalyticsSummary) => string | null }> = [
    { label: 'Total', note: 'Incidencias en el periodo', value: (s) => String(s.totalIncidents) },
    {
      label: 'Tiempo medio de atención',
      note: 'Meta: 5 min',
      value: (s) => (s.meanAttentionMinutes === null ? null : `${s.meanAttentionMinutes} min`),
    },
    {
      label: 'Tasa dentro de meta',
      note: 'Resueltas dentro de la meta',
      value: (s) => (s.attentionRateWithinTarget === null ? null : `${s.attentionRateWithinTarget} %`),
    },
    { label: 'Dispositivos reincidentes', note: '3 o más del mismo tipo', value: (s) => String(s.repeatDeviceCount) },
    { label: 'Dispositivos monitoreados', value: (s) => String(s.monitoredDeviceCount) },
    { label: 'Con incidencias', value: (s) => String(s.devicesWithIncidentsCount) },
    { label: 'Sin incidencias', value: (s) => String(s.devicesWithoutIncidentsCount) },
  ];

  const SEVERITIES = [
    ['critica', 'Crítica'],
    ['relevante', 'Relevante'],
    ['ordinaria', 'Ordinaria'],
  ] as const;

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

  void load();
</script>

<!-- R26: tarjetas en este orden: periodo, siete KPIs, «Evolución por hora», «Por tipo» y «Por severidad», y a
     todo el ancho «Top 10» y «Reincidentes». Mientras carga se pintan las mismas tarjetas de KPI con «…» y se
     reserva el alto de la pantalla, para que nada visible se desplace al llegar los datos (R34). -->
<section aria-label="Analítica" class="an">
  <div class="card an-period">
    <div role="group" aria-label="Periodo" class="segmented">
      {#each PERIODS as [value, label] (value)}
        <button type="button" aria-pressed={period === value} onclick={() => choose(value)}>{label}</button>
      {/each}
    </div>

    <form aria-label="Rango libre" class="an-range-form" onsubmit={applyCustom}>
      <label class="an-field"
        ><span>Desde (MX)</span> <input class="field" type="date" name="fromDay" bind:value={fromDay} /></label
      >
      <label class="an-field"
        ><span>Hasta (MX)</span> <input class="field" type="date" name="toDay" bind:value={toDay} /></label
      >
      <button type="submit" class="btn" disabled={!validCustom()}>Aplicar rango</button>
    </form>

    <span class="mono an-range" data-testid="rango"
      >{#if view.kind === 'ready'}{formatMxDate(view.summary.from)} – {formatMxDate(view.summary.to)} · hora de México{/if}</span
    >
  </div>

  {#if view.kind === 'loading'}
    <!-- Reserva: las mismas tarjetas, sin la lista «KPIs». Solo «Cargando…» llega al lector de pantalla. -->
    <div class="an-kpis">
      {#each KPIS as kpi, index (kpi.label)}
        <div class="card an-kpi">
          <span class="an-kpi-top" aria-hidden="true"
            >{kpi.label}<span class="sr">:</span> <strong class="mono kpi-valor an-wait">…</strong></span
          >
          {#if index === 0}<span class="kpi-nota">Cargando…</span>{:else if kpi.note !== undefined}<span
              class="kpi-nota"
              aria-hidden="true">{kpi.note}</span
            >{/if}
        </div>
      {/each}
    </div>
    <div class="an-reserve" aria-hidden="true"></div>
  {:else if view.kind === 'error'}
    <p class="card an-state"
      >No se pudo cargar · <button type="button" class="btn" onclick={retry}>Reintentar</button></p
    >
  {:else}
    {@const s = view.summary}
    <div class="an-kpis" role="list" aria-label="KPIs">
      {#each KPIS as kpi (kpi.label)}
        {@const value = kpi.value(s)}
        <div class="card an-kpi" role="listitem">
          <span class="an-kpi-top"
            >{kpi.label}<span class="sr">:</span>
            {#if value === null}<span class="an-kpi-nodata">sin datos</span>{:else}<strong class="mono kpi-valor"
                >{value}</strong
              >{/if}</span
          >
          {#if kpi.note !== undefined}<span class="kpi-nota">{kpi.note}</span>{/if}
        </div>
      {/each}
    </div>

    {#if s.totalIncidents === 0}
      <p class="card an-state">Sin incidencias en el periodo</p>
    {:else}
      {@const sevTotal = s.bySeverity.critica + s.bySeverity.relevante + s.bySeverity.ordinaria}
      {@const typeMax = Math.max(1, ...s.byType.map((row) => row.count))}
      <section aria-label="Evolución por hora" class="card an-card">
        <div class="an-card-head">
          <h2 id="hHora">Evolución por hora</h2>
          <p class="an-sub">Hora de México</p>
        </div>
        <!-- `.chart` es el gancho del test R19 de Analítica. -->
        <div class="chart"><HourlyChart hourly={s.hourly} height={260} /></div>
      </section>

      <div class="an-split">
        <section aria-label="Por tipo" class="card an-card">
          <div class="an-card-head">
            <h2 id="hTipo">Incidencias por tipo</h2>
          </div>
          <!-- Una sola serie: un solo color. El tipo no trae severidad en la respuesta de #15. -->
          <ul class="an-bars">
            {#each s.byType as row (`${row.alertType}`)}
              <li>
                <span class="an-bar-name">{alertLabel(row.alertType ?? row.label, row.label)}</span>
                <span class="mono an-bar-value">{row.count}</span>
                <span class="an-track" aria-hidden="true"
                  ><span class="an-fill" style:width={`${(100 * row.count) / typeMax}%`}></span></span
                >
              </li>
            {/each}
          </ul>
          <div class="sr">
            <table>
              <caption>Incidencias por tipo</caption>
              <thead><tr><th>Tipo</th><th>Incidencias</th></tr></thead>
              <tbody>
                {#each s.byType as row (`${row.alertType}`)}
                  <tr><td>{row.alertType ? alertLabel(row.alertType) : 'Sin tipo'}</td><td>{row.count}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-label="Por severidad" class="card an-card">
          <div class="an-card-head">
            <h2 id="hSev">Distribución por severidad</h2>
            <p class="an-sub">Según el catálogo</p>
          </div>
          <!-- Cada barra lleva la etiqueta de severidad de R4 y su cifra: el color nunca va solo. -->
          <ul class="an-bars">
            {#each SEVERITIES as [key, name] (key)}
              {@const count = s.bySeverity[key]}
              <li>
                <span class="an-bar-name"><span class="sev" data-severity={key} aria-hidden="true">{name}</span></span>
                <span class="an-bar-value"
                  ><span>{name}: {count}</span>{#if sevTotal > 0}<span class="mono an-share"
                      >{Math.round((100 * count) / sevTotal)} %</span
                    >{/if}</span
                >
                <span class="an-track" aria-hidden="true"
                  ><span
                    class="an-fill"
                    data-severity={key}
                    style:width={`${sevTotal > 0 ? (100 * count) / sevTotal : 0}%`}
                  ></span></span
                >
              </li>
            {/each}
          </ul>
        </section>
      </div>

      <section aria-label="Top 10" class="card an-table-card">
        <div class="an-card-head">
          <h2 id="hTop">Top 10 de dispositivos</h2>
        </div>
        {#if s.topDevices.length === 0}
          <p class="an-none">Sin datos</p>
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
                {#each s.topDevices as row, i (`${row.deviceId}-${row.alertType}`)}
                  <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                  <tr role="row">
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Posición</span><span class="cell-value">{i + 1}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Dispositivo</span><span class="cell-value mono"
                        >{row.deviceId}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Tipo</span><span class="cell-value"
                        >{row.alertType ? alertLabel(row.alertType) : 'Sin tipo'}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Incidencias</span><span class="cell-value"
                        >{row.count}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Última</span><span class="cell-value mono"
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

      <section aria-label="Reincidentes" class="card an-table-card">
        <div class="an-card-head">
          <h2 id="hRein">Dispositivos reincidentes</h2>
          <p class="an-sub">3 o más incidencias del mismo tipo en el periodo</p>
        </div>
        {#if s.repeatDevices.length === 0}
          <p class="an-none">Sin reincidentes en el periodo</p>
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
                {#each s.repeatDevices as row, i (`${row.deviceId}-${row.alertType}`)}
                  <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                  <tr role="row">
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Posición</span><span class="cell-value">{i + 1}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Dispositivo</span><span class="cell-value mono"
                        >{row.deviceId}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Tipo</span><span class="cell-value"
                        >{row.alertType ? alertLabel(row.alertType) : 'Sin tipo'}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Veces</span><span class="cell-value"
                        >{row.count}</span
                      ></td
                    >
                    <td role="cell"
                      ><span class="cell-label" aria-hidden="true">Última</span><span class="cell-value mono"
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
  {/if}
  <p class="an-foot"
    ><span>Visible sin sesión: se calcula con los datos que llegan por webhook</span><span class="an-spacer"
    ></span><span>Exportar a Excel requiere sesión</span></p
  >
</section>

<style>
  /* Rejilla de tarjetas: 16 px entre tarjetas y 24 px desde 768 px (design.md, «Geometría»). */
  .an {
    container: an / inline-size;
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  @media (min-width: 768px) {
    .an,
    .an-kpis,
    .an-split {
      gap: 24px;
    }
  }
  .an-period,
  .an-card,
  .an-state {
    min-width: 0;
    margin: 0;
    padding: 20px 24px;
  }
  /* Tarjeta del periodo: grupo segmentado y rango libre, y debajo el rango, que reserva su línea. */
  .an-period {
    container: an-period / inline-size;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 16px 24px;
  }
  .an-range-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
    min-width: 0;
    margin: 0;
  }
  .an-field {
    display: grid;
    gap: 4px;
    min-width: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .an-field input {
    min-width: 0;
    max-width: 100%;
  }
  .an-range {
    flex: 1 0 100%;
    min-height: 1.125rem;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  /* El rango (40 caracteres de Plex Mono a 13 px, unos 20rem) ocupa dos líneas en una tarjeta estrecha. */
  @container an-period (max-width: 20rem) {
    .an-range {
      min-height: 2.25rem;
    }
  }

  /* KPIs: dos columnas sin huérfanas; desde 36rem, 2 + 2 de actividad y 3 de dispositivos; desde 56rem, 4 + 3. */
  .an-kpis {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    min-width: 0;
  }
  .an-kpi:last-child {
    grid-column: 1 / -1;
  }
  @container an (min-width: 36rem) {
    .an-kpis {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .an-kpi {
      grid-column: span 6;
    }
    .an-kpi:nth-child(n + 5) {
      grid-column: span 4;
    }
  }
  @container an (min-width: 56rem) {
    .an-kpi {
      grid-column: span 3;
    }
  }
  .an-kpi {
    box-sizing: border-box;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 20px 24px;
    overflow-wrap: anywhere;
  }
  /* Etiqueta de 14 px en --muted y, debajo, la cifra de 28 px: un solo texto accesible («Total: 12»). */
  .an-kpi-top {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
  }
  .an-kpi-top .kpi-valor {
    color: var(--text);
    white-space: nowrap;
  }
  .an-kpi-top .an-wait {
    color: var(--muted);
  }
  /* «sin datos» ocupa la línea de la cifra. */
  .an-kpi-nodata {
    line-height: 2.25rem;
  }
  .kpi-nota {
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .an-reserve {
    min-height: 100dvh;
  }
  .an-state {
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
  }

  /* Tarjetas con título: h2 de 18 px y subtítulo de 13 px en --muted. */
  .an-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .an-card-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .an-card-head h2 {
    margin: 0;
    font: 600 var(--type-section) var(--font-ui);
  }
  .chart {
    min-width: 0;
  }
  .an-sub {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .an-split {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    min-width: 0;
  }
  @container an (min-width: 48rem) {
    .an-split {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  /* Barras horizontales: nombre y cifra en una línea y, debajo, la barra de 12 px con radio 7 (R26). */
  .an-bars {
    display: grid;
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .an-bars li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px 12px;
  }
  .an-bar-name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .an-bar-value {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    white-space: nowrap;
  }
  .an-share {
    min-width: 4ch;
    text-align: end;
    color: var(--muted);
  }
  .an-track {
    grid-column: 1 / -1;
    display: block;
    height: 0.75rem;
    border-radius: var(--radius-label);
    background: var(--panel2);
  }
  .an-fill {
    display: block;
    height: 100%;
    border-radius: var(--radius-label);
    background: var(--chart-line);
  }
  .an-fill[data-severity='critica'] {
    background: var(--crit);
  }
  .an-fill[data-severity='relevante'] {
    background: var(--rel);
  }
  .an-fill[data-severity='ordinaria'] {
    background: var(--ord);
  }

  /* Tablas a sangre en su tarjeta, con el estilo de la cola (R20) que da `.adaptive-table`. */
  .an-table-card {
    min-width: 0;
    overflow: clip;
  }
  .an-table-card > .an-card-head {
    padding: 20px 24px 16px;
  }
  .an-none {
    margin: 0;
    padding: 0 24px 20px;
    color: var(--muted);
  }
  @container (min-width: 37.01rem) {
    .an-table-card :is(th, td):first-child {
      padding-inline-start: 24px;
    }
    .an-table-card :is(th, td):last-child {
      padding-inline-end: 24px;
    }
  }
  @container (max-width: 37rem) {
    .an-table-card tr {
      padding-inline: 8px;
    }
  }

  /* Contenedor estrecho: relleno compacto de 16 px en las tarjetas. */
  @container an (max-width: 35.99rem) {
    .an-period,
    .an-card,
    .an-state {
      padding: 16px;
    }
    .an-kpi {
      gap: 4px;
      padding: 12px 16px;
    }
    .an-kpi-top {
      gap: 2px;
    }
    .an-table-card > .an-card-head {
      padding: 16px 16px 12px;
    }
    .an-none {
      padding: 0 16px 16px;
    }
  }

  .an-foot {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .an-spacer {
    flex: 1 1 auto;
  }
</style>
