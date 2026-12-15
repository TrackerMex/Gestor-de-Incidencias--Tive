<script lang="ts">
  import { alertLabel, alertUnit, searchText } from '@/lib/alert-label.ts';
  import type { Evidence, Report, Settings, Stage, Status } from '@/lib/supervision-types.ts';
  import {
    coverageNames,
    countLegs,
    mexicoTime,
    order,
    settingsDiffer,
    stageNames,
    stages,
    stateNames,
    valueText,
  } from '@/lib/supervision-view.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  let { report, endMs, partial }: { report: Report; endMs: number; partial: boolean } = $props();
  const titles = {
    presets: 'Presets',
    devices: 'Dispositivos',
    legs: 'Envíos',
    duplicates: 'Posibles duplicados',
  } as const;
  type Panel = keyof typeof titles;
  const panels = Object.keys(titles) as Panel[];
  const metrics = ['battery', 'light'] as const;
  const sensor = { battery: 'Batería', light: 'Luz' };
  let panel = $state<Panel>('legs');
  let query = $state('');
  let stateFilter = $state('');
  let condition = $state<Status | ''>('');
  let stage = $state<Stage>('transit');
  let take = $state(25);
  let counts = $derived({
    presets: report.presets.length,
    devices: report.devices.length,
    legs: new Set(report.legs.map((l) => l.shipment)).size,
    duplicates: report.duplicates.length,
  });
  const legCount = $derived(countLegs(report.legs));
  let urgent = $derived(new Set(report.legs.filter((l) => l.priority).map((l) => l.shipment)).size);
  let needle = $derived(searchText(query));
  function matches(...parts: string[]) {
    return parts.some((part) => searchText(part).includes(needle));
  }
  function statusMatches(row: Evidence, step: Stage | null) {
    if (!condition) return true;
    if (!step) return condition === 'unknown';
    return metrics.some((type) => row[step][type].status === condition);
  }
  const legs = $derived(
    report.legs
      .filter(
        (l) =>
          (stateFilter === 'priority' ? l.priority : !stateFilter || l.state === stateFilter) &&
          matches(l.shipment, l.device, l.leg) &&
          statusMatches(l.combined, l.stage),
      )
      .sort((a, b) => order(a) - order(b)),
  );
  const devices = $derived(report.devices.filter((d) => matches(d.device) && statusMatches(d.evidence, stage)));
  const presets = $derived(
    report.presets.filter((p) =>
      matches(
        p.name,
        p.alias,
        ...[...p.list.triggers, ...(p.detail?.triggers ?? [])].flatMap((t) =>
          t.type ? [t.type, alertLabel(t.type)] : [],
        ),
      ),
    ),
  );
  const groups = $derived(
    report.duplicates.filter((g) => matches(g.shipment, g.device, g.type, alertLabel(g.type), ...g.presets)),
  );
  const found = $derived(
    { legs: legs.length, devices: devices.length, presets: presets.length, duplicates: groups.length }[panel],
  );

  function open(key: Panel) {
    panel = key;
    query = '';
    stateFilter = '';
    condition = '';
    stage = 'transit';
    take = 25;
  }
</script>

