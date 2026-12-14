<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import type * as Leaflet from 'leaflet';
  import 'leaflet/dist/leaflet.css';
  import { getTelemetry } from '@/lib/api.ts';
  import { extensionPanel } from '@/lib/extension-panel.svelte.ts';
  import { attentionLabel, loadLocations, type AlertLocation } from '@/lib/room-data.ts';
  import { SEVERITY_LABELS, severityLabel, type IncidentSummary } from '@/lib/types.ts';
  import { onThemeChange, themeColor } from '@/lib/theme-colors.ts';

  let {
    incidents,
    room = false,
    onNavigate,
  }: {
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
  /** Colores de severidad desde los tokens vigentes de `app.css`, leídos al pintar (#25 R1). */
  const pinFor = (sev: string | null): { color: string; radius: number } => {
    if (sev === 'critica') return { color: themeColor('--crit'), radius: 10 };
    if (sev === 'relevante') return { color: themeColor('--rel'), radius: 8 };
    if (sev === 'ordinaria') return { color: themeColor('--ord'), radius: 6 };
    return { color: themeColor('--muted'), radius: 5 };
  };
  /** Cambia con `data-theme`: los pines se repintan con los tokens del tema nuevo, sin recargar ni reencuadrar (R29). */
  let themeTick = $state(0);

  onMount(() => {
    let mounted = true;
    const stopTheme = onThemeChange(() => {
      themeTick += 1;
    });
    void import('leaflet')
      .then((library) => {
        if (mounted) leaflet = library;
      })
      .catch(() => {
        if (mounted) mapError = true;
      });
    return () => {
      mounted = false;
      stopTheme();
      locations.dispose();
    };
  });

  $effect(() => {
    const items = incidents;
    untrack(() =>
      locations.refresh(async (signal) => {
        const previous = new Map((locations.state.value ?? []).map((entry) => [entry.incident.id, entry.location]));
        const next = await loadLocations(items, getTelemetry, signal);
        return next.map((entry) =>
          entry.failed ? { ...entry, location: previous.get(entry.incident.id) ?? null } : entry,
        );
      }),
    );
  });

  // Crear el mapa una sola vez por superficie. Las señales solo actualizan la capa de pines.
  let markers = $state.raw<Leaflet.FeatureGroup>();
  let map = $state.raw<Leaflet.Map>();
  $effect(() => {
    if (leaflet === undefined || host === undefined) return;
    const L = leaflet;
    const instance = L.map(host, {
      zoomControl: !room,
      dragging: !room,
      touchZoom: !room,
      doubleClickZoom: !room,
      scrollWheelZoom: false,
      boxZoom: !room,
      keyboard: !room,
    }).setView([23.6, -102.5], 5);
    instance.attributionControl.setPrefix(false);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(instance);

    tiles.on('loading', () => {
      tileError = false;
    });
    tiles.on('tileerror', () => {
      tileError = true;
    });
    markers = L.featureGroup().addTo(instance);
    map = instance;
    const resize = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    resize.observe(host);
    return () => {
      resize.disconnect();
      instance.remove();
    };
  });

  /** Pines pintados con su severidad, para que el tema los repinte en su sitio (ver el efecto siguiente). */
  let painted: Array<{ marker: Leaflet.CircleMarker; severity: string | null }> = [];

  $effect(() => {
    const L = leaflet;
    const instance = map;
    const group = markers;
    if (L === undefined || instance === undefined || group === undefined) return;
    group.clearLayers();
    painted = [];
    // R29: relleno opaco del color de severidad y contorno opaco de 2 px en --pin-halo, que lo separa de la
    // tesela y de otros pines en los dos temas.
    const halo = themeColor('--pin-halo');
    for (const { incident, location } of visible) {
      if (location === null) continue;
      const { color, radius } = pinFor(incident.severity);
      const marker = L.circleMarker([location.latitude, location.longitude], {
        radius,
        color: halo,
        opacity: 1,
        fillColor: color,
        fillOpacity: 1,
        weight: 2,
        interactive: !room,
      }).addTo(group);
      painted.push({ marker, severity: incident.severity });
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

  // El tema solo cambia colores: repinta cada pin con `setStyle`, sin vaciar la capa ni llamar a `fitBounds`, así
  // que el zoom y el encuadre del usuario se conservan (H5 de la revisión de la fase 3). Las señales sí reencuadran.
  $effect(() => {
    void themeTick;
    const halo = themeColor('--pin-halo');
    for (const { marker, severity } of painted) marker.setStyle({ color: halo, fillColor: pinFor(severity).color });
  });

  function follow(event: MouseEvent, href: string): void {
    if (
      onNavigate === undefined ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    onNavigate(href);
  }
</script>

<div class="open-map" class:room>
  <ul class="legend" aria-label="Leyenda de severidad">
    {#each Object.entries(SEVERITY_LABELS) as [key, label] (key)}
      <!-- En el muro, la leyenda muestra el pin que explica (relleno y contorno de R29) con texto de sala (R28). -->
      <li>
        {#if room}<span class="legend-pin" data-severity={key} aria-hidden="true"></span>{label}{:else}<span
            class="sev"
            data-severity={key}>{label}</span
          >{/if}
      </li>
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
    {#if visible.length === 0 && !locations.state.loading && !locations.state.error}<p>Sin incidencias con ubicación</p
      >{/if}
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
              {#if entry.failed}
                · Ubicación desactualizada{/if}
            {:else if entry.failed}
              · No se pudo cargar la ubicación
            {:else}
              · Ubicación no disponible{/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .open-map {
    height: 100%;
    min-height: 0;
    display: grid;
    grid-template-rows: auto minmax(200px, 1fr) auto;
    gap: 0.55rem;
    min-width: 0;
  }
  .map-frame {
    position: relative;
    min-height: 0;
    min-width: 0;
    background: var(--panel2);
    border: 1px solid var(--line);
    border-radius: var(--radius-field);
    overflow: hidden;
  }
  .map-host {
    height: 100%;
    min-height: 14rem;
    isolation: isolate;
    z-index: 0;
    border-radius: var(--radius-field);
    min-width: 0;
  }
  .map-frame p {
    position: absolute;
    top: 0.5rem;
    left: 0.5rem;
    right: 0.5rem;
    z-index: 1;
    padding: 0.4rem 0.6rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-field);
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }
  ul {
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    font-size: 0.8125rem;
    color: var(--muted);
    min-width: 0;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 24px;
  }
  .room .legend {
    color: var(--text);
  }
  .legend-pin {
    flex: none;
    width: 12px;
    height: 12px;
    border: 2px solid var(--pin-halo);
    border-radius: 50%;
    background: var(--muted);
  }
  .legend-pin[data-severity='critica'] {
    background: var(--crit);
  }
  .legend-pin[data-severity='relevante'] {
    background: var(--rel);
  }
  .legend-pin[data-severity='ordinaria'] {
    background: var(--ord);
  }
  .locations {
    overflow-wrap: anywhere;
    min-width: 0;
    font-size: 0.8125rem;
  }
  .room .locations {
    max-block-size: 5.5rem;
    overflow: auto;
  }
  .locations li {
    padding: 0.2rem 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .locations a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 4px;
    margin: -4px 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* Escala de sala del muro desde 1440 px (R28): leyenda y ubicaciones de 20 px. */
  @media (min-width: 1440px) {
    .room :is(.legend, .locations) {
      font: var(--type-wall-body) var(--font-ui);
    }
    .room .legend-pin {
      width: 16px;
      height: 16px;
    }
    .room .map-host {
      min-height: 12rem;
    }
  }
  /* Con movimiento reducido, las teselas aparecen sin el fundido de Leaflet, que fija la opacidad en el elemento,
     en Guardia · Mapa y en el muro (R6). */
  @media (prefers-reduced-motion: reduce) {
    .map-host {
      scroll-behavior: auto;
    }
    .map-host :global(.leaflet-tile-loaded) {
      opacity: 1 !important;
    }
  }
</style>
