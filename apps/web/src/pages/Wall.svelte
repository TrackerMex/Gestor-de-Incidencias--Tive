<script lang="ts">
  import { alertLabel } from '@/lib/alert-label.ts';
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
  /** Grupo de longitud de la cifra más larga: las cinco cifras comparten tamaño (R28) y ninguna se parte (R33). */
  const figureLength = $derived.by(() => {
    const longest = Math.max(0, ...kpis.map((kpi) => kpi.value.length));
    return longest <= 3 ? 'short' : longest <= 5 ? 'mid' : longest <= 7 ? 'long' : longest <= 8 ? 'xlong' : 'xxlong';
  });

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
            <dd class="mono" data-length={figureLength}>{kpi.value}</dd>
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
            <h3>{item.alertType ? alertLabel(item.alertType) : 'Tipo de alerta no disponible'}</h3>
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
            {entry.kind === 'closed' ? 'Condición cerrada' : entry.type ? alertLabel(entry.type) : 'Nueva incidencia'}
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
    background: var(--brand-bg);
    color: var(--brand-text);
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
    font: 600 var(--type-wall-clock) var(--font-mono);
  }
  .clock span,
  .hint,
  .wall-header > div > p {
    color: var(--muted);
  }
  /* Reserva del alto de los KPIs cargados (R34): todas las filas miden lo que la tarjeta con nota. */
  .summary {
    min-height: 24.5rem;
  }
  .summary dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 1fr;
    gap: var(--space-4);
  }
  .kpi,
  .wall-panel,
  .ticker {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
  }
  .kpi {
    padding: var(--space-3);
    min-width: 0;
    container-type: inline-size;
  }
  .kpi dt {
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
  }
  .kpi .hint {
    font-size: 0.8125rem;
    line-height: 1.125rem;
  }
  /*
   * La cifra no se parte nunca (R33): 56 px (R28) donde cabe en su tarjeta y, donde no, el siguiente tamaño
   * de la escala de R5 que la deja entera. Las cinco cifras usan el grupo de la más larga, así que comparten
   * tamaño (R28) y la más urgente nunca queda como la más pequeña. Plex Mono avanza 0,6 em por carácter; cada
   * umbral es ese ancho para la longitud mayor del grupo (3, 5, 7, 8 y 10 caracteres) más 4 px, redondeado
   * hacia arriba a 0,25rem. La caja de la línea mide siempre 56 px: cambiar de tamaño no mueve nada (R34).
   */
  .kpi dd.mono {
    font: 600 var(--type-wall-kpi) var(--font-mono);
    line-height: 3.5rem;
    white-space: nowrap;
  }
  @container (width < 6.75rem) {
    .kpi dd.mono[data-length='short'] {
      font-size: 3rem;
    }
  }
  @container (width < 5.75rem) {
    .kpi dd.mono[data-length='short'] {
      font-size: 1.75rem;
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
  @container (width < 5.5rem) {
    .kpi dd.mono[data-length='mid'] {
      font-size: 1.5rem;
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
  @container (width < 7.75rem) {
    .kpi dd.mono[data-length='long'] {
      font-size: 1.5rem;
    }
  }
  @container (width < 6.75rem) {
    .kpi dd.mono[data-length='long'] {
      font-size: 1.25rem;
    }
  }
  @container (width < 17.25rem) {
    .kpi dd.mono[data-length='xlong'] {
      font-size: 3rem;
    }
  }
  @container (width < 14.75rem) {
    .kpi dd.mono[data-length='xlong'] {
      font-size: 1.75rem;
    }
  }
  @container (width < 8.75rem) {
    .kpi dd.mono[data-length='xlong'] {
      font-size: 1.5rem;
    }
  }
  @container (width < 7.5rem) {
    .kpi dd.mono[data-length='xlong'] {
      font-size: 1.25rem;
    }
  }
  @container (width < 6.5rem) {
    .kpi dd.mono[data-length='xlong'] {
      font-size: 1rem;
    }
  }
  @container (width < 21.5rem) {
    .kpi dd.mono[data-length='xxlong'] {
      font-size: 3rem;
    }
  }
  @container (width < 18.5rem) {
    .kpi dd.mono[data-length='xxlong'] {
      font-size: 1.75rem;
    }
  }
  @container (width < 11rem) {
    .kpi dd.mono[data-length='xxlong'] {
      font-size: 1.5rem;
    }
  }
  @container (width < 9.5rem) {
    .kpi dd.mono[data-length='xxlong'] {
      font-size: 1.25rem;
    }
  }
  @container (width < 8rem) {
    .kpi dd.mono[data-length='xxlong'] {
      font-size: 1rem;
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
    align-items: center;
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
    /* Cabecera en rejilla (H3 y H4 de la revisión de la fase 3): marca, título, estado y reloj en columnas. El
       estado ocupa la columna central y se parte en dos líneas, que ya reserva, así que llenarse no mueve nada y
       el reloj no cambia de fila: va siempre en la segunda por debajo de 1024 px y siempre en la primera desde ahí. */
    .wall-header {
      display: grid;
      grid-template-columns: auto max-content minmax(0, 1fr) auto;
      column-gap: var(--space-4);
    }
    .wall-status {
      grid-template-rows: minmax(2.25rem, auto) auto;
      align-content: center;
    }
    .wall .wall-status :global(.wh-pill) {
      flex-wrap: wrap;
      gap: 0 var(--space-2);
      white-space: normal;
    }
    /* El estado no se estira: «· último evento…» lo sigue en la misma línea o abre la segunda. */
    .wall .wall-status :global(.wh-pill > span:not(.wh-dot, .wh-time)) {
      flex: 0 1 auto;
    }
    /* La hora se parte dentro de su columna en vez de cortarse cuando no cabe, p. ej. con letra de 18 o 20 px
       (H12 de la segunda revisión de la fase 3). Con 16 px cabe en una línea y nada cambia. */
    .wall .wall-status :global(.wh-time) {
      flex: 0 1 auto;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .clock {
      justify-self: end;
      justify-items: end;
    }
    /* Reserva de los KPIs (R34): cada etiqueta reserva dos líneas, así que la fila cargada mide siempre 8.75rem. */
    .summary {
      min-height: 8.75rem;
    }
    .kpi dt {
      min-height: 2.5rem;
    }
    .summary dl {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }
  @media (min-width: 768px) and (max-width: 1023.98px) {
    .clock {
      grid-column: 1 / -1;
    }
  }
  @media (min-width: 1024px) {
    .wall {
      grid-template-rows: auto auto minmax(25rem, 1fr) auto;
    }
    .wall-body {
      grid-template-columns: minmax(0, 1fr) minmax(0, 2.15fr);
    }
    .critical-list {
      max-height: 40vh;
    }
  }
  /* Escala de sala desde 1440 px (R28, design.md «Escala del Modo muro»): texto de 20 px, títulos y tipo de
     evento de 24 px, reloj de 48 px y cifras de 56 px. La etiqueta de severidad conserva su aspecto (R4). */
  @media (min-width: 1440px) {
    .wall {
      padding-block: var(--space-6);
      font: var(--type-wall-body) var(--font-ui);
    }
    .wall-panel,
    .ticker,
    .kpi {
      padding: var(--space-4);
    }
    /* Las etiquetas caben en una línea desde 1440 px («Más antigua sin atender» mide 230 px y la tarjeta deja 236). */
    .kpi {
      padding-inline: var(--space-3);
    }
    .kpi dt {
      min-height: 0;
    }
    h2,
    h3 {
      font: 600 var(--type-title) var(--font-ui);
    }
    .summary {
      min-height: 9.125rem;
    }
    .kpi dt,
    .kpi .hint,
    .wall-update,
    .wall .wall-status :global(.wh-pill) {
      font: var(--type-wall-body) var(--font-ui);
    }
    .wall .wall-status :global(.wh-pill) {
      font-family: var(--font-mono);
    }
    .wall .wall-status :global(.wh-dot) {
      width: 12px;
      height: 12px;
    }
    .wall-update {
      min-height: 1.75rem;
    }
    /* Las dos líneas del estado, a 28 px. */
    .wall-status {
      grid-template-rows: minmax(3.5rem, auto) auto;
    }
    /* El cuerpo admite 22rem como mínimo (el mapa de sala, 12rem): con la cabecera en una fila, el muro cabe en
       1440 × 900 y 1536 × 864; a 1920 × 1080 el cuerpo crece con 1fr como antes. */
    .wall {
      grid-template-rows: auto auto minmax(22rem, 1fr) auto;
    }
  }
</style>
