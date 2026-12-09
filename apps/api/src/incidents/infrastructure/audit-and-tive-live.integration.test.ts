import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '@/app.ts';
import { CheckHealth } from '@/health/application/check-health.use-case.ts';
import { loadTiveLiveTimeout } from '@/config/config.ts';
import { Pool } from 'pg';
import { createDbClient, type DbClient } from '@/db/client.ts';
import { createScratchDb, dropScratchDb, runDbMigrate, scratchDatabaseUrl } from '@/db/test-helpers.ts';
import { DrizzleAuditLogReader } from '@/auth/infrastructure/drizzle-audit-log-reader.ts';
import { DrizzleUserRepository } from '@/auth/infrastructure/drizzle-user-repository.ts';
import { HmacSessionService } from '@/auth/infrastructure/hmac-session-service.ts';
import { GetTiveLive } from '@/incidents/application/get-tive-live.use-case.ts';
import { DrizzleTiveLiveReader } from './drizzle-tive-live-reader.ts';
import { HttpTiveApiClient } from '@/tive-api/infrastructure/http-tive-api-client.ts';
import type { AuditLogItem } from '@/auth/domain/audit-log.ts';
import type { TiveLiveView } from '@/incidents/domain/tive-live.ts';
import type { FetchFn } from '@/tive-api/infrastructure/tive-transport.ts';
import { restSampleText, type RestSampleName } from '@/test-support/rest-samples.ts';

const dbUrl = scratchDatabaseUrl('tiv18');
const admin = '11111111-1111-4111-8111-111111111111';
const monitor = '22222222-2222-4222-8222-222222222222';
const incident = '33333333-3333-4333-8333-333333333333';
const linkless = '44444444-4444-4444-8444-444444444444';
const shipOnly = '55555555-5555-4555-8555-555555555555';
const conflict = '66666666-6666-4666-8666-666666666666';
const livePath = `/api/incidents/${incident}/tive-live`;
const auditPath = '/api/admin/audit-log';
type AuditPage = { items: AuditLogItem[]; nextCursor: string | null };
const auditPage = async (response: Response): Promise<AuditPage> => (await response.json()) as AuditPage;
const liveView = async (response: Response): Promise<TiveLiveView> => (await response.json()) as TiveLiveView;
let pool: Pool;
let db: DbClient;
const instant = Date.parse('2026-12-08T12:00:00Z');
const secret = 'permisos-test-tiv18-secreto-ficticio';
const sessions = new HmacSessionService({ secret, ttlSeconds: 60 });

before(async () => {
  await createScratchDb(dbUrl);
  assert.equal(runDbMigrate(dbUrl), 0);
  pool = new Pool({ connectionString: dbUrl });
  db = createDbClient(pool);
  await pool.query(
    `INSERT INTO users (id,email,role,password_hash) VALUES
    ($1,'Admin@fixture.test','admin','MARKER_HASH'),($2,'monitor@fixture.test','monitorista','MARKER_HASH')`,
    [admin, monitor],
  );
  await pool.query(
    `INSERT INTO incidents (id,status,device_id,shipment_id,alert_id,opened_at) VALUES
    ($1,'resolved','device','ship','alert-1',now()),($2,'open','device',null,null,now()),
    ($3,'open','device','ship',null,now()),($4,'open','device','other-ship','alert-1-test-conflict',now())`,
    [incident, linkless, shipOnly, conflict],
  );
  await pool.query(`INSERT INTO alerts (alert_id,is_closed,device_id,shipment_id,occurred_at) VALUES
    ('alert-1',false,'device','ship',now()), ('alert-1-test-conflict',false,'device','ship',now())`);
  await pool.query(
    `INSERT INTO audit_log (id,actor_user_id,action,target_id,detail,occurred_at) VALUES
    (9007199254740993,$1,'incidents:resolve',$2,'{"outcome":"false_alarm","notes":"MARKER_NOTES"}','2026-12-08T01:00:00.000002Z'),
    (9007199254740994,$1,'incidents:observe',$2,'{"token":"MARKER_TOKEN"}','2026-12-08T01:00:00.000002Z'),
    (9007199254740995,$1,'users:change-role',$2,'{"role":"admin"}','2026-12-08T01:00:00.000001Z'),
    (1,$1,'MARKER_UNKNOWN',null,'{"password":"MARKER_PASSWORD"}','2026-12-07T01:00:00Z')`,
    [admin, incident],
  );
});

