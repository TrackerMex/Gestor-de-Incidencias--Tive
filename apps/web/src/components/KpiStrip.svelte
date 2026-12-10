<script lang="ts">
  import type { DashboardKpis } from '@/lib/api.ts';

  interface Props {
    kpis: DashboardKpis | null;
    error: string | null;
  }
  let { kpis, error }: Props = $props();

  /** Antigüedad de la más antigua sin atender: `3 h 05 m` desde una hora, `18:00` por debajo. */
  function elapsed(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return hours > 0 ? `${hours} h ${String(rest).padStart(2, '0')} m` : `${rest}:00`;
  }
</script>

<!-- R17: una tarjeta por KPI de #14. La etiqueta y la cifra forman un solo texto accesible («Abiertas: 3»);
     los dos puntos solo se ocultan a la vista. Sin tendencias (R18): el contexto sale de la API. -->
<section aria-label="Resumen del turno" class="kpis">
  {#if error !== null}
    <p class="kpi-state">{error}</p>
  {:else if kpis !== null}
    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Abiertas<span class="sr">:</span>
          <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.openCount}</strong></span
        >
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Críticas<span class="sr">:</span>
          <strong class="mono kpi-valor kpi-crit" data-testid="kpi-valor">{kpis.criticalCount}</strong></span
        >
        <span class="kpi-nota kpi-crit">{kpis.criticalUnattendedCount} sin atender</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Relevantes<span class="sr">:</span>
          <strong class="mono kpi-valor kpi-rel" data-testid="kpi-valor">{kpis.relevantCount}</strong></span
        >
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Ordinarias<span class="sr">:</span>
          <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.ordinaryCount}</strong></span
        >
      </div>
      <div class="kpi-card">
        {#if kpis.oldestUnattended === null}
          <span class="kpi-lbl"
            >Más antigua sin atender<span class="sr">:</span>
            <strong class="mono kpi-valor" data-testid="kpi-valor">—</strong></span
          >
        {:else}
          {@const oldest = kpis.oldestUnattended}
          <div class="kpi-head">
            <span class="kpi-lbl"
              >Más antigua sin atender<span class="sr">:</span>
              <strong class={['mono', 'kpi-valor', oldest.overTarget && 'kpi-crit']} data-testid="kpi-valor"
                >{elapsed(oldest.elapsedMinutes)}</strong
              ></span
            >
            <!-- Posición de la insignia del diseño: solo el estado que da la API (overTarget). -->
            {#if oldest.overTarget}<span class="kpi-badge">Fuera de meta</span>{/if}
          </div>
          {#if oldest.targetMinutes !== null}<span class="kpi-meta">meta [{oldest.targetMinutes} min]</span>{/if}
        {/if}
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Cerradas en el turno<span class="sr">:</span>
          <strong class="mono kpi-valor" data-testid="kpi-valor">{kpis.resolvedInShiftCount}</strong></span
        >
      </div>
    </div>
  {:else}
    <!-- Mientras llegan los KPIs, seis huecos del mismo alto que las tarjetas: la cola no se desplaza (R34). -->
    <div class="kpi-grid">
      <p class="kpi-card kpi-wait">Cargando KPIs…</p>
      {#each [1, 2, 3, 4, 5] as slot (slot)}<div class="kpi-card kpi-wait" aria-hidden="true"></div>{/each}
    </div>
  {/if}
</section>

<style>
  .kpis {
    container-type: inline-size;
    min-width: 0;
  }
  /* Rejilla sin tarjetas huérfanas (R17): 2 columnas; 3 desde 36rem; 6 desde 72rem. */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }
  @container (min-width: 36rem) {
    .kpi-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }
  @container (min-width: 72rem) {
    .kpi-grid {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }
  .kpi-card,
  .kpi-state {
    box-sizing: border-box;
    min-width: 0;
    margin: 0;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius-panel);
  }
  .kpi-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 20px 24px;
    overflow-wrap: anywhere;
  }
  .kpi-state {
    padding: 14px 20px;
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  /* Huecos de carga con el alto medido de una tarjeta con línea de contexto (136 px): la cola no se desplaza (R34). */
  .kpi-wait {
    min-height: 8.5rem;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
  }
  .kpi-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .kpi-head .kpi-lbl {
    flex: 1 1 10rem;
  }
  /* Etiqueta de 14 px en --muted y, debajo, la cifra de 28 px. */
  .kpi-lbl {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--muted);
  }
  .kpi-lbl .kpi-valor {
    color: var(--text);
    white-space: nowrap;
  }
  .kpi-lbl .kpi-crit {
    color: var(--crit);
  }
  .kpi-lbl .kpi-rel {
    color: var(--rel);
  }
  /* Contenedor estrecho (Histórico de Guardia): relleno compacto de 12/16 px y huecos más bajos, para no
     empujar la cola más que la tira de #20. */
  @container (max-width: 35.99rem) {
    .kpi-card {
      gap: 4px;
      padding: 12px 16px;
    }
    .kpi-lbl {
      gap: 2px;
    }
    .kpi-wait {
      min-height: 7.25rem;
    }
  }
  .kpi-nota,
  .kpi-meta {
    font-size: 0.8125rem;
    line-height: 1.125rem;
    color: var(--muted);
  }
  .kpi-nota.kpi-crit {
    color: var(--crit);
  }
  /* «Fuera de meta»: etiqueta crítica fuera de la cifra, con el radio de las etiquetas. */
  .kpi-badge {
    display: inline-flex;
    flex: none;
    align-items: center;
    padding: 0.125rem 0.5rem;
    border-radius: var(--radius-label);
    background: var(--crit-bg);
    color: var(--crit);
    font-size: 0.75rem;
    line-height: 1rem;
    font-weight: 500;
    white-space: nowrap;
  }
</style>
