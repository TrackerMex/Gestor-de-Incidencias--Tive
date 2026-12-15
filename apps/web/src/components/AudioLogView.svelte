<script lang="ts">
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import { GAP_LOG_TEXT, NO_SEVERITY_LOG_TEXT, RECOVERED_LOG_TEXT, type StoredLogEntry } from '@/lib/audio-log.ts';

  interface Props {
    log: StoredLogEntry[];
    onNavigate: (path: string) => void;
  }

  let { log, onNavigate }: Props = $props();

  const noteText = (note: StoredLogEntry['note']): string => {
    if (note === 'recovered') return RECOVERED_LOG_TEXT;
    if (note === 'gap') return GAP_LOG_TEXT;
    return NO_SEVERITY_LOG_TEXT;
  };
</script>

<section aria-label="Bitácora de avisos" class="audio-log">
  {#if log.length === 0}
    <p class="log-empty">Sin avisos registrados</p>
  {:else}
    <ul>
      {#each log as entry, index (index)}
        <li>
          {#if entry.kind === 'info'}
            <span class="log-kind">{noteText(entry.note)}</span>
          {:else}
            <span class="log-kind"
              >Aviso emitido{#if entry.outcome !== null && entry.outcome !== 'ended'}
                · {entry.outcome}{/if}</span
            >
          {/if}
          <span class="log-meta"
            >· <span class="mono" title={entry.at}>{formatMxDateTime(entry.at)}</span>
            · <span class="mono log-device">{entry.deviceId}</span></span
          >
          <a
            class="log-link"
            href={`/incidents/${entry.incidentId}`}
            onclick={(event) => {
              event.preventDefault();
              onNavigate(`/incidents/${entry.incidentId}`);
            }}>{entry.incidentId}</a
          >
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .audio-log {
    min-width: 0;
    font-size: 0.8125rem;
  }
  .audio-log p,
  .audio-log ul {
    margin: 0;
  }
  .log-empty {
    color: var(--muted);
  }
  .audio-log ul {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .audio-log li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .audio-log li:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .log-kind {
    font-weight: 600;
  }
  .log-meta {
    color: var(--muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .log-device {
    overflow-wrap: anywhere;
  }
  .log-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 4px;
    margin: -6px 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
