<script lang="ts">
  import { untrack } from 'svelte';
  import { getTiveLive, TiveLiveRequestError } from '@/lib/api.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import { LatestRequest } from '@/lib/latest-request.ts';
  import { liveLocationText, liveMessage, type TiveLiveView } from '@/lib/tive-live-view.ts';

  let {
    incidentId,
    actorId,
    consultToken,
    onBusy,
  }: {
    incidentId: string;
    actorId: string | null;
    consultToken: number;
    onBusy: (busy: boolean) => void;
  } = $props();
  let scope = $derived(actorId === null ? null : `${actorId}:${incidentId}`);
  const requests = new LatestRequest();
  let response = $state<TiveLiveView | null>(null);
  let shown = $state<string | null>(null);
  let error = $state<string | null>(null);
  let loading = $state(false);
  let cooldown = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const conditionLabel = { active: 'Condición activa', closed: 'Condición cerrada', unknown: 'Condición desconocida' };

  $effect(() => {
    shown = scope;
    response = null;
    error = null;
    loading = false;
    cooldown = false;
    return () => {
      requests.cancel();
      clearTimeout(timer);
    };
  });

  // El botón vive en la cabecera del detalle; el padre lo dispara con el token.
  $effect(() => {
    const token = consultToken;
    if (token > 0)
      untrack(() => {
        void consult();
      });
  });

  $effect(() => {
    onBusy(loading || cooldown);
  });

  function wait(seconds: number): void {
    clearTimeout(timer);
    cooldown = true;
    timer = setTimeout(() => {
      cooldown = false;
    }, seconds * 1000);
  }

  async function consult(): Promise<void> {
    if (scope === null || shown !== scope || loading || cooldown) return;
    const key = scope;
    const signal = requests.begin();
    loading = true;
    response = null;
    error = null;
    try {
      const data = await getTiveLive(incidentId, signal);
      if (!requests.current(signal) || scope !== key) return;
      response = data;
      const seconds = Math.max(0, ...data.issues.map((issue) => issue.retryAfterSeconds ?? 0));
      if (seconds > 0) wait(seconds);
    } catch (reason) {
      if (!requests.current(signal) || scope !== key) return;
      if (reason instanceof TiveLiveRequestError) {
        error = liveMessage(reason.code, reason.retrySeconds);
        if (reason.retrySeconds !== undefined) wait(reason.retrySeconds);
      } else {
        error = liveMessage('tive_unavailable');
      }
    } finally {
      if (requests.current(signal)) loading = false;
    }
  }
</script>

{#if scope !== null && shown === scope}
  <section aria-label="Consulta en vivo a Tive" class="panel live-card">
    <h3>Consulta en vivo</h3>
    {#if loading}<p role="status">Consultando Tive…</p>{/if}
    {#if error !== null}<p role="alert">{error}</p>{/if}
    {#if !loading && error === null && response === null}
      <p class="live-hint">Pulsa «Consultar en Tive» para ver el estado en vivo.</p>
    {/if}
    {#if response !== null}
      <p class="live-stamp"
        >Consulta en vivo · <time datetime={response.checkedAt}>{formatMxDateTime(response.checkedAt)}</time> · Hora de México</p
      >
      <dl class="live-dl">
        {#if response.alert !== null}
          <div
            ><dt>Condición</dt><dd
              >{conditionLabel[response.alert.condition]}{#if response.alert.observedAt !== null}
                · <time datetime={response.alert.observedAt}>{formatMxDateTime(response.alert.observedAt)}</time
                >{/if}</dd
            ></div
          >
          <div><dt>Resolución</dt><dd>Resolución en Tive no disponible</dd></div>
        {/if}
        {#if response.shipment !== null}
          {#if response.shipment.lastUpdatedAt !== null}
            <div
              ><dt>Última medición del envío</dt><dd
                ><time datetime={response.shipment.lastUpdatedAt}
                  >{formatMxDateTime(response.shipment.lastUpdatedAt)}</time
                ></dd
              ></div
            >
          {/if}
          {#if response.shipment.temperatureCelsius !== null}<div
              ><dt>Temperatura</dt><dd>{response.shipment.temperatureCelsius} °C</dd></div
            >{/if}
          {#if response.shipment.humidityPercent !== null}<div
              ><dt>Humedad</dt><dd>{response.shipment.humidityPercent} %</dd></div
            >{/if}
          {#if response.shipment.pressurePsi !== null}<div
              ><dt>Presión</dt><dd>{response.shipment.pressurePsi} psi</dd></div
            >{/if}
          {#if response.shipment.lightLux !== null}<div><dt>Luz</dt><dd>{response.shipment.lightLux} lx</dd></div>{/if}
          {@const place = liveLocationText(response.shipment.location)}
          {#if place !== null}<div><dt>Ubicación</dt><dd>{place}</dd></div>{/if}
        {/if}
      </dl>
      {#if response.issues.length > 0}
        <ul aria-label="Avisos de la consulta">
          {#each response.issues as issue}
            <li
              >{issue.part === 'shipment' ? 'Envío' : 'Alerta'} · {liveMessage(issue.code, issue.retryAfterSeconds)}</li
            >
          {/each}
        </ul>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .live-card {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .live-card h3 {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }
  .live-stamp {
    margin: 0;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .live-card p[role='status'],
  .live-card p[role='alert'] {
    margin: 0;
  }
  .live-hint {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--muted);
  }
  .live-dl {
    display: grid;
    gap: 6px;
    margin: 0;
    min-width: 0;
  }
  .live-dl > div {
    display: flex;
    gap: 8px;
    font-size: 0.8125rem;
    line-height: 1.25rem;
    min-width: 0;
  }
  .live-dl dt {
    flex: 0 0 130px;
    min-width: 0;
    color: var(--muted);
  }
  .live-dl dd {
    margin: 0;
    min-width: 0;
    flex: 1 1 auto;
    overflow-wrap: anywhere;
  }
  .live-card ul[aria-label='Avisos de la consulta'] {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.8125rem;
    color: var(--muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* En formato angosto cada dato apila su etiqueta para no recortar. */
  @media (max-width: 479.98px) {
    .live-dl > div {
      flex-direction: column;
      gap: 2px;
    }
    .live-dl dt {
      flex: none;
    }
  }
</style>
