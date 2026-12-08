<script lang="ts">
  import { getTiveLive, TiveLiveRequestError } from '../lib/api.ts';
  import { formatMxDateTime } from '../lib/format-mx.ts';
  import { LatestRequest } from '../lib/latest-request.ts';
  import { liveMessage, type TiveLiveView } from '../lib/tive-live-view.ts';

  let { incidentId, actorId }: { incidentId: string; actorId: string | null } = $props();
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

  function wait(seconds: number): void {
    clearTimeout(timer);
    cooldown = true;
    timer = setTimeout(() => { cooldown = false; }, seconds * 1000);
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
  <section aria-label="Consulta en vivo a Tive">
    <button type="button" title="Consulta en vivo a la API de Tive" disabled={loading || cooldown} onclick={() => void consult()}>Consultar en Tive</button>
    {#if loading}<p role="status">Consultando Tive…</p>{/if}
    {#if error !== null}<p role="alert">{error}</p>{/if}
    {#if response !== null}
      <p>Consulta en vivo · <time datetime={response.checkedAt}>{formatMxDateTime(response.checkedAt)}</time> · Hora de México</p>
      {#if response.alert !== null}
        <p>{conditionLabel[response.alert.condition]}{#if response.alert.observedAt !== null}
          · <time datetime={response.alert.observedAt}>{formatMxDateTime(response.alert.observedAt)}</time>{/if}</p>
        <p>Resolución en Tive no disponible</p>
      {/if}
      {#if response.shipment !== null}
        <dl>
          {#if response.shipment.lastUpdatedAt !== null}
            <dt>Última medición del envío</dt>
            <dd><time datetime={response.shipment.lastUpdatedAt}>{formatMxDateTime(response.shipment.lastUpdatedAt)}</time></dd>
          {/if}
          {#if response.shipment.temperatureCelsius !== null}<dt>Temperatura</dt><dd>{response.shipment.temperatureCelsius} °C</dd>{/if}
          {#if response.shipment.humidityPercent !== null}<dt>Humedad</dt><dd>{response.shipment.humidityPercent} %</dd>{/if}
          {#if response.shipment.pressurePsi !== null}<dt>Presión</dt><dd>{response.shipment.pressurePsi} psi</dd>{/if}
          {#if response.shipment.lightLux !== null}<dt>Luz</dt><dd>{response.shipment.lightLux} lx</dd>{/if}
        </dl>
      {/if}
      {#if response.issues.length > 0}
        <ul aria-label="Avisos de la consulta">
          {#each response.issues as issue}
            <li>{issue.part === 'shipment' ? 'Envío' : 'Alerta'} · {liveMessage(issue.code, issue.retryAfterSeconds)}</li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>
{/if}
