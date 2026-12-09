import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine, type BeepAdapter, type BeepResult, type SpeechAdapter, type VoiceInfo } from './audio-engine.ts';
import type { IncidentArrival } from './types.ts';
import { DEFAULT_SOUND } from './sound-patterns.ts';

export interface ManualClock {
  sleep(ms: number): Promise<void>;
  advance(ms: number): void;
  pending: number;
}

const manualClock = (): ManualClock => {
  const waiters: Array<{ ms: number; resolve: () => void }> = [];
  return {
    get pending() {
      return waiters.length;
    },
    sleep: (ms: number) =>
      new Promise<void>((resolve) => {
        waiters.push({ ms, resolve });
      }),
    advance: (ms: number) => {
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        const waiter = waiters[i];
        if (waiter === undefined) continue;
        if (waiter.ms <= ms) {
          waiters.splice(i, 1);
          waiter.resolve();
        } else {
          waiter.ms -= ms;
        }
      }
    },
  };
};

const arrival = (id: string, severity: 'critica' | 'relevante' | 'ordinaria' = 'critica'): IncidentArrival => ({
  seq: '1',
  incidentId: id,
  deviceId: 'dev-1',
  alertType: 'TEMP_HIGH',
  alertTypeLabel: 'Temperatura alta',
  severity,
  simulation: false,
  origin: 'webhook',
});

interface FakeBeep extends BeepAdapter {
  plays: number;
  cancels: number;
  results: Array<{ status: 'ended' | 'failed'; autoplay?: boolean }>;
  hang: boolean;
  patterns: unknown[];
}

const fakeBeep = (): FakeBeep => {
  const fake: FakeBeep = {
    plays: 0,
    cancels: 0,
    results: [],
    hang: false,
    patterns: [],
    play: (pattern?: unknown) => {
      fake.plays += 1;
      fake.patterns.push(pattern ?? null);
      const partial = fake.results.shift() ?? { status: 'ended' as const };
      const result: BeepResult = { status: partial.status, autoplay: partial.autoplay ?? false };
      let cancel!: () => void;
      const finished = new Promise<BeepResult>((resolve) => {
        cancel = () => {
          fake.cancels += 1;
          resolve({ status: 'failed', autoplay: false });
        };
        if (!fake.hang) queueMicrotask(() => resolve(result));
      });
      return { finished, cancel: () => cancel() };
    },
  };
  return fake;
};

interface FakeSpeech extends SpeechAdapter {
  spoken: Array<{ text: string; lang: string }>;
  cancels: number;
  voices: VoiceInfo[];
  results: Array<'ended' | 'error'>;
  refreshed: number;
  hang: boolean;
}

const fakeSpeech = (): FakeSpeech => {
  const fake: FakeSpeech = {
    spoken: [],
    cancels: 0,
    voices: [],
    results: [],
    refreshed: 0,
    hang: false,
    refreshVoices: () => {
      fake.refreshed += 1;
    },
    pickVoice: () => {
      const esMx = fake.voices.find((v) => v.lang.toLowerCase() === 'es-mx');
      return esMx ?? fake.voices.find((v) => v.lang.toLowerCase().startsWith('es')) ?? null;
    },
    speak: (text: string, lang: string) => {
      fake.spoken.push({ text, lang });
      const result = fake.results.shift() ?? 'ended';
      let cancel!: () => void;
      const finished = new Promise<'ended' | 'error'>((resolve) => {
        cancel = () => {
          fake.cancels += 1;
          resolve('error');
        };
        if (!fake.hang) queueMicrotask(() => resolve(result));
      });
      return { finished, cancel: () => cancel() };
    },
  };
  return fake;
};

const engineOf = (
  mode: 'all' | 'muted' = 'all',
): {
  engine: AudioEngine;
  beep: FakeBeep;
  speech: FakeSpeech;
  clock: ManualClock;
  events: Array<string>;
} => {
  const beep = fakeBeep();
  const speech = fakeSpeech();
  speech.voices = [{ name: 'Mónica', lang: 'es-MX' }];
  const clock = manualClock();
  const events: string[] = [];
  const engine = new AudioEngine(
    { beep, speech, clock, mode: () => mode },
    {
      onStarted: (req, channels) => {
        events.push(`started:${req.arrival.incidentId}:${[...channels].sort().join('+')}`);
      },
      onEnded: (req, outcome) => {
        events.push(`ended:${req.arrival.incidentId}:${outcome}`);
      },
      onNoVoice: (req) => {
        events.push(`novoice:${req.arrival.incidentId}`);
      },
    },
  );
  return { engine, beep, speech, clock, events };
};

const flush = async (rounds = 20): Promise<void> => {
  for (let i = 0; i < rounds; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

/** R7: el audio solo vive tras el gesto explícito y la denegación es recuperable. */
describe('R7: la puerta de audio exige gesto y no hace nada antes', () => {
  test('sin activar no hay reproducción ni aviso de prueba', async () => {
    const { engine, beep, speech, events } = engineOf();
    assert.equal(engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 't' }), 'suppressed');
    await flush();
    assert.equal(beep.plays, 0);
    assert.equal(speech.spoken.length, 0);
    assert.deepEqual(events, []);
  });

  test('activar habilita sin reproducir nada por sí solo', async () => {
    const { engine, beep, speech } = engineOf();
    engine.enable();
    await flush();
    assert.equal(beep.plays, 0);
    assert.equal(speech.spoken.length, 0);
  });

  test('denegación de autoplay bloquea con aviso y reactivar recupera', async () => {
    const { engine, beep, events } = engineOf();
    engine.enable();
    beep.results.push({ status: 'failed', autoplay: true });
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 't' });
    await flush();
    assert.equal(engine.isBlocked(), true);
    assert.ok(events.includes('ended:a:blocked'));
    const plays = beep.plays;
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 't' });
    await flush();
    assert.equal(beep.plays, plays);
    engine.enable();
    assert.equal(engine.isBlocked(), false);
    engine.enqueue({ arrival: arrival('c'), text: 't', voiceText: 't' });
    await flush();
    assert.equal(beep.plays, plays + 1);
  });
});