after(async () => {
  await pool?.end();
  await dropScratchDb(dbUrl);
});

function cookie(id = admin, role: 'admin' | 'monitorista' = 'admin'): RequestInit {
  return { headers: { cookie: `tive_session=${sessions.issue({ id, role }).token}` } };
}

function fakeTransport(
  calls: string[],
  shipmentResponse?: () => Promise<Response>,
  alertResponse?: () => Promise<Response>,
): FetchFn {
  return async (url) => {
    const path = new URL(url);
    calls.push(path.pathname + path.search);
    if (path.pathname.endsWith('/authenticate'))
      return Response.json({ access_token: 'MARKER_REMOTE_TOKEN', expires_in: 3600 });
    if (path.pathname.endsWith('/status')) return shipmentResponse?.() ?? Response.json({ temperatureCelsius: 0 });
    if (alertResponse !== undefined) return alertResponse();
    if (path.searchParams.get('PageNumber') === '2') {
      return Response.json({
        data: [
          {
            alertId: 'alert-1',
            shipmentId: 'ship',
            details: [{ reasons: ['Latest'], dateTime: '2026-12-08T01:00:00' }],
          },
        ],
      });
    }
    return Response.json({
      data: [{ alertId: 'alert-1', shipmentId: 'another', details: [{ reasons: ['Closed'] }] }],
      next: '/public/v3/Shipments/ship/alerts?PageNumber=2',
    });
  };
}

function client(fetchFn: FetchFn) {
  return new HttpTiveApiClient({
    config: {
      clientId: 'fixture',
      clientSecret: 'fixture-secret',
      accountId: 1,
      baseUrl: 'https://tive.fixture.test/public/v3',
      timeoutMs: 10_000,
      tokenRefreshMarginS: 60,
    },
    clock: { now: () => instant, sleep: async () => {} },
    fetchFn,
  });
}

function app(fetchFn?: FetchFn, timeoutMs = 8000) {
  const users = new DrizzleUserRepository(db);
  const tive = fetchFn === undefined ? undefined : client(fetchFn);
  return createApp({
    checkHealth: new CheckHealth({ check: async () => 'up' }, { timeoutMs: 100 }),
    ingestion: {
      secret: undefined,
      maxBodyBytes: 100,
      ports: {
        store: { save: async () => 'stored' },
        spool: { save: async () => {}, list: async () => ({ deliveries: [], corrupt: [] }), remove: async () => {} },
        log: { log: () => {} },
        dbTimeoutMs: 100,
      },
    },
    auditLog: { sessions, users, reader: new DrizzleAuditLogReader(db) },
    tiveLive: {
      sessions,
      users,
      lookup: new GetTiveLive({ tive, reader: new DrizzleTiveLiveReader(db, 1), now: () => instant, timeoutMs }),
    },
  });
}

