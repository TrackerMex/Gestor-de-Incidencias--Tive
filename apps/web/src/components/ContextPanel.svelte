<script lang="ts">
  import L from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { getIncident, getTelemetry } from '@/lib/api.ts';
  import type { Telemetry } from '@/lib/types.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import type { AlertPhase, AlertSeverity } from '@/lib/types.ts';

  interface Props {
    incidentId: string | null;
    reloadToken: number;
    alertLabels: Record<string, string>;
  }
  let { incidentId, reloadToken, alertLabels }: Props = $props();

  type View =
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'ready'; location: Telemetry['location']; severity: AlertSeverity | null; phases: AlertPhase[] }
    | { kind: 'error' };

  let view: View = $state({ kind: 'idle' });
  let requestId = 0;
  let mapEl: HTMLElement | null = $state(null);
  let map: L.Map | null = null;
  let seen = $state({ id: '', token: -1 });

  async function load(id: string): Promise<void> {
    const current = ++requestId;
    view = { kind: 'loading' };
    try {
      const [detail, telemetry] = await Promise.all([getIncident(id), getTelemetry(id)]);
      if (current !== requestId) return;
      view = { kind: 'ready', location: telemetry.location, severity: detail.severity, phases: detail.alerts };
    } catch {
      if (current !== requestId) return;
      view = { kind: 'error' };
    }
  }

  $effect(() => {
    const currentId = incidentId;
    const token = reloadToken;
    if (currentId === null) {
      requestId += 1;
      if (map !== null) {
        map.remove();
        map = null;
      }
      if (seen.id !== '' || seen.token !== token) seen = { id: '', token };
      view = { kind: 'idle' };
      return;
    }
    if (currentId !== seen.id || token !== seen.token) {
      seen = { id: currentId, token };
      void load(currentId);
    }
  });

  // Mapa Leaflet con teselas OSM, atribución visible y pin pulsante del color de la severidad.
  $effect(() => {
    const ready = view.kind === 'ready' ? view : null;
    const el = mapEl;
    if (map !== null) {
      map.remove();
      map = null;
    }
    if (el === null || ready === null || ready.location === null) return;
    const sev = (ready.severity ?? 'ordinaria').toUpperCase();
    const instance = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      keyboard: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      touchZoom: false,
    }).setView([ready.location.latitude, ready.location.longitude], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '',
    }).addTo(instance);
    // Pin pulsante del color de la severidad (maqueta): anillos r26/r14
    // alrededor de un punto r7.
    L.circleMarker([ready.location.latitude, ready.location.longitude], {
      radius: 26,
      interactive: false,
      fill: false,
      opacity: 0.45,
      className: `ring-${sev}`,
    }).addTo(instance);
    L.circleMarker([ready.location.latitude, ready.location.longitude], {
      radius: 14,
      interactive: false,
      fill: false,
      opacity: 0.8,
      className: `ring-${sev}`,
    }).addTo(instance);
    L.circleMarker([ready.location.latitude, ready.location.longitude], {
      radius: 7,
      interactive: false,
      stroke: false,
      className: `pin-pulse pin-${sev}`,
    }).addTo(instance);
    el.removeAttribute('tabindex');
    map = instance;
    return () => {
      instance.remove();
      if (map === instance) map = null;
    };
  });
</script>