/** R8: cola FIFO sin solapamiento, fin/error y perro guardián de 20 s. */
describe('R8: la cola reproduce de a un ciclo con fin controlado', () => {
  test('ráfaga en orden sin solapar voz ni sonido', async () => {
    const { engine, beep, speech, events } = engineOf();
    engine.enable();
    engine.enqueue({ arrival: arrival('a'), text: 'ta', voiceText: 'va' });
    engine.enqueue({ arrival: arrival('b'), text: 'tb', voiceText: 'vb' });
    await flush();
    assert.deepEqual(events, [
      'started:a:sound',
      'started:a:voice',
      'ended:a:ended',
      'started:b:sound',
      'started:b:voice',
      'ended:b:ended',
    ]);
    assert.equal(beep.plays, 2);
    assert.deepEqual(
      speech.spoken.map((s) => s.text),
      ['va', 'vb'],
    );
  });

  test('un ciclo sin fin libera el turno a los 20 s y el tardío no afecta', async () => {
    const { engine, speech, events, clock } = engineOf();
    engine.enable();
    speech.hang = true;
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    await flush(5);
    assert.ok(!events.some((e) => e === 'ended:a:timeout'));
    clock.advance(20_000);
    await flush();
    assert.ok(events.includes('ended:a:timeout'));
    // El fin tardío de la voz colgada ya no reabre ni duplica el ciclo.
    speech.hang = false;
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 'v' });
    await flush();
    assert.ok(events.includes('started:b:voice'));
    assert.equal(events.filter((e) => e === 'ended:a:timeout').length, 1);
  });

  test('error de voz cierra el ciclo y sigue con el siguiente', async () => {
    const { engine, speech, events } = engineOf();
    engine.enable();
    speech.results.push('error');
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 'v' });
    await flush();
    assert.ok(events.includes('ended:a:error'));
    assert.ok(events.includes('started:b:voice'));
  });
});

/** R9: sin voz suena el pitido con aviso visual; la voz nueva solo afecta ciclos futuros. */
describe('R9: degradación a sonido y aviso cuando no hay voz', () => {
  test('sin voces ni API: pitido, aviso visual y ciclo terminado', async () => {
    const beep = fakeBeep();
    const clock = manualClock();
    const events: string[] = [];
    const engine = new AudioEngine(
      { beep, speech: null, clock, mode: () => 'all' },
      {
        onStarted: (req, channels) => {
          events.push(`started:${[...channels].join('+')}`);
        },
        onEnded: (_req, outcome) => {
          events.push(`ended:${outcome}`);
        },
        onNoVoice: () => {
          events.push('novoice');
        },
      },
    );
    engine.enable();
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    await flush();
    assert.deepEqual(events, ['started:sound', 'novoice', 'ended:ended']);
  });

  test('la voz que aparece luego solo afecta ciclos aún no iniciados', async () => {
    const { engine, speech, events } = engineOf();
    speech.voices = [];
    engine.enable();
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    await flush();
    assert.ok(events.includes('novoice:a'));
    speech.voices = [{ name: 'Mónica', lang: 'es-MX' }];
    engine.refreshVoices();
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 'v' });
    await flush();
    assert.ok(events.includes('started:b:voice'));
    assert.equal(speech.refreshed, 1);
  });
});

/** R6: silenciar cancela el turno, vacía la cola y el tablero sigue. */
describe('R6: el silencio cancela y vacía sin romper lo siguiente', () => {
  test('clear durante el ciclo cancela canales y descarta pendientes', async () => {
    const { engine, beep, speech, events } = engineOf();
    engine.enable();
    beep.hang = true;
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 'v' });
    await flush(3);
    assert.ok(events.includes('started:a:sound'));
    engine.clear();
    await flush();
    assert.ok(events.includes('ended:a:cancelled'));
    assert.ok(!events.some((e) => e.startsWith('started:b')));
    assert.ok(beep.cancels + speech.cancels >= 1);
    beep.hang = false;
    engine.enqueue({ arrival: arrival('c'), text: 't', voiceText: 'v' });
    await flush();
    assert.ok(events.includes('started:c:voice'));
  });
});

/** R8: el ciclo pasa el patrón de la familia al adaptador de sonido. */
describe('R8: el motor usa el sonido de la solicitud y expone ocupación', () => {
  test('beep recibe el patrón pedido y el defecto si se omite', async () => {
    const { engine, beep } = engineOf();
    engine.enable();
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v', sound: { name: 'shock', steps: [] } });
    engine.enqueue({ arrival: arrival('b'), text: 't', voiceText: 'v' });
    await flush();
    assert.deepEqual(beep.patterns, [{ name: 'shock', steps: [] }, DEFAULT_SOUND]);
  });

  test('isBusy refleja ciclo activo y cola', async () => {
    const { engine } = engineOf();
    engine.enable();
    assert.equal(engine.isBusy(), false);
    engine.enqueue({ arrival: arrival('a'), text: 't', voiceText: 'v' });
    assert.equal(engine.isBusy(), true);
    await flush();
    assert.equal(engine.isBusy(), false);
  });
});
