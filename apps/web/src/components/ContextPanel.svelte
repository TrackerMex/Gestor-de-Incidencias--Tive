<script lang="ts">
  import L from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { getIncident, getTelemetry } from '../lib/api.ts';
import type { Telemetry } from '../lib/types.ts';
  import { MX_LABEL, formatMxDateTime } from '../lib/format-mx.ts';
  import type { AlertSeverity } from '../lib/types.ts';

  interface Props {
    incidentId: string | null;
    reloadToken: number;
  }
  let { incidentId, reloadToken }: Props = $props();

  type View =
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'ready'; location: Telemetry['location']; severity: AlertSeverity | null }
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
      view = { kind: 'ready', location: telemetry.location, severity: detail.severity };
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
    L.circleMarker([ready.location.latitude, ready.location.longitude], {
      radius: 8,
      interactive: false,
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
    <p>No se pudo cargar el mapa · <button onclick={() => incidentId !== null && void load(incidentId)}>Reintentar</button></p>
  {:else if view.location === null}
    <p>Ubicación no disponible</p>
  {:else}
    <p class="mono">
      Ubicación: {view.location.latitude}, {view.location.longitude}
      {#if view.location.address !== null}· {view.location.address}{/if}
      · <span title={view.location.entryTime}>{formatMxDateTime(view.location.entryTime)}</span>
    </p>
    <div bind:this={mapEl} style="height: 240px;" role="img" aria-label="Mapa de la ubicación" data-lat={view.location.latitude} data-lng={view.location.longitude}></div>
    <p><span>Mapa del envío</span> <span class="mono">{MX_LABEL}</span> <span>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></span></p>
  {/if}
</section>

<style>
  .context {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow: hidden;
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
</style>
