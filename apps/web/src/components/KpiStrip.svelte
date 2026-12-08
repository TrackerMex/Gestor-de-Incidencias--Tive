<script lang="ts">
  import type { DashboardKpis } from '../lib/api.ts';

  interface Props {
    kpis: DashboardKpis | null;
    error: string | null;
  }
  let { kpis, error }: Props = $props();
</script>

<section aria-label="Resumen del turno">
  {#if error !== null}
    <p>{error}</p>
  {:else if kpis !== null}
    <div class="kpi-grid">
      <div class="kpi-card">
        <span>Abiertas: <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.openCount}</strong></span>
      </div>
      <div class="kpi-card">
        <span
          >Críticas: <strong class="mono kpi-valor kpi-crit" data-testid="kpi-valor">{kpis.criticalCount}</strong></span
        >
        <span class="kpi-nota kpi-crit-note">{kpis.criticalUnattendedCount} sin atender</span>
      </div>
      <div class="kpi-card">
        <span>Relevantes: <strong class="mono kpi-valor kpi-rel" data-testid="kpi-valor">{kpis.relevantCount}</strong></span>
      </div>
      <div class="kpi-card">
        <span>Ordinarias: <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.ordinaryCount}</strong></span>
      </div>
      <div class="kpi-card">
        {#if kpis.oldestUnattended === null}
          <span class="kpi-top">Más antigua sin atender</span>
          <strong class="mono kpi-valor" data-testid="kpi-valor">—</strong>
        {:else}
          {@const oldestMins = kpis.oldestUnattended.elapsedMinutes}
          {@const oldestH = Math.floor(oldestMins / 60)}
          {@const oldestM = oldestMins % 60}
          {@const oldestOver = kpis.oldestUnattended.overTarget}
          <span class="kpi-top">Más antigua sin atender</span>
          <span class="kpi-oldest"
            ><strong class="mono kpi-valor" class:kpi-crit={oldestOver} data-testid="kpi-valor"
              >{oldestH > 0 ? `${oldestH} h ${String(oldestM).padStart(2, '0')} m` : `${oldestM}:00`}</strong
            >{#if kpis.oldestUnattended.targetMinutes !== null}
              <span class="kpi-meta">meta [{kpis.oldestUnattended.targetMinutes} min]</span>{/if}</span
          >
        {/if}
      </div>
      <div class="kpi-card">
        <span>Cerradas en el turno: <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.resolvedInShiftCount}</strong></span>
      </div>
    </div>
  {:else}
    <p>Cargando KPIs…</p>
  {/if}
</section>

<style>
  section[aria-label='Resumen del turno'] {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
  }
  .kpi-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0;
    background: var(--panel);
  }
  .kpi-grid .kpi-card {
    flex: 1 1 160px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    padding: 14px 20px;
    font-size: 12px;
    color: var(--muted);
    background: transparent;
    border: 0;
    border-right: 1px solid var(--line);
    border-radius: 0;
  }
  .kpi-grid .kpi-card:last-child {
    border-right: 0;
  }
  /* Etiqueta arriba (12 px) y valor grande debajo (maqueta). El texto
     accesible sigue siendo «Abiertas: 3» en un solo nodo. */
  .kpi-card > span:first-child {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .kpi-top {
    font-size: 12px;
    color: var(--muted);
  }
  .kpi-oldest {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .kpi-oldest .kpi-valor {
    white-space: nowrap;
  }
  .kpi-meta {
    font-size: 12px;
    color: var(--muted);
  }
  .kpi-card .kpi-valor {
    font-size: 26px;
  }
  .kpi-crit {
    color: var(--crit);
  }
  .kpi-rel {
    color: var(--rel);
  }
  .kpi-nota {
    font-size: 12px;
  }
  .kpi-crit-note {
    color: var(--crit);
  }
</style>