test('R1 R2 R3 R4: auditoría con permiso vigente, búsqueda literal, cursor exacto y DTO permitido', async () => {
  const server = app();
  assert.equal((await server.request(auditPath)).status, 401);
  const expired = new HmacSessionService({ secret, ttlSeconds: 60, now: () => 0 }).issue({ id: admin, role: 'admin' });
  assert.equal((await server.request(auditPath, { headers: { cookie: `tive_session=${expired.token}` } })).status, 401);
  assert.equal((await server.request(auditPath, cookie(monitor))).status, 403);
  const first = await server.request(auditPath + '?q=aDmIn%40fixture.test&limit=1', cookie());
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'no-store');
  const page = await auditPage(first);
  assert.equal(page.items[0]?.id, '9007199254740994');
  await pool.query(
    `INSERT INTO audit_log (id,actor_user_id,action,occurred_at)
    VALUES (2,$1,'incidents:export','2026-12-09T01:00:00Z')`,
    [admin],
  );
  const second = await server.request(
    auditPath + '?q=Admin%40fixture.test&limit=1&cursor=' + encodeURIComponent(page.nextCursor ?? ''),
    cookie(),
  );
  assert.equal((await auditPage(second)).items[0]?.id, '9007199254740993');
  await pool.query('DELETE FROM audit_log WHERE id=2');
  assert.equal(
    (await server.request(auditPath + '?q=other&cursor=' + encodeURIComponent(page.nextCursor ?? ''), cookie())).status,
    400,
  );
  assert.equal((await server.request(auditPath + '?limit=101', cookie())).status, 400);
  for (const query of ['%', 'MARKER_NOTES', 'MARKER_UNKNOWN']) {
    const result = await server.request(auditPath + '?q=' + encodeURIComponent(query), cookie());
    assert.deepEqual((await auditPage(result)).items, []);
  }
  const byIncident = await server.request(auditPath + '?q=' + incident, cookie());
  assert.equal((await auditPage(byIncident)).items.length, 2);
  const byLabel = await server.request(auditPath + '?q=' + encodeURIComponent('resolvió'), cookie());
  assert.equal((await auditPage(byLabel)).items.length, 1);
  const listing = await (await server.request(auditPath, cookie())).text();
  assert.match(listing, /Acción no reconocida/);
  assert.doesNotMatch(listing, /MARKER_/);
});

