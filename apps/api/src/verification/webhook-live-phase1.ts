import { mkdir, writeFile } from 'node:fs/promises';
import { loadTiveConfig } from '@/config/config.ts';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import { createAnonymizer } from './webhook-live-evidence.ts';
import { exerciseLocalWebhook } from './webhook-live-local.ts';
import { liveTiveConfig, makeReadOnlyTransport } from './webhook-live-rest.ts';

const files = new Map([
  ['/Devices', 'devices'],
  ['/Devices/{deviceId}', 'device'],
  ['/Devices/{deviceId}/alerts', 'device-alerts'],
  ['/Shipments', 'shipments'],
  ['/Shipments/{shipmentId}', 'shipment'],
  ['/Shipments/{shipmentId}/trackerData', 'shipment-tracker-data'],
  ['/Shipments/{shipmentId}/alerts', 'shipment-alerts'],
]);

const transport = makeReadOnlyTransport();

async function main() {
  const webhook = await exerciseLocalWebhook(process.env.TIVE_WEBHOOK_SECRET ?? '');
  process.stdout.write(
    `R1 HTTP ${webhook.accepted.join(', ')} con Postgres; R2 HTTP ${webhook.rejected.join(', ')} sin escritura.\n`,
  );

  const { accountId } = loadTiveConfig(process.env);
  const config = liveTiveConfig(accountId);
  const client = new HttpTiveApiClient({ config, fetchFn: transport.fetchFn });
  const devices = await client.listDevices();
  const shipments = await client.listShipments();
  const deviceId = devices.find((device) => device.deviceId !== undefined)?.deviceId;
  const shipmentId = shipments.find((shipment) => shipment.publicShipmentId !== undefined)?.publicShipmentId;

  if (deviceId !== undefined) {
    await client.getDevice(deviceId);
    const end = new Date();
    const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    await client.getDeviceAlerts(deviceId, { start, end });
  } else {
    process.stdout.write('R4 dispositivo individual: no verificado, sin dispositivo seleccionable.\n');
  }
  if (shipmentId !== undefined) {
    await client.getShipment(shipmentId);
    await client.getShipmentTrackerData(shipmentId);
    await client.getShipmentAlerts(shipmentId);
  } else {
    process.stdout.write('R4 envío, telemetría y alertas de envío: no verificados, sin envío seleccionable.\n');
  }

  // Los originales solo se usan en memoria. Los JSON de salida son derivados.
  const anonymize = createAnonymizer();
  const evidenceDir = new URL('../../../../docs/payloads/rest/', import.meta.url);
  await mkdir(evidenceDir, { recursive: true });
  for (const read of transport.reads) {
    const file = files.get(read.route);
    if (file && read.body !== undefined) {
      const sample = JSON.stringify(anonymize(read.body), null, 2) + '\n';
      // Fallar de forma genérica si una credencial literal aparece en un nombre de clave.
      if (
        [process.env.TIVE_WEBHOOK_SECRET, config.clientId, config.clientSecret].some(
          (value) => value && sample.includes(value),
        )
      ) {
        throw new Error('Muestra descartada por revisión de privacidad');
      }
      await writeFile(new URL(`${file}.json`, evidenceDir), sample);
    }
  }
}

try {
  await main();
} catch {
  process.stderr.write('Fase local interrumpida. Revise la configuración o las respuestas HTTP indicadas.\n');
  process.exitCode = 1;
} finally {
  for (const { route, status } of transport.reads) {
    process.stdout.write(`${route === '/authenticate' ? 'POST' : 'GET'} ${route} → ${status}\n`);
  }
}
