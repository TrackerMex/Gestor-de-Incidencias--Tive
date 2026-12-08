<script lang="ts">
  import { untrack } from 'svelte';
  import { ApiError, getAuditLog } from '../lib/api.ts';
  import { formatAuditDetail, type AuditLogPage } from '../lib/audit-log-view.ts';
  import { formatMxDateTime } from '../lib/format-mx.ts';
  import { LatestRequest } from '../lib/latest-request.ts';

  let { actorId, canRead }: { actorId: string | null; canRead: boolean } = $props();
  const requests = new LatestRequest();
  type Position = { query: string; cursors: (string | null)[] };
  const start = (): Position => ({ query: '', cursors: [null] });
  let owner = $state<string | null>(null);
  let query = $state('');
  let page = $state<AuditLogPage | null>(null);
  let current = $state<Position>(start());
  let attempted = $state<Position>(start());
  let loading = $state(false);
  let error = $state<string | null>(null);

  async function load(position: Position): Promise<void> {
    if (!canRead || actorId === null) return;
    const viewer = actorId;
    const signal = requests.begin();
    loading = true;
    error = null;
    attempted = position;
    try {
      const result = await getAuditLog(position.query, position.cursors.at(-1) ?? null, signal);
      if (!requests.current(signal) || actorId !== viewer || !canRead) return;
      current = position;
      page = result;
    } catch (reason) {
      if (!requests.current(signal) || actorId !== viewer || !canRead) return;
      if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
        page = null;
        error = 'No tienes acceso a la auditoría';
      } else {
        error = 'No se pudo cargar la auditoría';
      }
    } finally {
      if (requests.current(signal)) loading = false;
    }
  }

  $effect(() => {
    const allowed = canRead && actorId !== null;
    const viewer = actorId;
    requests.cancel();
    owner = allowed ? viewer : null;
    query = '';
    page = null;
    loading = false;
    error = null;
    current = start();
    attempted = start();
    if (allowed) untrack(() => { void load(start()); });
    return () => requests.cancel();
  });

  function search(event: SubmitEvent): void {
    event.preventDefault();
    page = null;
    current = { query: query.trim(), cursors: [null] };
    void load(current);
  }

  function nextPage(): void {
    if (page?.nextCursor == null) return;
    void load({ ...current, cursors: [...current.cursors, page.nextCursor] });
  }

  function previousPage(): void {
    if (current.cursors.length <= 1) return;
    void load({ ...current, cursors: current.cursors.slice(0, -1) });
  }
</script>

{#if canRead && actorId !== null && owner === actorId}
  <section aria-labelledby="audit-log-title" class="panel audit-panel">
    <h1 id="audit-log-title" class="audit-title">Auditoría</h1>
    <form role="search" class="audit-search" onsubmit={search}>
      <label class="sr" for="audit-log-search">Usuario, acción o incidencia</label>
      <input id="audit-log-search" type="search" bind:value={query} maxlength="160" placeholder="Usuario, acción o incidencia" />
      <button type="submit" class="ghost audit-search-btn">Buscar</button>
    </form>
    {#if loading}
      <p role="status">Cargando auditoría…</p>
    {/if}
    {#if error !== null}
      <p role="alert">{error}</p>
      <button type="button" onclick={() => void load(attempted)}>Reintentar</button>
    {/if}
    {#if page !== null}
      {#if page.items.length === 0}
        <p>Sin resultados</p>
      {:else}
        <div class="audit-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha y hora (México)</th>
                <th scope="col">Quién</th>
                <th scope="col">Acción</th>
                <th scope="col">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {#each page.items as item (item.id)}
                <tr>
                  <td class="mono"><time datetime={item.occurredAt}>{formatMxDateTime(item.occurredAt)}</time></td>
                  <td>{item.actor.email}</td>
                  <td>{item.action.label}</td>
                  <td>{formatAuditDetail(item.incidentId, item.detail).join(' · ') || '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
      <nav aria-label="Páginas de auditoría">
        <button type="button" disabled={loading || current.cursors.length <= 1} onclick={previousPage}>Anterior</button>
        <button type="button" disabled={loading || page.nextCursor === null} onclick={nextPage}>Siguiente</button>
      </nav>
    {/if}
  </section>
{/if}

<style>
  .audit-panel {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .audit-panel h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .audit-search {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .audit-search input {
    flex: 1 1 280px;
    min-width: 0;
    height: 36px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--line2);
    background: var(--panel2);
    color: var(--text);
    font: inherit;
    font-size: 13px;
  }
  .audit-search-btn {
    height: 36px;
    padding: 0 14px;
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }
  nav { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
  .audit-table { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 8px 10px; font-size: 13px; text-align: start; overflow-wrap: anywhere; }
  th { border-bottom: 1px solid var(--line, currentColor); white-space: nowrap; }
  tbody tr:last-child td { border-bottom: 0; }
  td:last-child { color: var(--muted, inherit); }
</style>