test('R6 R7 R8 R9: consulta protegida, IDs locales y GET paginado de solo lectura (respaldo: forma supuesta del estado)', async () => {
  const calls: string[] = [];
  const server = app(fakeTransport(calls));
  assert.equal((await server.request(livePath)).status, 401);
  assert.equal((await server.request(livePath + '?shipmentId=otro', cookie())).status, 400);
  assert.equal((await server.request('/api/incidents/invalid/tive-live', cookie())).status, 400);
  assert.equal(
    (await server.request('/api/incidents/00000000-0000-4000-8000-000000000000/tive-live', cookie())).status,
    404,
  );
  assert.equal((await server.request(`/api/incidents/${linkless}/tive-live`, cookie())).status, 409);
  assert.equal((await server.request(`/api/incidents/${conflict}/tive-live`, cookie())).status, 409);
  assert.equal(calls.length, 0);
  const response = await server.request(livePath, cookie(monitor, 'monitorista'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const data = await liveView(response);
  assert.equal(data.alert?.condition, 'active');
  assert.equal(data.alert?.resolutionStatus, null);
  assert.equal(data.shipment?.temperatureCelsius, 0);
  assert.ok(calls.some((url) => url.includes('PageNumber=2')));
  assert.equal((await pool.query('SELECT count(*) FROM audit_log')).rows[0].count, '4');
  assert.equal((await pool.query('SELECT count(*) FROM incident_tive_outbox')).rows[0].count, '0');
  assert.equal((await pool.query('SELECT status FROM incidents WHERE id = $1', [incident])).rows[0].status, 'resolved');
  calls.length = 0;
  const partial = await server.request(`/api/incidents/${shipOnly}/tive-live`, cookie());
  assert.equal(partial.status, 200);
  assert.equal((await liveView(partial)).alert, null);
  assert.ok(calls.every((url) => !url.includes('/alerts')));
});

test('R10 R11: cupo, credenciales, tiempo y resultado parcial sin exponer errores', async () => {
  assert.equal((await app().request(livePath, cookie())).status, 503);
  const calls: string[] = [];
  const server = app(fakeTransport(calls, async () => Response.json({ message: 'MARKER_UPSTREAM' }, { status: 500 })));
  for (let i = 0; i < 6; i += 1) {
    const partial = await server.request(livePath, cookie());
    assert.equal(partial.status, 200);
    const json = await liveView(partial);
    assert.equal(json.issues[0]?.code, 'tive_unavailable');
    assert.ok(!JSON.stringify(json).includes('MARKER'));
  }
  const count = calls.length;
  const limited = await server.request(livePath, cookie());
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(calls.length, count);
  const timeout = app(
    fakeTransport(
      [],
      () => new Promise(() => {}),
      () => new Promise(() => {}),
    ),
    10,
  );
  assert.equal((await timeout.request(livePath, cookie())).status, 504);
});

test('R10 R11: Retry-After remoto mayor que el plazo, token rechazado y página malformada', async () => {
  const calls: string[] = [];
  const wait = () => Promise.resolve(new Response(null, { status: 429, headers: { 'Retry-After': '24' } }));
  const limited = await app(fakeTransport(calls, wait, wait)).request(livePath, cookie());
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '24');
  assert.equal(calls.length, 3);

  const noAuth = app(async () => Response.json({ secret: 'MARKER' }, { status: 403 }));
  const denied = await noAuth.request(livePath, cookie());
  assert.equal(denied.status, 503);
  assert.deepEqual(await denied.json(), { error: 'tive_access_unavailable' });
  assert.equal((await noAuth.request(auditPath, cookie())).status, 200);

  const invalidPage = fakeTransport([], undefined, async () => Response.json({ data: [], next: 42 }));
  const data = await liveView(await app(invalidPage).request(livePath, cookie()));
  assert.deepEqual(data.issues, [{ part: 'alert', code: 'tive_unavailable' }]);
});

test('R10: una consulta por actor, cuatro por proceso y ventana deslizante', async () => {
  let now = instant;
  const release = Promise.withResolvers<void>();
  const shipment = async () => {
    await release.promise;
    return Response.json({ temperatureCelsius: 1 });
  };
  const tive = client(fakeTransport([], shipment));
  const lookup = new GetTiveLive({
    tive,
    reader: { find: async () => ({ shipmentId: 'ship', alertId: null }) },
    now: () => now,
    timeoutMs: loadTiveLiveTimeout({}),
  });
  const active = ['a', 'b', 'c', 'd'].map((actor) => lookup.execute(incident, actor));
  await assert.rejects(lookup.execute(incident, 'a'), { code: 'tive_rate_limited', retryAfterSeconds: 1 });
  await assert.rejects(lookup.execute(incident, 'e'), { code: 'tive_rate_limited', retryAfterSeconds: 1 });
  release.resolve();
  await Promise.all(active);
  for (let i = 0; i < 5; i += 1) await lookup.execute(incident, 'a');
  await assert.rejects(lookup.execute(incident, 'a'), { code: 'tive_rate_limited', retryAfterSeconds: 60 });
  now += 60_000;
  await lookup.execute(incident, 'a');
});

test('R10: cancelar una lectura no despacha la página siguiente ni invalida el token de otros consumidores (respaldo: forma supuesta del estado)', async () => {
  const started = Promise.withResolvers<AbortSignal | undefined>();
  const pending = Promise.withResolvers<Response>();
  const calls: string[] = [];
  const fetcher: FetchFn = (url, init) => {
    if (!new URL(url).pathname.endsWith('/alerts')) return fakeTransport(calls)(url, init);
    calls.push(url);
    started.resolve(init.signal);
    return pending.promise;
  };
  const tive = client(fetcher);
  const cancel = new AbortController();
  const operation = tive.getShipmentAlerts('ship', undefined, {
    signal: cancel.signal,
    remainingMs: () => 8000,
  });
  const wireSignal = await started.promise;
  const other = await tive.getShipmentStatus('ship');
  assert.equal(other.temperatureCelsius, 0);
  cancel.abort();
  await assert.rejects(operation, { name: 'AbortError' });
  assert.ok(wireSignal?.aborted);
  pending.resolve(Response.json({ data: [], next: '/public/v3/Shipments/ship/alerts?PageNumber=2' }));
  await Promise.resolve();
  assert.equal(calls.filter((url) => url.endsWith('/authenticate')).length, 1);
  assert.equal(calls.filter((url) => url.includes('/alerts')).length, 1);
});

const realIncident = '24182418-2418-4418-8418-241824182418';
const realPath = `/api/incidents/${realIncident}/tive-live`;

/** Transporte que sirve las muestras reales de `docs/payloads/rest/` (#24, R21). */
function sampleTransport(calls: string[], alerts: () => Response): FetchFn {
  const sample = (name: RestSampleName): Response =>
    new Response(restSampleText(name), { status: 200, headers: { 'content-type': 'application/json' } });
  return async (url) => {
    const path = new URL(url);
    calls.push(path.pathname);
    if (path.pathname.endsWith('/authenticate')) return Response.json({ access_token: 'tok', expires_in: 3600 });
    if (path.pathname.endsWith('/status')) return sample('shipment-status.json');
    if (path.pathname.endsWith('/alerts')) return alerts();
    return new Response('', { status: 404 });
  };
}

async function seedRealIncident(): Promise<void> {
  await pool.query(
    `INSERT INTO incidents (id,status,device_id,shipment_id,alert_id,opened_at)
     VALUES ($1,'open','muestra-201','muestra-200','muestra-215',now()) ON CONFLICT DO NOTHING`,
    [realIncident],
  );
  await pool.query(`INSERT INTO alerts (alert_id,is_closed,device_id,shipment_id,occurred_at)
    SELECT 'muestra-215',false,'muestra-201','muestra-200',now()
    WHERE NOT EXISTS (SELECT 1 FROM alerts WHERE alert_id = 'muestra-215')`);
}

test('R18 (#24): con shipment-status.json devuelve medidas y ubicación sin tive_no_data ni peticiones extra', async () => {
  await seedRealIncident();
  const calls: string[] = [];
  const response = await app(
    sampleTransport(calls, () => new Response(restSampleText('shipment-alerts.json'), { status: 200 })),
  ).request(realPath, cookie(monitor, 'monitorista'));
  assert.equal(response.status, 200);
  const data = await liveView(response);
  assert.deepEqual(data.shipment, {
    lastUpdatedAt: '2025-11-04T19:19:38.000Z',
    temperatureCelsius: 20109.5,
    humidityPercent: 20110,
    pressurePsi: null,
    lightLux: 20111.5,
    location: { latitude: 10.027, longitude: -20.019, address: 'muestra-210, muestra-211, muestra-212, muestra-213' },
  });
  assert.ok(!data.issues.some((issue) => issue.code === 'tive_no_data'));
  // Las mismas peticiones de #18 R8: token, estado y alertas.
  assert.deepEqual(calls.sort(), [
    '/public/v3/Shipments/muestra-200/alerts',
    '/public/v3/Shipments/muestra-200/status',
    '/public/v3/authenticate',
  ]);
  const raw = JSON.stringify(data);
  assert.doesNotMatch(raw, /currentLocation|coordinates|publicShipmentId/);
});

test('R19 (#24): con shipment-alerts.json acepta la alerta del envío por publicShipmentId', async () => {
  await seedRealIncident();
  const accepted = await liveView(
    await app(sampleTransport([], () => new Response(restSampleText('shipment-alerts.json'), { status: 200 }))).request(
      realPath,
      cookie(),
    ),
  );
  assert.deepEqual(accepted.alert, {
    condition: 'active',
    observedAt: '2025-11-04T17:39:39.000Z',
    resolutionStatus: null,
  });
  assert.deepEqual(accepted.issues, []);
  const foreign = await liveView(
    await app(
      sampleTransport([], () =>
        Response.json({
          data: [{ alertId: 'muestra-215', shipmentId: 'otro', publicShipmentId: 'otro-más', details: [] }],
        }),
      ),
    ).request(realPath, cookie()),
  );
  assert.equal(foreign.alert, null);
  assert.deepEqual(foreign.issues, [{ part: 'alert', code: 'tive_alert_not_found' }]);
});
