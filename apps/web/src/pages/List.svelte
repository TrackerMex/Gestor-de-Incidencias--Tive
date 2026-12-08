<script lang="ts">
  import { getIncidents, type IncidentPage } from '../lib/api.ts';
  import { audioUi, dismissAudioNotice, enableAudioBoard, setAudioMode } from '../lib/audio-board.svelte.ts';
  import type { AudioMode } from '../lib/audio-modes.ts';
  import { MX_LABEL, formatMxDate } from '../lib/format-mx.ts';
  import { severityLabel, statusLabel, type IncidentSummary } from '../lib/types.ts';
  import AudioLogView from '../components/AudioLogView.svelte';
  import AudioNotice from '../components/AudioNotice.svelte';

  const AUDIO_MODES: Array<[AudioMode, string]> = [
    ['all', 'Todas'],
    ['critical-relevant', 'Críticas y relevantes'],
    ['critical', 'Solo críticas'],
    ['muted', 'Silenciada'],
  ];

  interface Props {
    filter: string;
    reloadToken: number;
    onNavigate: (path: string) => void;
  }
  let { filter, reloadToken, onNavigate }: Props = $props();

  type State =
    | { kind: 'loading'; items: IncidentSummary[] }
    | { kind: 'ready'; page: IncidentPage }
    | { kind: 'error'; message: string; items: IncidentSummary[] };

  let view: State = $state({ kind: 'loading', items: [] });
  let requestId = 0;
  let seen = $state({ filter: '∅', token: -1 });

  const FILTERS: Array<[string, string]> = [
    ['', 'Todos'],
    ['open', 'Abiertas'],
    ['in_progress', 'En progreso'],
    ['resolved', 'Resueltas'],
  ];

  function previousItems(): IncidentSummary[] {
    if (view.kind === 'ready') return [...view.page.items];
    return [...view.items];
  }

  const items: IncidentSummary[] = $derived.by(() => {
    if (view.kind === 'ready') return view.page.items;
    return view.items;
  });

  async function load(cursor: string | null, append: boolean): Promise<void> {
    const id = ++requestId;
    const params = new URLSearchParams();
    if (filter !== '') params.set('status', filter);
    params.set('limit', '25');
    if (cursor !== null) params.set('cursor', cursor);
    const previous = previousItems();
    if (!append) view = { kind: 'loading', items: previous };
    try {
      const page = await getIncidents(params);
      if (id !== requestId) return; // Respuesta tardía: no reemplaza el filtro actual.
      view = {
        kind: 'ready',
        page: append ? { items: [...previous, ...page.items], nextCursor: page.nextCursor } : page,
      };
    } catch {
      if (id !== requestId) return;
      view = { kind: 'error', message: 'No se pudo cargar · Reintentar', items: previous };
    }
  }

  function setFilter(next: string): void {
    const url = next === '' ? '/' : `/?status=${next}`;
    onNavigate(url);
  }

  // Recarga por filtro, token SSE o primera carga.
  $effect(() => {
    const currentFilter = filter;
    const currentToken = reloadToken;
    if (currentFilter !== seen.filter || currentToken !== seen.token) {
      seen = { filter: currentFilter, token: currentToken };
      void load(null, false);
    }
  });

  function retry(): void {
    void load(null, false);
  }

  function more(): void {
    if (view.kind === 'ready' && view.page.nextCursor !== null) {
      void load(view.page.nextCursor, true);
    }
  }
</script>

<section aria-label="Avisos audibles">
  <div role="group" aria-label="Modalidad de avisos">
    {#each AUDIO_MODES as [value, label]}
      <button class="chip" aria-pressed={audioUi.mode === value} onclick={() => setAudioMode(value)}>
        {label}
      </button>
    {/each}
  </div>
  {#if !audioUi.audioOn}
    <button onclick={() => void enableAudioBoard()}>Activar audio</button>
  {:else}
    <p>Audio activado</p>
  {/if}
  {#if audioUi.denied}<p role="alert">El navegador denegó el audio: vuelve a pulsar «Activar audio».</p>{/if}
  {#if audioUi.blocked}<p role="alert">Reproducción bloqueada: vuelve a pulsar «Activar audio».</p>{/if}
  {#if audioUi.feedError}<p role="alert">Avisos no disponibles; el listado sigue en vivo.</p>{/if}
  <AudioNotice notice={audioUi.notice} onNavigate={onNavigate} onDismiss={dismissAudioNotice} />
  <button aria-expanded={audioUi.logOpen} onclick={() => { audioUi.logOpen = !audioUi.logOpen; }}>
    Bitácora de avisos ({audioUi.log.length})
  </button>
  {#if audioUi.logOpen}
    <AudioLogView log={audioUi.log} onNavigate={onNavigate} />
  {/if}
</section>

<section aria-label="Lista de incidencias">
  <div role="group" aria-label="Filtrar por estado">
    {#each FILTERS as [value, label]}
      <button class="chip" aria-current={filter === value ? 'true' : 'false'} onclick={() => setFilter(value)}>
        {label}
      </button>
    {/each}
  </div>
  <p class="mono">Apertura en {MX_LABEL}</p>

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
      <p>Sin incidencias</p>
    {:else}
      <ul>
        {#each items as item (item.id)}
          <li class="panel">
            <a href={`/incidents/${item.id}`} onclick={(e) => { e.preventDefault(); onNavigate(`/incidents/${item.id}`); }}>
              {item.id}
            </a>
            <span>{statusLabel(item)}</span>
            {#if item.severity !== null}
              <span>Severidad: {severityLabel(item.severity)}{#if item.catalogPending} · Pendiente de revisión{/if}</span>
            {/if}
            <span class="mono">{item.deviceId}</span>
            {#if item.shipmentId !== null}<span class="mono">{item.shipmentId}</span>{/if}
            <span class="mono" title={item.openedAt}>{formatMxDate(item.openedAt)}</span>
            {#if item.alertType !== null}<span>{item.alertType}</span>{/if}
          </li>
        {/each}
      </ul>
      {#if view.kind === 'ready' && view.page.nextCursor !== null}
        <button onclick={more}>Siguiente</button>
      {/if}
    {/if}
  {/if}
</section>
