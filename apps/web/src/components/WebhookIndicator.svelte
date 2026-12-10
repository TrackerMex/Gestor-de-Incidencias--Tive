<script lang="ts">
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import { webhookUi } from '@/lib/webhook-status-board.svelte.ts';
  import { formatWebhookIndicator } from '@/lib/webhook-status-view.ts';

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
  {@const tone = shown.tone}
  {@const parts = shown.text.split('·').map((s) => s.trim())}
  {@const main = parts[0] ?? shown.text}
  {@const rest = parts.slice(1).join(' · ')}
  <p
    role="status"
    aria-label="Estado del webhook"
    class="mono wh-pill"
    class:warn={tone === 'warn'}
    class:bad={tone === 'bad'}
    title={shown.absoluteMx ?? undefined}
    ><span
      aria-hidden="true"
      class="wh-dot"
      style={tone === 'ok'
        ? 'background: var(--ok)'
        : tone === 'warn'
          ? 'background: var(--rel)'
          : 'background: var(--crit)'}
    ></span><span>{main}</span>{#if rest !== ''}<span class="wh-time">· {rest}</span>{/if}</p
  >
{/if}

<style>
  .wh-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius-control);
    font-size: 0.75rem;
    line-height: 1.125rem;
    margin: 0;
    white-space: nowrap;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 32px;
    box-sizing: border-box;
    overflow: hidden;
    transition:
      background-color var(--motion-hover) ease-out,
      border-color var(--motion-hover) ease-out;
  }
  .wh-pill span:not(.wh-dot):not(.wh-time) {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wh-time {
    color: var(--muted);
    flex: none;
  }
  .wh-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: 0 0 auto;
  }
  .wh-time {
    color: var(--muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .wh-pill {
      transition: none;
    }
  }
</style>
