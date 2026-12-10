<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import OpenAlertsMap from '@/components/OpenAlertsMap.svelte';
  import WebhookIndicator from '@/components/WebhookIndicator.svelte';
  import { getIncident, getIncidents, getKpis, type DashboardKpis } from '@/lib/api.ts';
  import { extensionPanel } from '@/lib/extension-panel.svelte.ts';
  import {
    attentionLabel,
    criticalOpen,
    duration,
    loadOpenIncidents,
    loadTicker,
    roomClock,
    wallKpis,
    type TickerEntry,
  } from '@/lib/room-data.ts';
  import type { IncidentSummary } from '@/lib/types.ts';
  import type { StreamStatus } from '@/lib/sse.ts';

  let { reloadToken = 0, streamStatus = 'conectado' }: { reloadToken?: number; streamStatus?: StreamStatus } = $props();
  const summary = extensionPanel<DashboardKpis>();
  const active = extensionPanel<IncidentSummary[]>();
  const ticker = extensionPanel<TickerEntry[]>();
  const roomFilters = () => new URLSearchParams({ view: 'all' });
  let now = $state(Date.now());
  const clock = $derived(roomClock(now));
  const kpis = $derived(summary.state.value === null ? [] : wallKpis(summary.state.value, now));
  const critical = $derived(criticalOpen(active.state.value ?? []));

  onMount(() => {
    const timer = setInterval(() => {
      now = Date.now();
    }, 1000);
    return () => {
      clearInterval(timer);
      summary.dispose();
      active.dispose();
      ticker.dispose();
    };
  });

  function update(): void {
    summary.refresh((signal) => getKpis(roomFilters(), signal));
    active.refresh((signal) => loadOpenIncidents(getIncidents, roomFilters(), signal));
    ticker.refresh((signal) => loadTicker(getIncidents, getIncident, signal));
  }

  $effect(() => {
    void reloadToken;
    untrack(update);
  });
</script>

