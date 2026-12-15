import { apiFetch } from './api.ts';
import type { Account, Run } from './supervision-types.ts';

const root = '/api/admin/tive-supervision';
const pathFor = (id: string) => '/runs/' + encodeURIComponent(id);

export class SupervisionError extends Error {
  readonly status: number;
  readonly seconds: number;
  constructor(response: Response) {
    super('Supervision request failed');
    this.status = response.status;
    const after = Number(response.headers.get('retry-after'));
    this.seconds = this.status === 429 && Number.isSafeInteger(after) && after > 0 ? after : 1;
  }
}

async function request<T>(path: string, signal: AbortSignal, payload?: unknown): Promise<T> {
  const response = await apiFetch(root + path, {
    signal,
    cache: 'no-store',
    method: payload === undefined ? 'GET' : 'POST',
    ...(payload === undefined
      ? {}
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }),
  });
  if (!response.ok) throw new SupervisionError(response);
  return (await response.json()) as T;
}

export function getSelection(signal: AbortSignal) {
  return request<{ accounts: Account[]; current: Run | null }>('/accounts', signal);
}
export function startAudit(keys: string[], signal: AbortSignal) {
  return request<Run>('/runs', signal, { keys });
}
export function getRun(id: string, signal: AbortSignal) {
  return request<Run>(pathFor(id), signal);
}
export function updateRun(id: string, key: string, action: 'continue' | 'retry', signal: AbortSignal) {
  return request<Run>(pathFor(id), signal, { key, action });
}
