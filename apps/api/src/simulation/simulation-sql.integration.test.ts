import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { classifySimulation, simulationSqlPredicate } from './domain/simulation.ts';

const databaseUrl = process.env.DATABASE_URL ?? '';

let pool: Pool;

before(async () => {
  assert.notEqual(databaseUrl, '', 'define DATABASE_URL (pnpm test:integration la lee de .env)');
  pool = new Pool({ connectionString: databaseUrl });
});

after(async () => {
  await pool.end();
});

/** R13: la función de dominio y la expresión SQL coinciden en la misma matriz. */
describe('R13: dominio y SQL clasifican igual cada raw', () => {
  test('matriz de raws: el predicado SQL equivale a `classifySimulation === simulation`', async () => {
    const raws: unknown[] = [
      { IsSimulation: true },
      { IsSimulation: false },
      {},
      { IsSimulation: null },
      { IsSimulation: 'true' },
      { IsSimulation: 1 },
      { IsSimulation: 0 },
      null,
      'texto',
      42,
      [{ IsSimulation: true }],
      { Nested: { IsSimulation: true } },
    ];
    for (const raw of raws) {
      const { rows } = await pool.query(
        `SELECT ${simulationSqlPredicate('($1::jsonb)')} AS simulated`,
        [JSON.stringify(raw)],
      );
      assert.equal(
        (rows[0] as Record<string, unknown>)['simulated'],
        classifySimulation(raw) === 'simulation',
        JSON.stringify(raw),
      );
    }
  });
});
