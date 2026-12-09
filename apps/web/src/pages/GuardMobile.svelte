<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import OpenAlertsMap from '@/components/OpenAlertsMap.svelte';
  import {
    ApiError,
    getCatalog,
    getIncidents,
    getKpis,
    postAttend,
    type DashboardKpis,
    type SessionUser,
  } from '@/lib/api.ts';
  import { extensionPanel } from '@/lib/extension-panel.svelte.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import {
    canAttend,
    guardTab,
    guardTabs,
    guardHref,
    guardHistoryChange,
    guardHistorySearch,
    guardPublicFilters,
  } from '@/lib/mobile-guard.ts';
  import { attentionLabel, duration, loadOpenIncidents } from '@/lib/room-data.ts';
  import { severityLabel, type IncidentSummary } from '@/lib/types.ts';
  import type { StreamStatus } from '@/lib/sse.ts';

  type HistoryInput = { search: string; reloadToken: number; onNavigate: (path: string) => void };
  let {
    href,
    actor,
    onNavigate,
    reloadToken = 0,
    streamStatus = 'conectado',
    history,
  }: {
    href: string;
    actor: Pick<SessionUser, 'id' | 'role'> | null;
    onNavigate?: (href: string) => void;
    reloadToken?: number;
    streamStatus?: StreamStatus;
    history: Snippet<[HistoryInput]>;
  } = $props();

  const items = extensionPanel<IncidentSummary[]>();
  const kpis = extensionPanel<DashboardKpis>();
  let mobile = $state(false);
  const tab = $derived(guardTab(href));
  const historySearch = $derived(guardHistorySearch(href, actor !== null));
  let lastQuery: string | null = null;
  let pending = $state<Record<string, string>>({});
  let notice = $state<{ key: string; message: string } | null>(null);
  // Etiquetas legibles del catálogo (#12): la tarjeta muestra el nombre
  // operativo y conserva el código de Tive en el enlace de detalle.
  let catalogLabels: Record<string, string> = $state({});
  $effect(() => {
    void getCatalog()
      .then((entries) => {
        catalogLabels = Object.fromEntries(entries.map((e) => [e.alertType, e.label]));
      })
      .catch(() => {});
  });
  function typeLabel(alertType: string | null): string | null {
    if (alertType === null) return null;
    return catalogLabels[alertType] ?? alertType;
  }
  const priority = (item: IncidentSummary): number =>
    item.severity === 'critica' ? Number(item.status !== 'open') : 2;
  const incidentOrder = $derived(
    [...(items.state.value ?? [])].sort(
      (a, b) =>
        priority(a) - priority(b) || Date.parse(a.openedAt) - Date.parse(b.openedAt) || a.id.localeCompare(b.id),
    ),
  );

  onMount(() => {
    const query = window.matchMedia('(max-width: 480px)');
    const adjust = () => {
      mobile = query.matches;
    };
    adjust();
    query.addEventListener('change', adjust);
    return () => {
      query.removeEventListener('change', adjust);
      items.dispose();
      kpis.dispose();
    };
  });

  function refresh(currentHref: string): void {
    const current = guardTab(currentHref);
    if (current === 'alertas' || current === 'mapa') {
      const params = current === 'alertas' ? guardPublicFilters(currentHref) : new URLSearchParams();
      const query = params.toString();
      if (lastQuery !== query) {
        items.reset();
        lastQuery = query;
      }
      items.refresh((signal) => loadOpenIncidents(getIncidents, params, signal));
    } else if (lastQuery !== null) {
      items.reset();
      lastQuery = null;
    }
    if (current === 'alertas' || current === 'turno') {
      kpis.refresh((signal) => getKpis(new URLSearchParams({ view: 'all' }), signal));
    } else kpis.dispose();
  }

  $effect(() => {
    const current = href;
    const visible = mobile;
    void reloadToken;
    untrack(() => {
      if (visible) refresh(current);
      else {
        items.reset();
        lastQuery = null;
        kpis.reset();
      }
    });
  });

  function follow(event: MouseEvent, target: string): void {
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
    onNavigate(target);
  }

  function changeHistory(path: string): void {
    const target = guardHistoryChange(path);
    if (onNavigate === undefined) window.location.assign(target);
    else onNavigate(target);
  }

  async function attend(item: IncidentSummary): Promise<void> {
    const viewer = actor;
    if (viewer === null || !canAttend(viewer.role, item.status) || pending[item.id] === viewer.id) return;
    pending[item.id] = viewer.id;
    notice = null;
    try {
      const receipt = await postAttend(item.id, { expectedStatus: 'open', idempotencyKey: crypto.randomUUID() });
      if (mobile && actor?.id === viewer.id) {
        if (items.state.value !== null && receipt.status === 'in_progress') {
          items.state.value = items.state.value.map((current) =>
            current.id === item.id && current.status === 'open' ? { ...current, status: 'in_progress' } : current,
          );
        }
        refresh(href);
      }
    } catch (reason) {
      if (!mobile || actor?.id !== viewer.id) return;
      const code = reason instanceof ApiError ? reason.status : 0;
      if (code === 409) {
        notice = { key: viewer.id, message: 'La incidencia cambió. Se está actualizando la guardia.' };
        refresh(href);
      } else if (code === 403) notice = { key: viewer.id, message: 'No tienes permiso para atender.' };
      else if (code !== 401) notice = { key: viewer.id, message: 'No se pudo atender. Puedes reintentar.' };
    } finally {
      if (pending[item.id] === viewer.id) delete pending[item.id];
    }
  }
