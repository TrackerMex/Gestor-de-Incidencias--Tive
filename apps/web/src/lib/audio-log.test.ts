import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AudioLog, AUDIO_LOG_LIMIT, type StoredLogEntry } from './audio-log.ts';

const memoryStorage = (): Storage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  const storage = {
    data,
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  return storage;
};

/** R11: bitácora de pestaña en sessionStorage, tope 100, sin repetir audio. */
describe('R11: la bitácora guarda emitidos e informativos con hora UTC', () => {
  test('empezar un canal crea una entrada y el fin actualiza canales y resultado', () => {
    const storage = memoryStorage();
    const log = new AudioLog(storage, () => new Date('2026-12-01T00:30:00.000Z'));
    log.beginAviso({
      incidentId: 'i-1',
      severity: 'critica',
      alertTypeLabel: 'Temperatura alta',
      deviceId: 'dev-1',
    });
    log.finishAviso('i-1', 'ended', [
      { channel: 'sound', result: 'ended' },
      { channel: 'voice', result: 'ended' },
    ]);
    const entries = log.list();
    assert.equal(entries.length, 1);
    assert.deepEqual(entries[0], {
      kind: 'announced',
      incidentId: 'i-1',
      at: '2026-12-01T00:30:00.000Z',
      severity: 'critica',
      alertTypeLabel: 'Temperatura alta',
      deviceId: 'dev-1',
      channels: [
        { channel: 'sound', result: 'ended' },
        { channel: 'voice', result: 'ended' },
      ],
      outcome: 'ended',
      note: null,
    });
  });

  test('informativas de recuperación no cuentan como emitidas y llevan su nota', () => {
    const storage = memoryStorage();
    const log = new AudioLog(storage, () => new Date('2026-12-01T00:30:00.000Z'));
    log.addInfo({ incidentId: 'i-9', severity: 'relevante', alertTypeLabel: 'T', deviceId: 'd' }, 'recovered');
    const entries = log.list();
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.kind, 'info');
    assert.equal((entries[0] as StoredLogEntry & { note?: string }).note, 'recovered');
  });

  test('tope de 100: la 101 descarta la más antigua', () => {
    const storage = memoryStorage();
    const log = new AudioLog(storage, () => new Date('2026-12-01T00:00:00.000Z'));
    for (let i = 0; i < AUDIO_LOG_LIMIT + 1; i += 1) {
      log.addInfo({ incidentId: `i-${i}`, severity: 'critica', alertTypeLabel: 'T', deviceId: 'd' }, 'gap');
    }
    const entries = log.list();
    assert.equal(entries.length, AUDIO_LOG_LIMIT);
    assert.equal(entries[0]?.incidentId, 'i-1');
    assert.equal(entries[AUDIO_LOG_LIMIT - 1]?.incidentId, `i-${AUDIO_LOG_LIMIT}`);
  });

  test('sin almacenamiento la bitácora sigue operando la visita en memoria', () => {
    const failing = {
      getItem: (): string | null => {
        throw new Error('denegado');
      },
      setItem: (): void => {
        throw new Error('denegado');
      },
      removeItem: (): void => {},
      clear: (): void => {},
      key: (): null => null,
      length: 0,
    };
    const log = new AudioLog(failing, () => new Date('2026-12-01T00:00:00.000Z'));
    log.addInfo({ incidentId: 'i-1', severity: 'critica', alertTypeLabel: 'T', deviceId: 'd' }, 'gap');
    assert.equal(log.list().length, 1);
  });

  test('restaurar no marca nada como emitido ni programa audio', () => {
    const storage = memoryStorage();
    const first = new AudioLog(storage, () => new Date('2026-12-01T00:00:00.000Z'));
    first.addInfo({ incidentId: 'i-1', severity: 'critica', alertTypeLabel: 'T', deviceId: 'd' }, 'recovered');
    const second = new AudioLog(storage, () => new Date('2026-12-02T00:00:00.000Z'));
    assert.deepEqual(
      second.list().map((e) => e.incidentId),
      ['i-1'],
    );
  });
});
