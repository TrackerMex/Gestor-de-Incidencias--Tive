import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AuditReader, Row } from '@/tive-api/domain/audit-contract.ts';
import { auditAccounts } from './audit-accounts.ts';

function fixture() {
  const calls: string[] = [];
  const reader: AuditReader = {
    async read(path, account) {
      calls.push([account, path].join(':'));
      const routes: Record<string, Row[]> = {
        '/Accounts': [
          { accountId: 1, name: 'Uno' },
          { id: 2, accountName: 'Dos' },
        ],
        '/AlertPresets': [{ id: 15 }],
        '/AlertPresets/15': [{ id: 15, description: account }],
        '/Devices': [{ deviceId: 'dev' }],
        '/Shipments': [{ publicShipmentId: 'public', shipmentId: 'private' }],
        '/Shipments/public/alerts': [{ trigger: { alertPresetId: 15 } }],
      };
      return { requests: 1, errors: path === '/Devices/dev/alerts' ? ['denied'] : [], rows: routes[path] ?? [] };
    },
  };
  return { reader, calls };
}
test('R1 without selection only lists accounts', async () => {
  const { reader, calls } = fixture();
  const result = await auditAccounts(reader, []);
  assert.deepEqual(calls, [':/Accounts']);
  assert.deepEqual(result.accounts, [
    { id: '1', name: 'Uno' },
    { id: '2', name: 'Dos' },
  ]);
  assert.equal(result.results.length, 0);
});
test('R2 validate unique selections and isolate repeated preset IDs', async () => {
  const { reader, calls } = fixture();
  const result = await auditAccounts(reader, ['2', '7', '1', '2'], '1');
  assert.deepEqual(result.unknown, ['7']);
  assert.equal(result.referenceIndex, 1);
  assert.deepEqual(
    result.results.map((x) => x.data.details.get('15')?.description),
    ['2', '1'],
  );
  assert.equal(calls.filter((x) => x.endsWith(':/Devices')).length, 2);
  assert.equal(
    calls.some((x) => x.startsWith('7:')),
    false,
  );
});
test('R2 invalid reference never switches account', async () => {
  const { reader, calls } = fixture();
  await assert.rejects(auditAccounts(reader, ['1'], '2'));
  assert.deepEqual(calls, [':/Accounts']);
});
test('R4 independent reads continue after partial failures, with public shipment id', async () => {
  const { reader } = fixture();
  const {
    results: [result],
  } = await auditAccounts(reader, ['1']);
  assert.equal(result?.data.shipmentAlerts.length, 1);
  assert.equal(result?.requests, 6);
  assert.deepEqual(result?.errors, ['D1.alerts:denied']);
});
