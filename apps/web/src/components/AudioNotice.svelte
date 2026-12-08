<script lang="ts">
  import type { BoardNotice } from '../lib/audio-board.svelte.ts';

interface Props {
  notice: BoardNotice | null;
  onNavigate: (path: string) => void;
  onDismiss: () => void;
}

let { notice, onNavigate, onDismiss }: Props = $props();
</script>

{#if notice !== null}
  <div role="status" aria-label="Último aviso">
    <p>
      Nueva incidencia {notice.severity}. {notice.alertTypeLabel ?? 'Tipo no disponible'}.
      Dispositivo {notice.deviceId}.
    </p>
    {#if notice.degraded !== null}<p>{notice.degraded}</p>{/if}
    <a
      href={`/incidents/${notice.incidentId}`}
      onclick={(event) => {
        event.preventDefault();
        onNavigate(`/incidents/${notice.incidentId}`);
      }}>{notice.incidentId}</a>
    <button onclick={onDismiss}>Cerrar aviso</button>
  </div>
{/if}
