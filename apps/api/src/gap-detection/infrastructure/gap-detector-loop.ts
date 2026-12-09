import type { GapEvaluation } from '@/gap-detection/domain/gap-ports.ts';

export interface GapLoopTimer {
  sleep(ms: number): Promise<void>;
}

export interface GapLoopDeps {
  readonly detector: { evaluate(): Promise<GapEvaluation> };
  readonly timer: GapLoopTimer;
  readonly intervalMs: number;
  readonly shouldStop: () => boolean;
}

/**
 * Bucle de detección de huecos (R12): evaluación inmediata al arrancar (la
 * ronda temprana no espera al temporizador de #7) y ciclos no superpuestos
 * cada `intervalMs` desde el fin del anterior. Una evaluación que falla no
 * detiene el bucle; al cerrar no se inician evaluaciones nuevas y la activa
 * termina sin interrumpir la ronda que #7 ya admitió.
 */
export async function runGapLoop(deps: GapLoopDeps): Promise<void> {
  while (!deps.shouldStop()) {
    try {
      await deps.detector.evaluate();
    } catch {
      // Se reintenta en el siguiente ciclo sin tumbar el bucle.
    }
    await deps.timer.sleep(deps.intervalMs);
    if (deps.shouldStop()) break;
  }
}
