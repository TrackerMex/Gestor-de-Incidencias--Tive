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
     los dos puntos solo se ocultan a la vista. Sin tendencias (R18): el contexto sale de la API.
     Mientras llegan los KPIs se pintan las mismas tarjetas con «…» en la cifra y las líneas de contexto
     reservadas: la reserva mide lo mismo que la carga a cualquier ancho y tamaño de letra y la cola no se
     desplaza (R34). La insignia y la meta de la más antigua también reservan su sitio cuando no aplican. -->
<section aria-label="Resumen del turno" class="kpis">
  {#if error !== null}
    <p class="kpi-state">{error}</p>
  {:else}
    {@const waiting = kpis === null}
    {@const oldest = kpis?.oldestUnattended ?? null}
    {#snippet figure(value: string | number, tone: string | false = false)}
      <strong class={['mono', 'kpi-valor', waiting ? 'kpi-ph' : tone]} data-testid={waiting ? undefined : 'kpi-valor'}
        >{waiting ? '…' : value}</strong
      >
    {/snippet}
    {#if waiting}<p class="sr">Cargando KPIs…</p>{/if}
    <div class="kpi-grid" aria-hidden={waiting ? 'true' : undefined}>
      <div class="kpi-card">
        <span class="kpi-lbl">Abiertas<span class="sr">:</span> {@render figure(kpis?.openCount ?? 0)}</span>
        <!-- Comparte fila con Críticas en las tres rejillas: su línea no cambia el alto de la fila. -->
        {#if waiting}<span class="kpi-nota kpi-wait-text">Cargando KPIs…</span>{/if}
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Críticas<span class="sr">:</span> {@render figure(kpis?.criticalCount ?? 0, 'kpi-crit')}</span
        >
        <span class={['kpi-nota', 'kpi-crit', waiting && 'kpi-hold']}
          >{kpis?.criticalUnattendedCount ?? 0} sin atender</span
        >
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Relevantes<span class="sr">:</span> {@render figure(kpis?.relevantCount ?? 0, 'kpi-rel')}</span
        >
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl">Ordinarias<span class="sr">:</span> {@render figure(kpis?.ordinaryCount ?? 0)}</span>
      </div>
      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-lbl"
            >Más antigua sin atender<span class="sr">:</span>
            {@render figure(
              oldest === null ? '—' : elapsed(oldest.elapsedMinutes),
              oldest?.overTarget === true && 'kpi-crit',
            )}</span
          >
          <!-- Posición de la insignia del diseño: solo el estado que da la API (overTarget). -->
          <span class={['kpi-badge', oldest?.overTarget !== true && 'kpi-hold']}>Fuera de meta</span>
        </div>
        <span class={['kpi-meta', (oldest === null || oldest.targetMinutes === null) && 'kpi-hold']}
          >meta [{oldest?.targetMinutes ?? 0} min]</span
        >
      </div>
      <div class="kpi-card">
        <span class="kpi-lbl"
          >Cerradas en el turno<span class="sr">:</span> {@render figure(kpis?.resolvedInShiftCount ?? 0)}</span
        >
      </div>
    </div>
  {/if}
</section>

<style>
  .kpis {
    container: kpis / inline-size;
    min-width: 0;
  }
  /* Rejilla sin tarjetas huérfanas (R17): 2 columnas; 3 desde 36rem; 6 desde 72rem. */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }
  @container kpis (min-width: 36rem) {
    .kpi-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }
  @container kpis (min-width: 72rem) {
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
    container: kpi-card / inline-size;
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
  /* Cifra de espera y líneas que no aplican: ocupan su sitio sin verse (R34). */
  .kpi-lbl .kpi-ph {
    color: var(--muted);
  }
  .kpi-hold {
    visibility: hidden;
  }
  /* «Fuera de meta» bajo la cifra y, si la tarjeta mide 18rem o más, arriba a la derecha (posición de la
     insignia del diseño). El umbral va en rem y no depende de las métricas de la fuente: el alto de la
     tarjeta no cambia cuando Inter sustituye a la fuente de reserva (R34). */
  .kpi-head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    min-width: 0;
  }
  .kpi-head .kpi-lbl {
    max-width: 100%;
  }
  @container kpi-card (min-width: 18rem) {
    .kpi-head {
      flex-direction: row;
      justify-content: space-between;
    }
    .kpi-head .kpi-lbl {
      flex: 1 1 auto;
    }
  }
  .kpi-wait-text {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  @container kpis (max-width: 35.99rem) {
    .kpi-card {
      gap: 4px;
      padding: 12px 16px;
    }
    .kpi-lbl {
      gap: 2px;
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
