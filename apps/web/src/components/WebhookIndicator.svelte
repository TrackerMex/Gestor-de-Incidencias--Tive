<script lang="ts">
  import { formatMxDateTime } from '../lib/format-mx.ts';
  import { webhookUi } from '../lib/webhook-status-board.svelte.ts';
  import { formatWebhookIndicator } from '../lib/webhook-status-view.ts';

  interface Props {
    /** `true` mientras el SSE de #11 está reconectando (estado desactualizado). */
    disconnected: boolean;
  }

  let { disconnected }: Props = $props();

  const shown = $derived.by(() => {
    const base = webhookUi.view === null ? 0 : (webhookUi.view.ageSeconds ?? 0);
    return formatWebhookIndicator(webhookUi.view, base + webhookUi.tick, disconnected);
  });
</script>

{#if shown !== null}
  <p
    role="status"
    aria-label="Estado del webhook"
    class:mono={true}
    class:warn={shown.tone === 'warn'}
    class:bad={shown.tone === 'bad'}
    title={shown.absoluteMx ?? undefined}
  >{shown.text}</p>
{/if}
