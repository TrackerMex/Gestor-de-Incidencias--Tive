import type { AuditReader, AuditData, Row } from '@/tive-api/domain/audit-contract.ts';

export const DETAIL_LIMIT = 100;
function identifier(value: unknown) {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  if (typeof value === 'string' && value.trim() && value !== '.' && value !== '..' && value.isWellFormed())
    return value;
  return undefined;
}

async function inspect(reader: AuditReader, account: string, now: () => number) {
  const start = now();
  let requests = 0;
  const errors: string[] = [];
  async function read(label: string, path: string) {
    const result = await reader.read(path, account).catch(() => ({ errors: ['unavailable'], rows: [], requests: 0 }));
    requests += result.requests;
    for (const error of result.errors) errors.push(label + ':' + error);
    return result.rows;
  }
  const presets = await read('presets', '/AlertPresets');
  const complete = errors.length === 0;
  const devices = await read('devices', '/Devices');
  const shipments = await read('shipments', '/Shipments');
  const details = new Map<string, Row>();
  const deviceAlerts: Row[] = [];
  const shipmentAlerts: Row[] = [];
  async function each(rows: Row[], alias: string, key: string, visit: (id: string, label: string) => Promise<void>) {
    if (rows.length > DETAIL_LIMIT) errors.push(alias + ':limit');
    for (const [index, row] of rows.slice(0, DETAIL_LIMIT).entries()) {
      const label = alias + (index + 1);
      const id = identifier(row[key]);
      if (!id) {
        errors.push(label + ':missing_id');
        continue;
      }
      await visit(id, label);
    }
  }
  await each(presets, 'P', 'id', async (id, label) => {
    const [detail] = await read(label, '/AlertPresets/' + encodeURIComponent(id));
    if (detail && (detail.id === undefined || identifier(detail.id) === id)) details.set(id, detail);
    else errors.push(label + ':missing_detail');
  });
  await each(devices, 'D', 'deviceId', async (id, label) => {
    deviceAlerts.push(...(await read(label + '.alerts', '/Devices/' + encodeURIComponent(id) + '/alerts')));
  });
  await each(shipments, 'S', 'publicShipmentId', async (id, label) => {
    shipmentAlerts.push(...(await read(label + '.alerts', '/Shipments/' + encodeURIComponent(id) + '/alerts')));
  });
  const data: AuditData = { presets, complete, details, devices, shipments, deviceAlerts, shipmentAlerts };
  return { data, requests, durationMs: now() - start, errors };
}

export async function auditAccounts(reader: AuditReader, selected: string[], reference?: string, now = Date.now) {
  const listing = await reader.read('/Accounts');
  const accounts = listing.rows.flatMap((row) => {
    const id = identifier(row.accountId ?? row.id);
    return id && /^[1-9]\d*$/.test(id)
      ? [
          {
            id,
            name: typeof row.accountName === 'string' ? row.accountName : typeof row.name === 'string' ? row.name : '',
          },
        ]
      : [];
  });
  const known = new Set(accounts.map((a) => a.id));
  const unique = [...new Set(selected)];
  const valid = unique.filter((id) => known.has(id));
  const unknown = unique.filter((id) => !known.has(id));
  const referenceIndex = reference === undefined ? undefined : valid.indexOf(reference);
  if (referenceIndex === -1) throw new Error('Referencia fuera de la selección válida');
  const results = [];
  for (const id of valid) results.push(await inspect(reader, id, now));
  return {
    accounts,
    unknown,
    valid,
    referenceIndex,
    results,
    listingErrors: listing.errors,
    listingRequests: listing.requests,
  };
}