<main class="wall" aria-label="Modo muro">
  <header class="wall-header">
    <p class="logo" aria-hidden="true">TM</p>
    <div>
      <h1>Centro de monitoreo</h1>
      <p>TRACKER MÉXICO GPS · Alertas de Tive</p>
    </div>
    <div class="wall-status">
      <WebhookIndicator disconnected={streamStatus === 'reconectando'} />
      <p class="wall-update" role="status">
        {#if streamStatus === 'reconectando'}
          Reconectando · Datos posiblemente desactualizados
        {:else if (summary.state.loading && summary.state.value !== null) || (active.state.loading && active.state.value !== null) || (ticker.state.loading && ticker.state.value !== null)}
          Actualizando datos
        {/if}
      </p>
    </div>
    <p class="clock">
      <time class="mono" datetime={new Date(now).toISOString()}>{clock.time}</time>
      <span>{clock.date} · Hora de México · Vista pública</span>
    </p>
  </header>

  <section aria-label="Resumen" class="summary">
    {#if summary.state.value === null}
      <p role="status">{summary.state.error ? 'No se pudo cargar el resumen' : 'Cargando resumen…'}</p>
    {:else}
      <dl>
        {#each kpis as kpi (kpi.label)}
          <div class="kpi" data-tone={kpi.tone}>
            <dt>{kpi.label}</dt>
            <dd class="mono" data-length={kpi.value.length <= 3 ? 'short' : kpi.value.length <= 5 ? 'mid' : 'long'}
              >{kpi.value}</dd
            >
            {#if kpi.hint}<dd class="hint">{kpi.hint}</dd>{/if}
          </div>
        {/each}
      </dl>
      {#if summary.state.error}<p role="status">Resumen desactualizado</p>{/if}
    {/if}
  </section>

  <div class="wall-body">
    <section class="wall-panel critical" aria-labelledby="wall-critical-title">
      <h2 id="wall-critical-title">Críticas abiertas</h2>
      {#if active.state.error}<p role="status"
          >{active.state.value === null ? 'No se pudieron cargar las críticas' : 'Críticas desactualizadas'}</p
        >{/if}
      {#if active.state.value === null && !active.state.error}<p role="status">Cargando críticas…</p>{/if}
      {#if active.state.value !== null && critical.length === 0}<p>Sin críticas abiertas</p>{/if}
      <ul class="critical-list">
        {#each critical as item (item.id)}
          <li class:unattended={item.status === 'open'}>
            <div
              ><span class="sev" data-severity="critica">Crítica</span><span class="mono"
                >{item.alertId ?? item.id}</span
              ><span class="mono">{duration(item.openedAt, now)}</span></div
            >
            <h3>{item.alertType ?? 'Tipo de alerta no disponible'}</h3>
            <p>{item.deviceId} · {attentionLabel(item)}</p>
          </li>
        {/each}
      </ul>
      {#if critical.length > 0}<p>Total: {critical.length}</p>{/if}
    </section>
    <section class="wall-panel map-panel" aria-labelledby="wall-map-title">
      <h2 id="wall-map-title">Alertas abiertas por ubicación</h2>
      {#if active.state.value !== null}<OpenAlertsMap incidents={active.state.value} room />
      {:else if active.state.error}<p role="status">No se pudieron cargar las alertas abiertas.</p>
      {:else}<p role="status">Cargando alertas…</p>{/if}
    </section>
  </div>

  <section aria-labelledby="wall-events-title" class="ticker">
    <h2 id="wall-events-title">Últimos eventos</h2>
    {#if ticker.state.error}<p role="status"
        >{ticker.state.value === null ? 'No se pudo cargar la cinta' : 'Cinta desactualizada'}</p
      >{/if}
    {#if ticker.state.value === null && !ticker.state.error}<p role="status">Cargando eventos…</p>{/if}
    {#if ticker.state.value?.length === 0}<p>Sin eventos recientes</p>{/if}
    {#if ticker.state.value !== null}
      <ul>
        {#each ticker.state.value as entry (entry.key)}
          <li>
            <time class="mono" datetime={entry.at}>{entry.time}</time>
            {#if entry.simulation}<strong>Simulación ·</strong>{/if}
            {entry.kind === 'closed' ? 'Condición cerrada' : (entry.type ?? 'Nueva incidencia')}
            {#if entry.deviceId}
              · {entry.deviceId}{/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<style>
  .wall {
    box-sizing: border-box;
    width: var(--shell-width);
    margin-inline: auto;
    min-height: 100dvh;
    padding-block: var(--space-4);
    display: grid;
    align-content: start;
    gap: var(--space-4);
  }
  h1,
  h2,
  h3,
  p,
  ul,
  dl,
  dd {
    margin: 0;
  }
  ul {
    padding: 0;
    list-style: none;
  }
  h1 {
    font: 600 var(--type-title) var(--font-ui);
  }
  h2 {
    font: 600 var(--type-section) var(--font-ui);
  }
  h3 {
    font-size: 1rem;
  }
  .wall-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }
  .logo {
    flex: none;
    display: grid;
    place-items: center;
    inline-size: 3rem;
    block-size: 3rem;
    border-radius: var(--radius-panel);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  .wall-status {
    display: grid;
    grid-template-rows: minmax(2rem, auto) auto;
    gap: var(--space-1);
  }
  .wall-update {
    min-height: 1.25rem;
    grid-row: 2;
  }
  .clock {
    display: grid;
    line-height: 1.15;
  }
  .clock time {
    font-size: 3rem;
    line-height: 1;
    font-weight: 600;
  }
  .clock span,
  .hint,
  .wall-header > div > p {
    color: var(--muted);
  }
  .summary {
    min-height: 20rem;
  }
  .summary dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    background: var(--line);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    overflow: hidden;
  }
  .kpi,
  .wall-panel,
  .ticker {
    background: var(--panel);
  }
  .kpi {
    padding: var(--space-3);
    min-width: 0;
    container-type: inline-size;
  }
  .kpi dt {
    color: var(--muted);
  }
  /*
   * La cifra no se parte nunca (R33): 56 px (R28) donde cabe en su tarjeta y, donde no, el siguiente tamaño
   * de la escala de R5 que la deja entera. Plex Mono avanza 0,6 em por carácter; los umbrales son ese ancho
   * para la longitud mayor de cada grupo (3, 5 y 7 caracteres) más 4 px.
   */
  .kpi dd.mono {
    font: 600 var(--type-wall-kpi) var(--font-mono);
    white-space: nowrap;
  }
  @container (width < 6.75rem) {
    .kpi dd.mono[data-length='short'] {
      font-size: 3rem;
    }
  }
  @container (width < 10.75rem) {
    .kpi dd.mono[data-length='mid'] {
      font-size: 3rem;
    }
  }
  @container (width < 9.25rem) {
    .kpi dd.mono[data-length='mid'] {
      font-size: 1.75rem;
    }
  }
  @container (width < 15rem) {
    .kpi dd.mono[data-length='long'] {
      font-size: 3rem;
    }
  }
  @container (width < 13rem) {
    .kpi dd.mono[data-length='long'] {
      font-size: 1.75rem;
    }
  }
  .kpi[data-tone='critica'] dd.mono {
    color: var(--crit);
  }
  .kpi[data-tone='relevante'] dd.mono {
    color: var(--rel);
  }
  .kpi[data-tone='ok'] dd.mono {
    color: var(--ok);
  }
  .wall-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    min-height: 0;
  }
  .wall-panel,
  .ticker {
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
    padding: var(--space-3);
    min-width: 0;
  }
  .wall-panel {
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-2);
  }
  .map-panel {
    min-height: 24rem;
  }
  .critical {
    display: flex;
    flex-direction: column;
    min-height: 10rem;
  }
  .critical-list {
    min-height: 0;
    overflow: auto;
  }
  .critical-list li {
    border-top: 1px solid var(--line);
    padding: var(--space-2);
    overflow-wrap: anywhere;
  }
  .critical-list li.unattended {
    border-inline-start: 3px solid var(--crit);
  }
  .critical-list li div {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .critical-list li div span:last-child {
    margin-inline-start: auto;
  }
  .ticker {
    display: grid;
    gap: var(--space-2);
  }
  .ticker ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: var(--space-2) var(--space-4);
  }
  .ticker li {
    min-width: 0;
    border-top: 1px solid var(--line);
    padding-block: var(--space-1);
    overflow-wrap: anywhere;
  }
  .ticker time {
    color: var(--muted);
    margin-inline-end: var(--space-1);
  }
  @media (prefers-reduced-motion: reduce) {
    /* Leaflet establece la opacidad del fundido de las teselas en el elemento. */
    .wall :global(.leaflet-tile-loaded) {
      opacity: 1 !important;
    }
  }
  @media (max-width: 767.98px) {
    .wall-header {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
    }
    .wall-status,
    .clock {
      grid-column: 1 / -1;
    }
    .wall-status {
      grid-template-rows: minmax(3.5rem, auto) auto;
      justify-items: start;
      align-items: start;
    }
  }
  @media (min-width: 768px) {
    .summary {
      min-height: 7.5rem;
    }
    .clock {
      margin-inline-start: auto;
      justify-items: end;
    }
    .summary dl {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }
  @media (min-width: 1024px) {
    .wall {
      grid-template-rows: auto auto minmax(25rem, 1fr) auto;
    }
    h1 {
      font-size: 1.75rem;
    }
    .wall-body {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2.15fr);
    }
    .critical-list {
      max-height: 40vh;
    }
  }
  @media (min-width: 1440px) {
    .wall {
      padding-block: var(--space-6);
    }
    .wall-panel,
    .ticker,
    .kpi {
      padding: var(--space-4);
    }
  }
</style>
