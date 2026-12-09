import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const examples = new URL('../../../../docs/payloads/local/', import.meta.url);
const names = ['tracker', 'shipment', 'alert'] as const;
type DemoFetch = (url: string, init: RequestInit & { body: Uint8Array<ArrayBuffer> }) => Promise<Response>;

export function signWebhook(body: Uint8Array, secret: string, now = new Date()): string {
  const timestamp = now
    .toISOString()
    .replace('T', ' ')
    .replace(/\.\d+Z$/, 'Z');
  const digest = createHmac('sha256', secret)
    .update(timestamp + '.')
    .update(body)
    .digest('base64');
  return `t=${timestamp},v1=${digest}`;
}

export async function sendDemoExamples(secret: string, port: number, now = new Date(), send: DemoFetch = fetch) {
  if (!secret || !Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('Se requiere TIVE_WEBHOOK_SECRET y un puerto local válido');
  }
  const statuses: number[] = [];
  for (const [index, name] of names.entries()) {
    const payload = JSON.parse(await readFile(new URL(`${name}.json`, examples), 'utf8')) as Record<string, unknown> & {
      Alert?: { AlertId: string; Details: { DateTime: string }[] };
    };
    const occurredAt = new Date(now.getTime() - (names.length - 1 - index) * 1_000);
    payload.EntryTimeEpoch = occurredAt.getTime();
    payload.EntryTimeUtc = occurredAt.toISOString();
    if (payload.Alert) {
      payload.Alert.AlertId = randomUUID();
      payload.AlertDate = occurredAt.toISOString();
      payload.RealDate = occurredAt.toISOString();
      for (const detail of payload.Alert.Details) detail.DateTime = occurredAt.toISOString();
    }
    const body = new TextEncoder().encode(JSON.stringify(payload));
    const response = await send(`http://127.0.0.1:${port}/webhooks/tive`, {
      method: 'POST',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
      headers: { 'content-type': 'application/json', 'x-tive-signature': signWebhook(body, secret, now) },
    });
    statuses.push(response.status);
  }
  return statuses;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const statuses = await sendDemoExamples(
      process.env.TIVE_WEBHOOK_SECRET?.trim() ?? '',
      Number(process.env.PORT || 3000),
    );
    for (const [index, status] of statuses.entries()) process.stdout.write(`${names[index]}: HTTP ${status}\n`);
    if (statuses.some((status) => status !== 200)) process.exitCode = 1;
  } catch {
    process.stderr.write(
      'No se pudieron enviar los ejemplos al receptor local. Revise PORT, la configuración de ingesta y que la API esté levantada.\n',
    );
    process.exitCode = 1;
  }
}
