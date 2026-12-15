import type { AuditReader } from '@/tive-api/domain/audit-contract.ts';
import type { Run, Result } from '@/tive-supervision/domain/contracts.ts';
import { project } from '@/tive-supervision/domain/project.ts';
import { inspect, type Checkpoint } from './inspect.ts';

export interface Selection {
  key: string;
  accountId: string;
}
export function waiting(key: string, attempt: number, lastSuccess: number | null = null): Result {
  return {
    key,
    attempt,
    phase: 'waiting',
    done: 0,
    total: null,
    status: 'running',
    lastSuccess,
    durationMs: 0,
    errors: [],
    more: false,
    retryAt: null,
    report: null,
  };
}

export interface Execution {
  view: Run;
  checkpoints: Map<string, Checkpoint>;
}

// The public view never contains raw evidence or provider account IDs.
export async function execute(
  job: Execution,
  selection: Selection[],
  reader: AuditReader,
  valid: () => Promise<boolean>,
  now: () => number,
) {
  const { view, checkpoints } = job;
  for (const { key, accountId } of selection) {
    if (!(await valid())) return;
    const row = view.results.find((item) => item.key === key)!;
    row.attempt = now();
    try {
      const audit = await inspect(
        reader,
        accountId,
        view.endMs,
        (progress) => {
          Object.assign(row, progress);
          row.durationMs = now() - row.attempt;
        },
        valid,
        checkpoints.get(key),
      );
      if (!(await valid())) return;
      if (audit.useful) row.report = project(audit.input);
      row.errors = audit.errors;
      row.status = audit.denied ? 'denied' : !audit.useful ? 'error' : row.errors.length ? 'partial' : 'complete';
      if (row.status === 'complete') row.lastSuccess = now();
      row.more = !!audit.next;
      row.retryAt = audit.retryAt ?? null;
      if (audit.next) checkpoints.set(key, audit.next);
      else checkpoints.delete(key);
    } catch {
      if (!(await valid())) return;
      checkpoints.delete(key);
      row.status = 'error';
      row.errors = ['No se pudo completar esta cuenta.'];
    }
    row.phase = 'finished';
    row.durationMs = now() - row.attempt;
  }
  view.running = false;
}
