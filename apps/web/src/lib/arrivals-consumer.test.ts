import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ArrivalConsumer, type ArrivalFeed } from './arrivals-consumer.ts';
import type { IncidentArrival as ArrivalItem } from './types.ts';

const item = (seq: string, incidentId: string): ArrivalItem => ({
  seq,
  incidentId,
  deviceId: 'dev-1',
  alertType: 'TEMP_HIGH',
  alertTypeLabel: 'Temperatura alta',
  severity: 'critica',
  simulation: false,
  origin: 'webhook',
});

interface Seen {
  announced: Array<{ arrival: ArrivalItem; gap: boolean }>;
  errors: unknown[];
}

const feedOf = (
  pages: Record<string, { items: ArrivalItem[]; nextCursor: string; hasMore: boolean }>,
  baseline: string,
  seen: Seen,
  fail?: { baseline?: boolean; pages?: string[] },
): ArrivalFeed => ({
  fetchBaseline: () => {
    if (fail?.baseline === true) return Promise.reject(new Error('red caída'));
    return Promise.resolve(baseline);
  },
  fetchPage: (after: string) => {
    if (fail?.pages?.includes(after) === true) return Promise.reject(new Error('página caída'));
    const page = pages[after];
    if (page === undefined) return Promise.reject(new Error(`sin fixture para ${after}`));
    return Promise.resolve(page);
  },
});

const consumerOf = (feed: ArrivalFeed, seen: Seen): ArrivalConsumer =>
  new ArrivalConsumer(feed, {
    onNew: (arrival, gap) => {
      seen.announced.push({ arrival, gap });
    },
    onError: (error) => {
      seen.errors.push(error);
    },
  });

/** R3: línea base sin anuncio, páginas en orden, deduplicación y reconexión. */
describe('R3: el consumidor avanza el cursor por UUID sin repetir avisos', () => {
  test('el primer ready fija la línea base sin anunciar el histórico', async () => {
    const seen: Seen = { announced: [], errors: [] };
    const consumer = consumerOf(
      feedOf({ 9: { items: [item('10', 'a'), item('11', 'b')], nextCursor: '11', hasMore: false } }, '9', seen),
      seen,
    );
    await consumer.ready();
    await consumer.invalidate();
    assert.deepEqual(
      seen.announced.map((a) => a.arrival.incidentId),
      ['a', 'b'],
    );
  });

  test('respuestas repetidas, señales duplicadas y reconexión no duplican', async () => {
    const seen: Seen = { announced: [], errors: [] };
    const pages = {
      9: { items: [item('10', 'a')], nextCursor: '10', hasMore: true },
      10: { items: [item('10', 'a'), item('11', 'b')], nextCursor: '11', hasMore: false },
    };
    const consumer = consumerOf(feedOf(pages, '9', seen), seen);
    await consumer.ready();
    await consumer.invalidate();
    await consumer.invalidate();
    // Página repetida y reconexión con el mismo intervalo: nada nuevo.
    await consumer.reconnect();
    assert.deepEqual(
      seen.announced.map((a) => a.arrival.incidentId),
      ['a', 'b'],
    );
    assert.ok(seen.announced.every((a) => a.gap === false));
  });

  test('invalidate durante una consulta deja lectura pendiente', async () => {
    const seen: Seen = { announced: [], errors: [] };
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const feed: ArrivalFeed = {
      fetchBaseline: () => Promise.resolve('9'),
      fetchPage: async (after: string) => {
        calls += 1;
        if (after === '9') await gate;
        if (after === '9') return { items: [item('10', 'a')], nextCursor: '10', hasMore: false };
        return { items: [item('11', 'b')], nextCursor: '11', hasMore: false };
      },
    };
    const consumer = consumerOf(feed, seen);
    await consumer.ready();
    const first = consumer.invalidate();
    const second = consumer.invalidate();
    release();
    await Promise.all([first, second]);
    assert.ok(calls >= 2);
    assert.deepEqual(
      seen.announced.map((a) => a.arrival.incidentId),
      ['a', 'b'],
    );
  });

  test('página fallida conserva el cursor y la siguiente continúa', async () => {
    const seen: Seen = { announced: [], errors: [] };
    const pages = {
      9: { items: [item('10', 'a')], nextCursor: '10', hasMore: true },
      10: { items: [item('11', 'b')], nextCursor: '11', hasMore: false },
    };
    let failOnce = true;
    const feed: ArrivalFeed = {
      fetchBaseline: () => Promise.resolve('9'),
      fetchPage: (after: string) => {
        if (after === '10' && failOnce) {
          failOnce = false;
          return Promise.reject(new Error('página caída'));
        }
        const page = pages[after as '9' | '10'];
        return Promise.resolve(page);
      },
    };
    const consumer = consumerOf(feed, seen);
    await consumer.ready();
    await consumer.invalidate();
    assert.deepEqual(
      seen.announced.map((a) => a.arrival.incidentId),
      ['a'],
    );
    assert.equal(seen.errors.length, 1);
    await consumer.invalidate();
    assert.deepEqual(
      seen.announced.map((a) => a.arrival.incidentId),
      ['a', 'b'],
    );
  });

  test('reconexión: lo previo al límite va sin audio y lo posterior fluye normal', async () => {
    const seen: Seen = { announced: [], errors: [] };
    const baselines = ['9', '11'];
    const feed: ArrivalFeed = {
      fetchBaseline: () => Promise.resolve(baselines.shift() ?? '11'),
      fetchPage: (after: string) => {
        if (after === '9')
          return Promise.resolve({ items: [item('10', 'a'), item('11', 'b')], nextCursor: '11', hasMore: true });
        if (after === '11') return Promise.resolve({ items: [item('12', 'c')], nextCursor: '12', hasMore: false });
        return Promise.reject(new Error(`sin fixture para ${after}`));
      },
    };
    const consumer = consumerOf(feed, seen);
    await consumer.ready();
    await consumer.reconnect();
    const gaps = new Map(seen.announced.map((a) => [a.arrival.incidentId, a.gap]));
    assert.deepEqual(gaps.get('a'), true);
    assert.deepEqual(gaps.get('b'), true);
    assert.deepEqual(gaps.get('c'), false);
  });
});
