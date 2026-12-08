<script lang="ts">
  import { formatMxDateTime } from '../lib/format-mx.ts';
import {
  GAP_LOG_TEXT,
  NO_SEVERITY_LOG_TEXT,
  RECOVERED_LOG_TEXT,
  type StoredLogEntry,
} from '../lib/audio-log.ts';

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

<section aria-label="Bitácora de avisos">
  {#if log.length === 0}
    <p>Sin avisos registrados</p>
  {:else}
    <ul>
      {#each log as entry, index (index)}
        <li>
          {#if entry.kind === 'info'}
            <span>{noteText(entry.note)}</span>
          {:else}
            <span>Aviso emitido{#if entry.outcome !== null && entry.outcome !== 'ended'} · {entry.outcome}{/if}</span>
          {/if}
          · <span class="mono" title={entry.at}>{formatMxDateTime(entry.at)}</span>
          · <span class="mono">{entry.deviceId}</span>
          <a
            href={`/incidents/${entry.incidentId}`}
            onclick={(event) => {
              event.preventDefault();
              onNavigate(`/incidents/${entry.incidentId}`);
            }}>{entry.incidentId}</a>
        </li>
      {/each}
    </ul>
  {/if}
</section>
