import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tick } from 'node:timers/promises';
import type { UserRepository } from '@/auth/domain/auth-ports.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import type { AuditReader } from '@/tive-api/domain/audit-contract.ts';
import type { Run } from '@/tive-supervision/domain/contracts.ts';
import { createSupervisionRoutes } from './supervision.routes.ts';

function setup() {
  let now = Date.now(),
    admin = true;
  const calls: string[] = [];
  const sessions = new HmacSessionService({
    secret: 'test-supervision-only-never-use-this',
    ttlSeconds: 7200,
    now: () => now,
  });
  const issue = () => sessions.issue({ id: 'same-user', role: 'admin' }).token;
  const token = issue();
  const users = {
    async findById() {
      return { id: 'same-user', role: admin ? 'admin' : 'monitorista' };
    },
  } as unknown as UserRepository;
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const reader: AuditReader = {
    async read(path, id) {
      calls.push(id + path);
      if (path === '/Accounts')
        return {
          rows: [1, 2, 3, 4, 5].map((i) => ({
            accountId: 111110 + i,
            accountName: 'Cuenta ' + i,
            userIds: ['private-contact'],
          })),
          errors: [],
          requests: 1,
        };
      await gate;
      return { rows: [], errors: id === '111112' ? ['http_403'] : [], requests: 1 };
    },
  };
  const app = createSupervisionRoutes({ sessions, users }, reader, () => now);
  const send = (path: string, body?: unknown, session = token, origin = 'http://localhost') =>
    app.request('http://localhost' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie: 'tive_session=' + session, 'content-type': 'application/json', origin },
      body: JSON.stringify(body),
    });
  async function list() {
    const response = await send('/accounts');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = (await response.json()) as { accounts: { key: string }[]; current: Run | null };
    assert.doesNotMatch(JSON.stringify(data), /11111|private-contact/);
    return data;
  }
  return {
    send,
    list,
    issue,
    release,
    calls,
    revoke: () => (admin = false),
    restore: () => (admin = true),
    advance: () => (now += 900001),
  };
}
test('R1 all routes require an active admin before any provider call', async () => {
  const f = setup();
  f.revoke();
  for (const [path, body] of [
    ['/accounts', undefined],
    ['/runs', {}],
    ['/runs/id', undefined],
    ['/runs/id', {}],
  ] as const) {
    assert.equal((await f.send(path, body, 'invalid')).status, 401);
    assert.equal((await f.send(path, body)).status, 403);
  }
  assert.deepEqual(f.calls, []);
});
test('R2 R3 reject forged selections and cross-origin starts, deduplicate opaque keys', async () => {
  const f = setup();
  const { accounts } = await f.list();
  assert.equal(accounts.length, 5);
  const key = accounts[0]!.key;
  for (const keys of [[], ['111111'], [key, 'missing']]) assert.equal((await f.send('/runs', { keys })).status, 400);
  assert.equal((await f.send('/runs', { keys: [key] }, undefined, 'https://elsewhere.test')).status, 403);
  assert.equal(f.calls.length, 1);
  const run = (await (await f.send('/runs', { keys: [key, key] })).json()) as Run;
  assert.equal(run.results.length, 1);
  f.release();
});
test('R4 R5 R11 progress, session isolation, double submission, denied vs empty and expiry', async () => {
  const f = setup();
  const { accounts } = await f.list();
  const keys = accounts.map((a) => a.key);
  const started = await f.send('/runs', { keys });
  assert.equal(started.status, 202);
  const run = (await started.json()) as Run;
  assert.equal(run.running, true);
  assert.equal((await f.send('/runs', { keys })).status, 409);
  const route = '/runs/' + run.id;
  assert.equal((await f.send(route, undefined, f.issue())).status, 404);
  assert.equal((await f.list()).current?.id, run.id);
  f.release();
  await tick();
  const done = (await (await f.send(route)).json()) as Run;
  assert.equal(done.running, false);
  assert.deepEqual(
    done.results.map((r) => r.status),
    ['complete', 'denied', 'complete', 'complete', 'complete'],
  );
  assert.doesNotMatch(JSON.stringify(done), /private-contact|11111[1-5]/);
  assert.equal((await f.send(route, { action: 'retry', key: keys[1] })).status, 202);
  await tick();
  assert.equal(f.calls.filter((c) => c === '111111/Devices').length, 1);
  f.advance();
  assert.equal((await f.send(route)).status, 404);
});
test('R11 role lost during work discards reports and stops pending accounts', async () => {
  const f = setup();
  const { accounts } = await f.list();
  const run = (await (await f.send('/runs', { keys: accounts.map((a) => a.key) })).json()) as Run;
  await tick();
  f.revoke();
  f.release();
  await tick();
  f.restore();
  assert.equal((await f.send('/runs/' + run.id)).status, 404);
  assert.ok(!f.calls.some((c) => c.startsWith('111112')));
});