{#snippet badge(status: Status)}
  <span class="flag" data-state={status}>{coverageNames[status]}</span>
{/snippet}

{#snippet pair(row: Evidence, step: Stage | null)}
  {#each metrics as type}
    <span class="reading"
      ><span class="meta">{sensor[type]}</span>{@render badge(step ? row[step][type].status : 'unknown')}</span
    >
  {/each}
{/snippet}

{#snippet breakdown(label: string, row: Evidence)}
  <div class="breakdown">
    <h5>{label}</h5>
    {#each stages as step}
      <div class="matrix">
        <strong>{stageNames[step]}</strong>
        {#each metrics as type}
          {@const f = row[step][type]}
          <div class="reading">
            <span>{sensor[type]}</span>
            {@render badge(f.status)}
            <span class="meta">{f.reason}</span>
            {#if f.rules.length}<span>{f.rules.join(' · ')}</span>{/if}
          </div>
        {/each}
      </div>
    {/each}
  </div>
{/snippet}

{#snippet config(label: string, settings: Settings | null)}
  <div class="config">
    <h5>{label}</h5>
    {#if settings}
      <p>Destinatarios · {valueText(settings.assignees)}</p>
      <p>Notificar al activar · {valueText(settings.notifyWhenActive)}</p>
      <p>Notificar a todos · {valueText(settings.notifyAllCollaborators)}</p>
      {#each settings.triggers as trigger}
        <div class="trigger">
          <strong>{trigger.type ? alertLabel(trigger.type) : 'Tipo por verificar'}</strong>
          <p>Umbral · {valueText(trigger.triggerValue)} {alertUnit(trigger.triggerUnit, trigger.triggerValue)}</p>
          <p
            >Demora · {valueText(trigger.intervalDelay)}
            {alertUnit(trigger.intervalDelayUnit, trigger.intervalDelay)}</p
          >
          <p>Habilitado · {valueText(trigger.enabled)}</p>
          <p>Origen · {valueText(trigger.isActiveAtOrigin)}</p>
          <p>Tránsito · {valueText(trigger.isActiveInTransit)}</p>
          <p>Destino · {valueText(trigger.isActiveAtDestination)}</p>
        </div>
      {:else}<p class="meta">Sin activadores identificados.</p>{/each}
    {:else}<p class="meta">Detalle no disponible.</p>{/if}
  </div>
{/snippet}

<div class="report">
  <div role="group" aria-label="Indicadores" class="metrics">
    {#each panels as key}
      <button class="btn metric" aria-pressed={panel === key} onclick={() => open(key)}>
        <span>{titles[key]}</span>
        <strong class="mono">{counts[key]}</strong>
        <span class="meta">
          {#if key === 'legs'}{legCount}
            {legCount === 1 ? 'tramo' : 'tramos'} · {urgent}
            {urgent === 1 ? 'envío prioritario' : 'envíos prioritarios'}
          {:else if key === 'devices'}Asignación directa
          {:else if key === 'duplicates'}{counts.duplicates === 1 ? 'Grupo' : 'Grupos'} en 24 h
          {:else}{counts.presets === 1 ? 'Configuración' : 'Configuraciones'}{/if}
        </span>
      </button>
    {/each}
  </div>
  <h4>{titles[panel]}</h4>
  {#if partial}<p class="note">Resultados parciales. Pueden faltar datos en los conteos.</p>{/if}
  {#if panel === 'legs'}
    <p class="meta"
      >Solo se priorizan envíos activos con una falta confirmada en el dispositivo y el tramo para la etapa actual. Abre
      cada fila para comparar las reglas.</p
    >
  {:else if panel === 'devices'}
    <p class="meta"
      >Las asignaciones directas se muestran por etapa. Consulta los envíos para revisar también los tramos.</p
    >
  {:else if panel === 'duplicates'}
    <p>REST · {mexicoTime(endMs - 86400000)} a {mexicoTime(endMs)} · Hora de México</p>
    <p
      >Dispositivos · {report.alerts.devices} · Envíos · {report.alerts.shipments} · Alertas únicas · {report.alerts
        .unique} · Evidencia insuficiente · {report.alerts.insufficient}</p
    >
    <p class="meta"
      >Se agrupan alertas de distintos presets con el mismo envío, dispositivo, tipo e instante de creación. La
      recepción por webhook queda sin confirmar.</p
    >
  {:else}
    <p class="meta">Abre un preset para comparar los activadores y las notificaciones de la lista y el detalle.</p>
  {/if}
  <div class="filters">
    <label class="search"
      >Buscar<input
        type="search"
        aria-label="Buscar"
        placeholder={panel === 'presets'
          ? 'Nombre o activador'
          : panel === 'devices'
            ? 'Dispositivo'
            : 'Envío o dispositivo'}
        bind:value={query}
        oninput={() => (take = 25)}
      /></label
    >
    {#if panel === 'legs'}
      <label
        >Estado<select bind:value={stateFilter} onchange={() => (take = 25)}>
          <option value="">Todos</option>
          <option value="priority">Prioridad</option>
          <option value="active">Activos</option>
          <option value="completed">Terminados</option>
          <option value="upcoming">Próximos</option>
          <option value="unknown">Indeterminados</option>
        </select></label
      >
    {:else if panel === 'devices'}
      <label
        >Etapa<select bind:value={stage} onchange={() => (take = 25)}>
          {#each stages as step}<option value={step}>{stageNames[step]}</option>{/each}
        </select></label
      >
    {/if}
    {#if panel === 'devices' || panel === 'legs'}
      <label
        >Cobertura<select bind:value={condition} onchange={() => (take = 25)}>
          <option value="">Todas</option>
          {#each Object.entries(coverageNames) as [key, text]}<option value={key}>{text}</option>{/each}
        </select></label
      >
    {/if}
  </div>
  {#if !found}
    <p class="empty" role="status"
      >{counts[panel]
        ? 'Sin coincidencias'
        : partial
          ? 'Sin datos en la parte revisada'
          : panel === 'duplicates'
            ? 'Sin posibles duplicados'
            : 'Inventario vacío'}</p
    >
  {:else}
    <p class="meta" role="status"
      >{Math.min(take, found)} de {found}
      {panel === 'legs'
        ? (found === 1 ? 'combinación' : 'combinaciones') + ' de tramo y dispositivo'
        : found === 1
          ? 'resultado'
          : 'resultados'}</p
    >
    <div class="rows">
      {#key JSON.stringify([panel, needle, stateFilter, condition, stage])}
        {#if panel === 'legs'}
          {#each legs.slice(0, take) as row}
            <details>
              <summary>
                <span class="line">
                  <span class="identity">
                    <strong>{row.shipment} · {row.leg}</strong>
                    <span>{row.device}</span>
                    <span class="meta"
                      >{stateNames[row.state]} · {row.stage ? stageNames[row.stage] : 'Etapa por verificar'}</span
                    >
                    {#if row.priority}<span class="priority">Prioridad</span>{/if}
                  </span>
                  {@render pair(row.combined, row.stage)}
                </span>
              </summary>
              {@render breakdown('Cobertura conjunta', row.combined)}
              {@render breakdown('Reglas del tramo', row.segment)}
              {@render breakdown('Asignaciones del dispositivo', row.direct)}
            </details>
          {/each}
        {:else if panel === 'devices'}
          {#each devices.slice(0, take) as item}
            <details>
              <summary
                ><span class="line">
                  <strong class="identity">{item.device}</strong>
                  {@render pair(item.evidence, stage)}
                </span></summary
              >
              {@render breakdown('Asignaciones directas', item.evidence)}
            </details>
          {/each}
        {:else if panel === 'presets'}
          {#each presets.slice(0, take) as preset}
            <details>
              <summary
                ><span class="line">
                  <strong class="identity">{preset.alias} · {preset.name}</strong>
                  <span
                    >Destinatarios · {valueText(preset.list.assignees)} en lista · {valueText(
                      preset.detail?.assignees ?? null,
                    )} en detalle</span
                  >
                  <span
                    >{#if settingsDiffer(preset.list, preset.detail)}<span class="note">Hay diferencias</span
                      >{:else if !preset.detail}Por verificar{:else}Sin diferencias{/if}</span
                  >
                </span></summary
              >
              <div class="settings">
                {@render config('Lista', preset.list)}
                {@render config('Detalle', preset.detail)}
              </div>
            </details>
          {/each}
        {:else}
          {#each groups.slice(0, take) as group}
            <article class="line">
              <span class="identity">
                <strong>{group.shipment} · {group.device}</strong>
                <span class="mono" title={group.created}>{formatMxDateTime(group.created)}</span>
              </span>
              <span class="identity"><strong>{alertLabel(group.type)}</strong><span>{group.count} alertas</span></span>
              <span>{group.presets.join(' · ')}</span>
            </article>
          {/each}
        {/if}
      {/key}
    </div>
    {#if take < found}<button class="btn" onclick={() => (take += 25)}>Mostrar más</button>{/if}
  {/if}
</div>

<style>
  .report,
  .rows,
  .config,
  .trigger,
  .identity,
  .reading,
  .filters label {
    display: grid;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    overflow-wrap: anywhere;
  }
  .report {
    gap: var(--space-3);
  }
  .meta,
  .filters label {
    font: var(--type-label) var(--font-ui);
    color: var(--muted);
  }
  .metrics,
  .settings {
    display: grid;
    gap: var(--space-2);
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .metric {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-3);
    justify-content: start;
    align-items: start;
    text-align: start;
    white-space: normal;
  }
  .metric[aria-pressed='true'] {
    border-color: var(--focus);
    background: var(--selected);
  }
  .metric strong {
    font: 600 var(--type-kpi) var(--font-mono);
  }
  h4 {
    font: 600 var(--type-header) var(--font-ui);
    margin-top: var(--space-2);
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
  .filters label {
    flex: 1 1 11rem;
  }
  .filters label.search {
    flex: 2 1 14rem;
  }
  .filters :is(input, select) {
    width: 100%;
    min-width: 0;
  }
  .rows {
    gap: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-control);
  }
  .rows > * + * {
    border-top: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    cursor: pointer;
    min-height: var(--touch-target);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:hover {
    background: var(--hover);
  }
  summary::after {
    content: '';
    border-right: 2px solid var(--muted);
    border-bottom: 2px solid var(--muted);
    width: 8px;
    height: 8px;
    flex: none;
    transform: rotate(-45deg);
    margin-right: var(--space-4);
  }
  details[open] summary::after {
    transform: rotate(45deg);
  }
  details[open] summary {
    background: var(--panel2);
  }
  .line,
  .matrix {
    flex: 1;
    display: grid;
    align-items: start;
    gap: var(--space-3);
    padding: var(--space-3);
    min-width: 0;
    grid-template-columns: minmax(0, 1.3fr) repeat(2, minmax(0, 1fr));
  }
  .line {
    align-items: center;
  }
  .breakdown {
    padding: var(--space-3) var(--space-3) 0;
  }
  .matrix {
    padding-inline: 0;
    font: var(--type-label) var(--font-ui);
  }
  .matrix + .matrix,
  .trigger {
    border-top: 1px solid var(--line);
  }
  .trigger {
    padding-block: var(--space-2);
  }
  .settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: var(--space-3);
  }
  .config {
    align-content: start;
  }
  .flag,
  .priority,
  .note {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    justify-self: start;
    border-radius: var(--radius-label);
    padding: var(--space-1) var(--space-2);
    font: 500 var(--type-label) var(--font-ui);
    color: var(--muted);
    background: var(--panel2);
  }
  .flag[data-state='covered'] {
    color: var(--ok);
    background: var(--ok-bg);
  }
  .flag[data-state='missing'],
  .priority {
    color: var(--crit);
    background: var(--crit-bg);
  }
  .flag[data-state='unknown'],
  .note {
    color: var(--rel);
    background: var(--rel-bg);
  }
  .empty {
    background: var(--panel2);
    text-align: center;
    padding: var(--space-5);
    border-radius: var(--radius-field);
    color: var(--muted);
  }
  @container admin (max-width:44rem) {
    .metrics,
    .line,
    .matrix {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .line > :first-child,
    .matrix > :first-child {
      grid-column: 1/-1;
    }
    .settings {
      grid-template-columns: minmax(0, 1fr);
    }
    .metric {
      padding: var(--space-2);
    }
    .filters label.search {
      flex-basis: 100%;
    }
  }
</style>
