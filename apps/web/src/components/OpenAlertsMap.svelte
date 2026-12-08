<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type * as Leaflet from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { getTelemetry } from '../lib/api.ts';
  import { extensionPanel } from '../lib/extension-panel.svelte.ts';
  import { attentionLabel, loadLocations, type AlertLocation } from '../lib/room-data.ts';
  import { SEVERITY_LABELS, severityLabel, type IncidentSummary } from '../lib/types.ts';

  let { incidents, room = false, onNavigate }: {
    incidents: readonly IncidentSummary[];
    room?: boolean;
    onNavigate?: (href: string) => void;
  } = $props();

  const locations = extensionPanel<AlertLocation[]>();
  const visible = $derived.by(() => {
    const ids = new Set(incidents.map(({ id }) => id));
    return (locations.state.value ?? []).filter(({ incident }) => ids.has(incident.id));
  });
  let host = $state<HTMLDivElement>();
  let leaflet = $state.raw<typeof Leaflet>();
  let tileError = $state(false);
  let mapError = $state(false);
  const pin = {
    critica: { color: '#d83242', radius: 10 },
    relevante: { color: '#c27809', radius: 8 },
    ordinaria: { color: '#657c9a', radius: 6 },
    unknown: { color: '#65717d', radius: 5 },
  };

  onMount(() => {
    let mounted = true;
    void import('leaflet').then((library) => {
      if (mounted) leaflet = library;
    }).catch(() => {
      if (mounted) mapError = true;
    });
    return () => {
      mounted = false;
      locations.dispose();
    };
  });

  $effect(() => {
    const items = incidents;
    untrack(() => locations.refresh(async (signal) => {
      const previous = new Map((locations.state.value ?? []).map((entry) => [entry.incident.id, entry.location]));
      const next = await loadLocations(items, getTelemetry, signal);
      return next.map((entry) => entry.failed
        ? { ...entry, location: previous.get(entry.incident.id) ?? null }
        : entry);
    }));
  });

  // Crear el mapa una sola vez por superficie. Las señales solo actualizan la capa de pines.
  let markers = $state.raw<Leaflet.FeatureGroup>();
  let map = $state.raw<Leaflet.Map>();
  $effect(() => {
    if (leaflet === undefined || host === undefined) return;
    const L = leaflet;
    const instance = L.map(host, {
      zoomControl: !room, dragging: !room, touchZoom: !room, doubleClickZoom: !room,
      scrollWheelZoom: false, boxZoom: !room, keyboard: !room,
    }).setView([23.6, -102.5], 5);
    instance.attributionControl.setPrefix(false);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(instance);

    tiles.on('loading', () => { tileError = false; });
    tiles.on('tileerror', () => { tileError = true; });
    markers = L.featureGroup().addTo(instance);
    map = instance;
    const resize = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    resize.observe(host);
    return () => {
      resize.disconnect();
      instance.remove();
    };
  });

  $effect(() => {
    const L = leaflet;
    const instance = map;
    const group = markers;
    if (L === undefined || instance === undefined || group === undefined) return;
    group.clearLayers();
    for (const { incident, location } of visible) {
      if (location === null) continue;
      const { color, radius } = pin[incident.severity ?? 'unknown'];
      const marker = L.circleMarker([location.latitude, location.longitude], {
        radius, color, fillColor: color, fillOpacity: 0.8, weight: 2, interactive: !room,
      }).addTo(group);
      const label = `${severityLabel(incident.severity) ?? 'Severidad no disponible'} · ${incident.deviceId}`;
      marker.getElement()?.setAttribute('aria-hidden', 'true');
      if (!room) {
        const content = document.createElement('span');
        content.textContent = label;
        marker.bindTooltip(content);
      }
    }
    const bounds = group.getBounds();
    if (bounds.isValid()) instance.fitBounds(bounds, { padding: [26, 26], maxZoom: 13, animate: false });
  });

  function follow(event: MouseEvent, href: string): void {
    if (onNavigate === undefined || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(href);
  }
</script>

<div class="open-map" class:room>
  <ul class="legend" aria-label="Leyenda de severidad">
    {#each Object.entries(SEVERITY_LABELS) as [key, label]}
      <li><i data-severity={key} aria-hidden="true"></i>{label}</li>
    {/each}
  </ul>
  <div class="map-frame">
    <div class="map-host" role="region" aria-label="Mapa de alertas abiertas" bind:this={host}></div>
    {#if mapError}
      <p role="status">Mapa no disponible</p>
      <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
    {:else if tileError}
      <p role="status">No se pudieron cargar algunas teselas. Las ubicaciones están disponibles abajo.</p>
    {/if}
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (La región desplazable del muro necesita foco para manejarse con teclado.) -->
  <div class="locations" role="region" aria-label="Ubicaciones de las alertas" tabindex={room ? 0 : undefined}>
    {#if locations.state.loading && locations.state.value === null}<p role="status">Cargando ubicaciones…</p>{/if}
    {#if locations.state.error}<p role="status">No se pudieron actualizar las ubicaciones.</p>{/if}
    {#if visible.length === 0 && !locations.state.loading && !locations.state.error}<p>Sin incidencias con ubicación</p>{/if}
    {#if visible.length > 0}
      <ul>
        {#each visible as entry (entry.incident.id)}
          {@const href = `/incidents/${encodeURIComponent(entry.incident.id)}`}
          <li>
            {#if room}<strong>{entry.incident.deviceId}</strong>
            {:else}<a {href} onclick={(event) => follow(event, href)}>{entry.incident.deviceId}</a>{/if}
            · {severityLabel(entry.incident.severity) ?? 'Severidad no disponible'} · {attentionLabel(entry.incident)}
            {#if entry.location !== null}
              · {entry.location.address ?? `${entry.location.latitude}, ${entry.location.longitude}`}
              {#if entry.failed} · Ubicación desactualizada{/if}
            {:else if entry.failed} · No se pudo cargar la ubicación
            {:else} · Ubicación no disponible{/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .open-map { height: 100%; min-height: 0; display: grid; grid-template-rows: auto minmax(200px, 1fr) auto; gap: .55rem; }
  .map-frame { position: relative; min-height: 0; background: var(--panel2); }
  .map-host { height: 100%; min-height: 14rem; isolation: isolate; z-index: 0; border-radius: .4rem; }
  .map-frame p { position: absolute; top: .5rem; left: .5rem; right: .5rem; z-index: 1; padding: .4rem; background: var(--panel); }
  ul { padding: 0; margin: 0; list-style: none; }
  .legend { display: flex; flex-wrap: wrap; gap: .25rem 1rem; }
  .legend li { display: flex; align-items: center; gap: .35rem; }
  i { display: inline-block; border-radius: 50%; width: .65rem; height: .65rem; }
  i[data-severity="critica"] { background: #d83242; width: .9rem; height: .9rem; }
  i[data-severity="relevante"] { background: #c27809; width: .75rem; height: .75rem; }
  i[data-severity="ordinaria"] { background: #657c9a; }
  .locations { overflow-wrap: anywhere; }
  .room .locations { max-block-size: 5.5rem; overflow: auto; }
  .locations li { padding: .2rem 0; }
</style>
