<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import OpenAlertsMap from '../components/OpenAlertsMap.svelte';
  import WebhookIndicator from '../components/WebhookIndicator.svelte';
  import { getIncident, getIncidents, getKpis, type DashboardKpis } from '../lib/api.ts';
  import { extensionPanel } from '../lib/extension-panel.svelte.ts';
  import { attentionLabel, criticalOpen, duration, loadOpenIncidents, loadTicker, roomClock, wallKpis, type TickerEntry } from '../lib/room-data.ts';
  import type { IncidentSummary } from '../lib/types.ts';
  import type { StreamStatus } from '../lib/sse.ts';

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
    const timer = setInterval(() => { now = Date.now(); }, 1000);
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
      <WebhookIndicator disconnected={streamStatus === 'reconectando'}/>
      {#if streamStatus === 'reconectando'}
        <p role="status">Reconectando · Datos posiblemente desactualizados</p>
      {:else if (summary.state.loading && summary.state.value !== null) ||
        (active.state.loading && active.state.value !== null) || (ticker.state.loading && ticker.state.value !== null)}
        <p role="status">Actualizando datos</p>
      {/if}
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
            <dd class="mono">{kpi.value}</dd>
            {#if kpi.hint}<dd class="hint">{kpi.hint}</dd>{/if}
          </div>
        {/each}
      </dl>
      {#if summary.state.error}<p role="status">Resumen desactualizado</p>{/if}
    {/if}
  </section>

  <div class="wall-body">
    <section class="wall-panel map-panel" aria-labelledby="wall-map-title">
      <h2 id="wall-map-title">Alertas abiertas por ubicación</h2>
      {#if active.state.value !== null}<OpenAlertsMap incidents={active.state.value} room />
      {:else if active.state.error}<p role="status">No se pudieron cargar las alertas abiertas.</p>
      {:else}<p role="status">Cargando alertas…</p>{/if}
    </section>
    <section class="wall-panel critical" aria-labelledby="wall-critical-title">
      <h2 id="wall-critical-title">Críticas abiertas</h2>
      {#if active.state.error}<p role="status">{active.state.value === null ? 'No se pudieron cargar las críticas' : 'Críticas desactualizadas'}</p>{/if}
      {#if active.state.value === null && !active.state.error}<p role="status">Cargando críticas…</p>{/if}
      {#if active.state.value !== null && critical.length === 0}<p>Sin críticas abiertas</p>{/if}
      <ul class="critical-list">
        {#each critical as item (item.id)}
          <li class:unattended={item.status === 'open'}>
            <div><strong>Crítica</strong><span class="mono">{item.alertId ?? item.id}</span><span class="mono">{duration(item.openedAt, now)}</span></div>
            <h3>{item.alertType ?? 'Tipo de alerta no disponible'}</h3>
            <p>{item.deviceId} · {attentionLabel(item)}</p>
          </li>
        {/each}
      </ul>
      {#if critical.length > 0}<p>Total: {critical.length}</p>{/if}
    </section>
  </div>

  <section aria-labelledby="wall-events-title" class="ticker">
    <h2 id="wall-events-title">Últimos eventos</h2>
    {#if ticker.state.error}<p role="status">{ticker.state.value === null ? 'No se pudo cargar la cinta' : 'Cinta desactualizada'}</p>{/if}
    {#if ticker.state.value === null && !ticker.state.error}<p role="status">Cargando eventos…</p>{/if}
    {#if ticker.state.value?.length === 0}<p>Sin eventos recientes</p>{/if}
    {#if ticker.state.value !== null}
      <ul>
        {#each ticker.state.value as entry (entry.key)}
          <li>
            <time class="mono" datetime={entry.at}>{entry.time}</time>
            {#if entry.simulation}<strong>Simulación ·</strong>{/if}
            {entry.kind === 'closed' ? 'Condición cerrada' : entry.type ?? 'Nueva incidencia'}
            {#if entry.deviceId} · {entry.deviceId}{/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<style>
  .wall { box-sizing: border-box; block-size: 100dvh; min-height: 46rem; padding: 1.7rem 2.25rem; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; gap: 1.25rem; background: var(--bg); }
  h1, h2, h3, p, ul, dl, dd { margin: 0; }
  ul { padding: 0; list-style: none; }
  h1 { font-size: 1.875rem; font-weight: 600; }
  h2 { font-size: 1.3rem; font-weight: 600; }
  .wall-header { display: flex; align-items: center; gap: 1.5rem; }
  .logo { flex: none; display: grid; place-items: center; inline-size: 3.25rem; block-size: 3.25rem; border-radius: .5rem; background: var(--accent); color: white; font-weight: 700; }
  .wall-status { margin-inline-start: auto; text-align: end; }
  .clock { display: grid; justify-items: end; line-height: 1.15; }
  .clock time { font-size: 3rem; font-weight: 600; }
  .clock span, .hint { color: var(--muted); }
  .summary dl { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1rem; }
  .kpi, .wall-panel, .ticker { background: var(--panel); border: 1px solid var(--line); border-radius: .6rem; }
  .kpi { padding: .9rem 1.25rem; min-width: 0; }
  .kpi dt { font-size: 1.25rem; color: var(--muted); }
  .kpi dd.mono { font-size: clamp(2.3rem, 4.6vw, 5.5rem); line-height: 1.1; font-weight: 600; overflow-wrap: anywhere; }
  .kpi[data-tone="critica"] dd.mono { color: var(--crit, #ff7d7d); }
  .kpi[data-tone="relevante"] dd.mono { color: var(--rel, #f2b648); }
  .kpi[data-tone="ok"] dd.mono { color: var(--ok, #5be08e); }
  :global([data-theme="light"]) .kpi[data-tone="critica"] dd.mono { color: var(--crit, #b42318); }
  :global([data-theme="light"]) .kpi[data-tone="relevante"] dd.mono { color: var(--rel, #8a4b00); }
  :global([data-theme="light"]) .kpi[data-tone="ok"] dd.mono { color: var(--ok, #166534); }
  .wall-body { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1.25rem; min-height: 0; }
  .wall-panel { min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: .8rem; padding: 1rem; overflow: auto; }
  .critical { display: flex; flex-direction: column; }
  .critical-list { min-height: 0; overflow: auto; display: grid; align-content: start; gap: .6rem; }
  .critical-list li { border: 1px solid var(--line2); background: var(--panel2); border-radius: .45rem; padding: .6rem .75rem; overflow-wrap: anywhere; }
  .critical-list li.unattended { border-inline-start: .25rem solid var(--crit, #d83242); }
  .critical-list li div { display: flex; flex-wrap: wrap; gap: .5rem; }
  .critical-list li div span:last-child { margin-inline-start: auto; }
  .ticker { display: flex; flex-wrap: wrap; align-items: baseline; gap: .5rem 1rem; padding: .6rem 1rem; }
  .ticker ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem 1rem; flex: 1; }
  .ticker li { min-width: 0; overflow-wrap: anywhere; }
  @media (max-width: 760px) {
    .wall { height: auto; padding: 1rem; }
    .wall-header { flex-wrap: wrap; gap: .5rem 1rem; }
    .clock { justify-items: start; }
    .summary dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .wall-body { grid-template-columns: minmax(0, 1fr); }
    .map-panel { min-height: 24rem; }
    .ticker ul { grid-template-columns: 1fr; flex-basis: 100%; }
  }
</style>
