import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { aliasHookArgs } from '../../../api/src/test-support/alias-hook-args.ts';

const apiDir = fileURLToPath(new URL('../../../api/src/', import.meta.url));

/** Inserta filas mínimas del tablero en una base ya migrada. */
export interface SeedIncident {
  id: string;
  status: 'open' | 'in_progress' | 'resolved';
  deviceId: string;
  shipmentId?: string | null;
  alertId?: string | null;
  openedAt: string;
  closedAt?: string | null;
}

export async function seedDashboard(
  dbUrl: string,
  data: {
    incidents?: SeedIncident[];
    alerts?: Array<{
      alertId: string;
      isClosed: boolean;
      deviceId: string;
      shipmentId?: string | null;
      occurredAt?: string | null;
      alertType?: string | null;
    }>;
    readings?: Array<{
      deviceId: string;
      entryTime: string;
      shipmentId?: string | null;
      temperatureCelsius?: number | null;
      humidityPercent?: number | null;
      lightLux?: number | null;
      batteryPercent?: number | null;
      latitude?: string | null;
      longitude?: string | null;
      address?: string | null;
    }>;
    users?: Array<{ email: string; passwordHash: string; role: string }>;
  },
): Promise<void> {
  const pool = new Pool({ connectionString: dbUrl });
  try {
    for (const incident of data.incidents ?? []) {
      await pool.query(
        `INSERT INTO incidents (id, status, device_id, shipment_id, alert_id, opened_at, closed_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          incident.id,
          incident.status,
          incident.deviceId,
          incident.shipmentId ?? null,
          incident.alertId ?? null,
          incident.openedAt,
          incident.closedAt ?? null,
        ],
      );
    }
    for (const alert of data.alerts ?? []) {
      await pool.query(
        `INSERT INTO alerts (alert_id, is_closed, device_id, shipment_id, occurred_at, alert_type) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          alert.alertId,
          alert.isClosed,
          alert.deviceId,
          alert.shipmentId ?? null,
          alert.occurredAt ?? null,
          alert.alertType ?? null,
        ],
      );
    }
    for (const reading of data.readings ?? []) {
      await pool.query(
        `INSERT INTO readings (device_id, entry_time, shipment_id, temperature_celsius, humidity_percent, light_lux, battery_percent, latitude, longitude, location_address) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          reading.deviceId,
          reading.entryTime,
          reading.shipmentId ?? null,
          reading.temperatureCelsius ?? null,
          reading.humidityPercent ?? null,
          reading.lightLux ?? null,
          reading.batteryPercent ?? null,
          reading.latitude ?? null,
          reading.longitude ?? null,
          reading.address ?? null,
        ],
      );
    }
    for (const user of data.users ?? []) {
      await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3)`, [
        user.email,
        user.passwordHash,
        user.role,
      ]);
    }
  } finally {
    await pool.end();
  }
}

export async function queryDb(
  dbUrl: string,
  sql: string,
  params: unknown[] = [],
): Promise<Array<Record<string, unknown>>> {
  const pool = new Pool({ connectionString: dbUrl });
  try {
    const { rows } = await pool.query(sql, params as unknown[]);
    return rows as Array<Record<string, unknown>>;
  } finally {
    await pool.end();
  }
}

const waitForOutput = async (output: () => string, marker: string, ms = 20_000): Promise<void> => {
  const started = performance.now();
  while (!output().includes(marker)) {
    if (performance.now() - started > ms) throw new Error(`timeout esperando "${marker}": ${output().slice(-500)}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

/** Arranca la API real del worktree contra la base indicada. */
export async function startApi(
  dbUrl: string,
  port: number,
  extraEnv: Record<string, string> = {},
): Promise<{ stop: () => Promise<void> }> {
  const child: ChildProcess = spawn(process.execPath, [...aliasHookArgs, join(apiDir, 'main.ts')], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      PATH: process.env.PATH ?? '',
      DATABASE_URL: dbUrl,
      PORT: String(port),
      WORKER_POLL_INTERVAL_MS: '60000',
      ...extraEnv,
    },
  });
  let output = '';
  child.stdout?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    output += chunk.toString();
  });
  await waitForOutput(() => output, `puerto ${port}`);
  return {
    stop: async () => {
      child.kill('SIGTERM');
      const exited = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 5000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve(true);
        });
      });
      if (!exited) child.kill('SIGKILL');
    },
  };
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

/** Estático de `dist` con fallback de SPA y proxy de `/api` al mismo origen (cookies de #9). */
export async function startWeb(
  distDir: string,
  port: number,
  apiTarget: string,
): Promise<{ stop: () => Promise<void> }> {
  const server: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    void (async () => {
      const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
      if (url.pathname.startsWith('/api/')) {
        const target = new URL(url.pathname + url.search, apiTarget);
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(req.headers)) {
          if (typeof value === 'string') headers[key] = value;
        }
        const upstream = await fetch(target, {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : (req as unknown as BodyInit),
          // @ts-expect-error duplex necesario para reenviar el cuerpo en Node 26
          duplex: 'half',
        });
        res.writeHead(upstream.status, Object.fromEntries(upstream.headers.entries()));
        if (upstream.body === null) {
          res.end();
          return;
        }
        try {
          for await (const chunk of upstream.body as unknown as AsyncIterable<Uint8Array>) {
            res.write(chunk);
          }
          res.end();
        } catch {
          // El upstream se perdió a mitad de stream (p. ej. SSE): se cierra para
          // que el cliente vuelva a conectar (R9/R10).
          try {
            res.end();
          } catch {
            // Cliente ya desconectado.
          }
        }
        return;
      }
      const filePath = join(distDir, url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
      const file = existsSync(filePath) && !filePath.endsWith('/') ? filePath : join(distDir, 'index.html');
      try {
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end();
      }
    })().catch(() => {
      try {
        res.writeHead(502);
        res.end();
      } catch {
        // Cliente ya desconectado.
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    stop: async () => {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}
