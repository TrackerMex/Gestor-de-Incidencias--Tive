import { chmod, mkdir, open, readdir, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { ReceivedDelivery } from '@/ingestion/domain/received-delivery.ts';
import { SpoolUnavailableError, type SpooledDelivery, type SpoolStore } from '@/ingestion/domain/spool-store.ts';

interface SpoolFile {
  readonly receipt_id: string;
  readonly received_at: string;
  readonly body_base64: string;
}

/**
 * Respaldo en disco (R6): un archivo JSON por recepción con `receipt_id`,
 * `received_at` y cuerpo original en base64. Escritura durable: temporal en
 * el mismo directorio + fsync del archivo + renombrado atómico + fsync del
 * directorio. Solo se leen archivos publicados (`*.json`, nunca `*.tmp`).
 */
export class FileSpoolStore implements SpoolStore {
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
  }
  async save(delivery: ReceivedDelivery): Promise<void> {
    const record: SpoolFile = {
      receipt_id: delivery.receiptId,
      received_at: delivery.receivedAt.toISOString(),
      body_base64: Buffer.from(delivery.rawBody).toString('base64'),
    };
    const finalPath = path.join(this.dir, `${delivery.receiptId}.json`);
    const tmpPath = `${finalPath}.${process.pid}.tmp`;
    try {
      // Directorio privado (0700) sin depender del umask: el modo de mkdir lo
      // recorta el umask, así que se fija después con chmod aunque ya existiera.
      await mkdir(this.dir, { recursive: true, mode: 0o700 });
      await chmod(this.dir, 0o700);
      const handle = await open(tmpPath, 'w', 0o600);
      try {
        await handle.chmod(0o600);
        await handle.writeFile(JSON.stringify(record));
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(tmpPath, finalPath);
      const dirHandle = await open(this.dir, 'r');
      try {
        await dirHandle.sync();
      } finally {
        await dirHandle.close();
      }
    } catch {
      throw new SpoolUnavailableError('el respaldo no confirmó la escritura');
    }
  }

  async list(): Promise<{ readonly deliveries: readonly SpooledDelivery[]; readonly corrupt: readonly string[] }> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return { deliveries: [], corrupt: [] };
      }
      throw new SpoolUnavailableError('no se pudo leer el respaldo');
    }
    const deliveries: SpooledDelivery[] = [];
    const corrupt: string[] = [];
    for (const name of names.sort()) {
      if (!name.endsWith('.json') || name.endsWith('.tmp')) continue;
      const parsed = await this.readFile(name);
      if (parsed === null) {
        corrupt.push(name);
        continue;
      }
      deliveries.push(parsed);
    }
    return { deliveries, corrupt };
  }

  async remove(receiptId: string): Promise<void> {
    try {
      await unlink(path.join(this.dir, `${receiptId}.json`));
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new SpoolUnavailableError('no se pudo retirar el respaldo');
      }
    }
  }

  private async readFile(name: string): Promise<SpooledDelivery | null> {
    let raw: string;
    try {
      const handle = await open(path.join(this.dir, name), 'r');
      try {
        raw = await handle.readFile('utf8');
      } finally {
        await handle.close();
      }
    } catch {
      return null;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as Record<string, unknown>)['receipt_id'] !== 'string' ||
      typeof (parsed as Record<string, unknown>)['received_at'] !== 'string' ||
      typeof (parsed as Record<string, unknown>)['body_base64'] !== 'string'
    ) {
      return null;
    }
    const record = parsed as Record<string, string>;
    const receivedAt = new Date(record['received_at'] ?? '');
    let rawBody: Buffer;
    try {
      rawBody = Buffer.from(record['body_base64'] ?? '', 'base64');
    } catch {
      return null;
    }
    if (Number.isNaN(receivedAt.getTime())) return null;
    return {
      receiptId: record['receipt_id'] ?? '',
      receivedAt,
      rawBody: new Uint8Array(rawBody),
    };
  }
}