</script>

{#if mobile}
  <section class="guard" aria-labelledby="guard-title">
    <header>
      <h1 id="guard-title">Guardia</h1>
      {#if streamStatus === 'reconectando'}<p role="status">Reconectando · Datos posiblemente desactualizados</p>{/if}
    </header>
    {#if tab === 'alertas'}
      <h2>Alertas</h2>
      {#if kpis.state.value !== null && kpis.state.value.criticalUnattendedCount > 0}
        {@const count = kpis.state.value.criticalUnattendedCount}
        <div class="warning" role="status">
          <p><strong class="mono">{count}</strong> {count === 1 ? 'crítica sin atender' : 'críticas sin atender'}</p>
          {#if kpis.state.value.oldestUnattended !== null}
            <p class="shift-age"
              >Más antigua sin atender: {duration(kpis.state.value.oldestUnattended.openedAt, Date.now())}</p
            >
          {/if}
        </div>
      {/if}
      {#if kpis.state.error}<p role="status"
          >{kpis.state.value === null ? 'No se pudo cargar el recuento' : 'Recuento desactualizado'}</p
        >{/if}
      {#if notice !== null && actor?.id === notice.key}<p role="alert">{notice.message}</p>{/if}
      {#if items.state.value === null && !items.state.error}<p role="status">Cargando alertas…</p>{/if}
      {#if items.state.error}
        <p role="status"
          >{items.state.value === null ? 'No se pudieron cargar las alertas' : 'Alertas desactualizadas'}</p
        >
        <button type="button" onclick={() => refresh(href)}>Reintentar</button>
      {/if}
      {#if items.state.value?.length === 0}<p>Sin incidencias abiertas</p>{/if}
      <ul class="cards">
        {#each incidentOrder as item (item.id)}
          {@const detailHref = `/incidents/${encodeURIComponent(item.id)}`}
          <li class="card" class:unattended={item.severity === 'critica' && item.status === 'open'}>
            <div class="card-top">
              <p class="severity" data-severity={item.severity ?? undefined}
                >{severityLabel(item.severity) ?? 'Severidad no disponible'}</p
              >
              <time class="mono" datetime={item.openedAt} title={formatMxDateTime(item.openedAt) + ' · Hora de México'}>
                {duration(item.openedAt, Date.now())}
              </time>
            </div>
            <h3>{typeLabel(item.alertType) ?? 'Tipo de alerta no disponible'}</h3>
            <p class="mono card-ids">
              <span class="field"><span class="field-label">Rastreador</span> {item.deviceId}</span
              >{#if item.shipmentId}
                <span class="field"><span class="field-label">Envío</span> {item.shipmentId}</span>{/if}
            </p>
            <p class="card-state">{attentionLabel(item)}</p>
            <div class="actions">
              {#if actor !== null && canAttend(actor.role, item.status)}
                <button
                  type="button"
                  class="attend"
                  disabled={pending[item.id] === actor.id}
                  onclick={() => void attend(item)}
                >
                  {pending[item.id] === actor.id ? 'Atendiendo…' : 'Atender'}
                </button>
              {/if}
              <a href={detailHref} onclick={(event) => follow(event, detailHref)}
                >Ver detalle<span class="sr-only"> de {item.alertId ?? item.id}</span></a
              >
            </div>
          </li>
        {/each}
      </ul>
    {:else if tab === 'mapa'}
      <h2>Mapa</h2>
      {#if items.state.error}
        <p role="status">{items.state.value === null ? 'No se pudo cargar el mapa' : 'Mapa desactualizado'}</p>
        <button type="button" onclick={() => refresh(href)}>Reintentar</button>
      {/if}
      {#if items.state.value !== null}
        <div class="guard-map"><OpenAlertsMap incidents={items.state.value} {onNavigate} /></div>
      {:else if !items.state.error}<p role="status">Cargando alertas…</p>{/if}
    {:else if tab === 'historico'}
      {@const input = { search: historySearch, reloadToken, onNavigate: changeHistory }}
      <h2>Histórico</h2>
      {@render history(input)}
    {:else}
      <h2>Turno</h2>
      <p>Desde las 00:00 · Hora de México</p>
      {#if kpis.state.error}<p role="status"
          >{kpis.state.value === null ? 'No se pudo cargar el resumen del turno' : 'Resumen desactualizado'}</p
        ><button type="button" onclick={() => refresh(href)}>Reintentar</button>{/if}
      {#if kpis.state.value === null && !kpis.state.error}<p role="status">Cargando resumen…</p>{/if}
      {#if kpis.state.value !== null}
        <dl class="shift">
          <dt>Abiertas</dt><dd>{kpis.state.value.openCount}</dd>
          <dt>Críticas sin atender</dt><dd>{kpis.state.value.criticalUnattendedCount}</dd>
          <dt>Relevantes</dt><dd>{kpis.state.value.relevantCount}</dd>
          <dt>Resueltas en el turno</dt><dd>{kpis.state.value.resolvedInShiftCount}</dd>
        </dl>
      {/if}
    {/if}
    <nav aria-label="Guardia móvil">
      {#each guardTabs as link (link.value)}
        {@const target = guardHref(href, link.value)}
        <a
          href={target}
          aria-current={tab === link.value ? 'page' : undefined}
          onclick={(event) => follow(event, target)}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            {#if link.value === 'alertas'}<path d="M12 3 2 20h20L12 3zM12 10v4m0 3h.01" />
            {:else if link.value === 'mapa'}<path d="M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z" /><circle
                cx="12"
                cy="9"
                r="2.5"
              />
            {:else if link.value === 'historico'}<path d="M3 12a9 9 0 1 0 3-7m-3-2v5h5m4-1v5l3 2" />
            {:else}<path d="M4 20V10m6 10V4m6 16v-7m6 7H2" />{/if}
          </svg>
          {link.label}
        </a>
      {/each}
    </nav>
  </section>
{/if}

<style>
  .guard {
    min-inline-size: 0;
    padding: 0.75rem 0.7rem calc(4rem + env(safe-area-inset-bottom));
    overflow-wrap: anywhere;
    min-width: 0;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
    min-width: 0;
  }
  h1 {
    font-size: 13px;
    font-weight: 500;
    line-height: 18px;
    color: var(--muted);
  }
  h2 {
    font-size: 22px;
    font-weight: 600;
    line-height: 28px;
    letter-spacing: -0.01em;
    margin-block: 0.25rem 0.65rem;
    overflow-wrap: anywhere;
  }
  .warning,
  .card,
  .shift {
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--panel);
    padding: 12px;
  }
  .warning,
  .unattended {
    border-inline-start: 4px solid var(--crit, #d83242);
  }
  .warning strong {
    font-size: 28px;
    line-height: 32px;
    font-weight: 600;
  }
  .warning p {
    overflow-wrap: anywhere;
  }
  .shift-age,
  .card-state {
    color: var(--muted);
    font-size: 13px;
  }
  .card-top {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    align-items: center;
    min-width: 0;
  }
  .card-top time {
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }
  .cards {
    list-style: none;
    padding: 0;
    margin: 0.65rem 0 0;
    display: grid;
    gap: 0.6rem;
    min-width: 0;
  }
  .card {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
  }
  .card h3 {
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
    overflow-wrap: anywhere;
  }
  .card-ids {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .card-ids .field {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .field-label {
    color: var(--muted);
    font-size: 12px;
  }
  .severity {
    justify-self: start;
    border: 1px solid var(--line2);
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 12px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .severity[data-severity='critica'] {
    color: var(--crit, #ff7d7d);
  }
  .severity[data-severity='relevante'] {
    color: var(--rel, #f2b648);
  }
  :global([data-theme='light']) .severity[data-severity='critica'] {
    color: var(--crit, #b42318);
  }
  :global([data-theme='light']) .severity[data-severity='relevante'] {
    color: var(--rel, #8a4b00);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .actions > *,
  nav a,
  button {
    box-sizing: border-box;
    min-inline-size: 44px;
    min-block-size: 44px;
    display: inline-grid;
    place-items: center;
    padding: 0.45rem 0.65rem;
    border-radius: 6px;
  }
  .actions > * {
    flex: 1 1 0;
  }
  .actions > *,
  button {
    border: 1px solid var(--line2);
    color: var(--text);
    background: transparent;
    font: inherit;
    font-size: 14px;
    cursor: pointer;
    transition:
      background-color 120ms ease-out,
      border-color 120ms ease-out;
  }
  .actions > *:hover,
  button:hover {
    background: var(--hover);
  }
  .actions > *:active,
  button:active {
    transform: translateY(1px) scale(0.985);
    transition-duration: 90ms;
  }
  button.attend {
    background: var(--accent);
    color: var(--on-accent, white);
    border-color: transparent;
    font-weight: 600;
  }
  button.attend:hover {
    filter: brightness(1.08);
    background: var(--accent);
  }
  button:disabled {
    opacity: 0.65;
  }
  nav {
    position: fixed;
    z-index: 2;
    inset: auto 0 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 0.25rem 0.25rem calc(0.25rem + env(safe-area-inset-bottom));
    background: var(--panel);
    border-top: 1px solid var(--line);
  }
  nav a {
    color: var(--text);
    font-size: 0.75rem;
    gap: 0.15rem;
    text-decoration: none;
    transition: background-color 120ms ease-out;
  }
  nav a:hover {
    background: var(--hover);
  }
  nav a[aria-current='page'] {
    background: var(--panel2);
    box-shadow: inset 0 2px var(--accent);
    font-weight: 600;
  }
  .shift {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.35rem;
  }
  .shift dd {
    margin: 0;
    font-weight: 600;
  }
  .guard-map {
    min-block-size: 18rem;
    min-width: 0;
  }
  @media (min-width: 481px) {
    .guard {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .actions > *,
    button,
    nav a {
      transition: none;
    }
    .actions > *:active,
    button:active {
      transform: none;
    }
  }
</style>