<section aria-label="Contexto" class="panel context">
  {#if view.kind === 'idle'}
    <p>Selecciona una incidencia de la cola para ver su ubicación.</p>
  {:else if view.kind === 'loading'}
    <p>Cargando mapa…</p>
  {:else if view.kind === 'error'}
    <p
      >No se pudo cargar el mapa · <button onclick={() => incidentId !== null && void load(incidentId)}
        >Reintentar</button
      ></p
    >
  {:else if view.location === null}
    <p>Ubicación no disponible</p>
  {:else}
    {@const osmUrl = `https://www.openstreetmap.org/?mlat=${view.location.latitude}&mlon=${view.location.longitude}#map=13/${view.location.latitude}/${view.location.longitude}`}
    <div class="panel map-card">
      <div class="map-wrap">
        <div
          bind:this={mapEl}
          class="map-leaf"
          role="img"
          aria-label="Mapa de la ubicación"
          data-lat={view.location.latitude}
          data-lng={view.location.longitude}
        ></div>
        <div class="map-coords mono">Ubicación: {view.location.latitude}, {view.location.longitude}</div>
        <a class="map-osm" href="https://www.openstreetmap.org/copyright" aria-label="OpenStreetMap contributors"
          >© OpenStreetMap</a
        >
      </div>
      <p class="map-foot"
        ><span>Mapa del envío</span> <a href={osmUrl} target="_blank" rel="noreferrer">Abrir mapa completo</a></p
      >
    </div>
  {/if}
  {#if view.kind === 'ready'}
    <div class="panel bitacora">
      <h2>Bitácora</h2>
      {#if view.phases.length === 0}
        <p>Sin eventos registrados.</p>
      {:else}
        <ol>
          {#each view.phases as phase}
            <li>
              <span aria-hidden="true" class="tl-dot"></span>
              <span>
                <span
                  >{phase.isClosed ? 'Cierre' : 'Apertura'} · {phase.alertType === null
                    ? 'sin tipo'
                    : (alertLabels[phase.alertType] ?? phase.alertType)}</span
                >
                <span class="mono">
                  · {phase.occurredAt === null ? 'sin fecha' : formatMxDateTime(phase.occurredAt)}</span
                >
              </span>
            </li>
          {/each}
        </ol>
      {/if}
    </div>
  {/if}
</section>

<style>
  .context {
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: visible;
    background: transparent;
    border: 0;
  }
  .context > p {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 16px 18px;
    margin: 0;
  }
  .map-card {
    overflow: hidden;
  }
  .map-wrap {
    position: relative;
    height: 240px;
    background: var(--map);
  }
  .map-leaf {
    height: 240px;
  }
  .map-coords {
    position: absolute;
    left: 10px;
    bottom: 10px;
    padding: 4px 8px;
    border-radius: 4px;
    background: var(--panel);
    border: 1px solid var(--line);
    font-size: 0.75rem;
  }
  .map-osm {
    position: absolute;
    right: 6px;
    bottom: 6px;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--panel);
    font-size: 0.75rem;
    color: var(--muted);
    text-decoration: none;
  }
  .map-osm:hover {
    text-decoration: underline;
  }
  .map-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    font-size: 0.8125rem;
    margin: 0;
    flex-wrap: wrap;
  }
  .map-foot > span:first-child {
    color: var(--muted);
  }
  .map-foot a {
    font-weight: 600;
  }
  .bitacora {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .bitacora h2 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .bitacora ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .bitacora li {
    display: flex;
    gap: 12px;
    padding-bottom: 12px;
    font-size: 0.8125rem;
  }
  .bitacora li:last-child {
    padding-bottom: 0;
  }
  .bitacora .mono {
    font-size: 0.75rem;
    color: var(--muted);
  }
  .context button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    padding: 0 12px;
    border-radius: 6px;
    border: 1px solid var(--line2);
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
    transition: background-color 120ms ease-out;
  }
  .context button:hover {
    background: var(--hover);
  }
  .tl-dot {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    margin-top: 5px;
    border-radius: 50%;
    background: var(--line2);
  }
  .context button {
    transition: background-color 120ms ease-out;
  }
  .context button:hover {
    background: var(--hover);
  }
  /* Leaflet crea el pin en tiempo de ejecución: selectores globales. */
  :global(.pin-pulse) {
    animation: pin-pulse 2s ease-out infinite;
    transform-box: fill-box;
    transform-origin: center;
  }
  @keyframes pin-pulse {
    0% {
      transform: scale(1);
      opacity: 1;
    }
    70% {
      transform: scale(2.2);
      opacity: 0;
    }
    100% {
      transform: scale(2.2);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(.pin-pulse) {
      animation: none;
    }
    .context button {
      transition: none;
    }
  }
</style>
