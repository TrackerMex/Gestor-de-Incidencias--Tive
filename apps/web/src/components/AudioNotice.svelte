<script lang="ts">
  import type { BoardNotice } from '@/lib/audio-board.svelte.ts';

  interface Props {
    notice: BoardNotice | null;
    onNavigate: (path: string) => void;
    onDismiss: () => void;
  }

  let { notice, onNavigate, onDismiss }: Props = $props();
</script>

{#if notice !== null}
  {@const sevKey =
    notice.severity.toLowerCase().includes('crít') || notice.severity.toLowerCase().includes('crit')
      ? 'critica'
      : notice.severity.toLowerCase().includes('relev')
        ? 'relevante'
        : 'ordinaria'}
  <div role="status" aria-label="Último aviso" class="audio-notice" data-severity={sevKey}>
    <p class="notice-text">
      Nueva incidencia {notice.severity}. {notice.alertTypeLabel ?? 'Tipo no disponible'}. Dispositivo {notice.deviceId}.
    </p>
    {#if notice.degraded !== null}<p class="notice-degraded">{notice.degraded}</p>{/if}
    <div class="notice-row">
      <a
        class="notice-link mono"
        href={`/incidents/${notice.incidentId}`}
        onclick={(event) => {
          event.preventDefault();
          onNavigate(`/incidents/${notice.incidentId}`);
        }}>{notice.incidentId}</a
      >
      <button type="button" class="notice-close" onclick={onDismiss}>Cerrar aviso</button>
    </div>
  </div>
{/if}

<style>
  .audio-notice {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border: 1px solid var(--line2);
    border-left: 4px solid var(--accent);
    border-radius: 6px;
    background: var(--panel2);
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }
  .audio-notice[data-severity='critica'] {
    border-left-color: var(--crit);
  }
  .audio-notice[data-severity='relevante'] {
    border-left-color: var(--rel);
  }
  .audio-notice[data-severity='ordinaria'] {
    border-left-color: var(--ord);
  }
  .notice-text,
  .notice-degraded {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .notice-degraded {
    color: var(--muted);
  }
  .notice-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .notice-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 4px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .notice-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 6px;
    border: 1px solid var(--line2);
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
    transition:
      background-color 120ms ease-out,
      border-color 120ms ease-out;
  }
  .notice-close:hover {
    background: var(--hover);
  }
  .notice-close:active {
    transform: translateY(1px) scale(0.985);
    transition-duration: 90ms;
  }
  @media (prefers-reduced-motion: reduce) {
    .notice-close {
      transition: none;
    }
    .notice-close:active {
      transform: none;
    }
  }
</style>
