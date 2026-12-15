<script lang="ts">
  import { untrack } from 'svelte';
  import { ApiError, getAuditLog } from '@/lib/api.ts';
  import { formatAuditDetail, type AuditLogPage } from '@/lib/audit-log-view.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import { LatestRequest } from '@/lib/latest-request.ts';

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
    if (allowed)
      untrack(() => {
        void load(start());
      });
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
  <section aria-labelledby="audit-log-title" class="audit-panel">
    <h2 id="audit-log-title">Auditoría</h2>
    <form role="search" class="audit-search" onsubmit={search}>
      <label class="sr" for="audit-log-search">Usuario, acción o incidencia</label>
      <input
        id="audit-log-search"
        type="search"
        bind:value={query}
        maxlength="160"
        placeholder="Usuario, acción o incidencia"
      />
      <button type="submit" class="btn audit-search-btn">Buscar</button>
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
        <div class="adaptive-data audit-table">
          <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
          <table class="adaptive-table" role="table">
            <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
            <thead role="rowgroup">
              <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
              <tr role="row">
                <th role="columnheader" scope="col">Fecha y hora (México)</th>
                <th role="columnheader" scope="col">Quién</th>
                <th role="columnheader" scope="col">Acción</th>
                <th role="columnheader" scope="col">Detalle</th>
              </tr>
            </thead>
            <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
            <tbody role="rowgroup">
              {#each page.items as item (item.id)}
                <!-- svelte-ignore a11y_no_redundant_roles (Preserva la semántica de tabla con display adaptativo) -->
                <tr role="row">
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Fecha y hora (México)</span><div class="cell-value"
                      ><time datetime={item.occurredAt}>{formatMxDateTime(item.occurredAt)}</time></div
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Quién</span><div class="cell-value"
                      >{item.actor.email}</div
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Acción</span><div class="cell-value"
                      >{item.action.label}</div
                    ></td
                  >
                  <td role="cell"
                    ><span class="cell-label" aria-hidden="true">Detalle</span><div class="cell-value"
                      >{formatAuditDetail(item.incidentId, item.detail).join(' · ') || '—'}</div
                    ></td
                  >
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
  /* Una sola columna que nunca crece por su contenido: a 320 px con letra de 20 px, el correo y el UUID más largos
     se parten dentro de la tarjeta en vez de ensancharla y quedar recortados (H2 de la revisión de la fase 3). */
  .audit-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    min-width: 0;
  }
  .audit-table .cell-value {
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0;
    font: 600 var(--type-section) var(--font-ui);
  }
  .audit-search {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    flex-wrap: wrap;
  }
  .audit-search input {
    flex: 1 1 14rem;
    min-width: 0;
    max-width: 29rem;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
  }
  td:last-child {
    color: var(--muted);
  }
  /* A sangre en la tarjeta de Administración (R27): `--bleed` es su relleno horizontal. */
  .audit-table {
    margin-inline: calc(-1 * var(--bleed, 0px));
  }
  @container (width > 37rem) {
    .audit-table :is(th, td):first-child {
      padding-inline-start: var(--bleed, 12px);
    }
    .audit-table :is(th, td):last-child {
      padding-inline-end: var(--bleed, 12px);
    }
  }
  @container (max-width: 37rem) {
    .audit-table tr {
      padding-inline: 8px;
    }
  }
</style>
