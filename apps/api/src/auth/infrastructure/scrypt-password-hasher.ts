import { randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions as NodeScryptOptions } from 'node:crypto';
import type { PasswordHasher } from '../domain/auth-ports.ts';

const scryptAsync = (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: NodeScryptOptions,
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derived) => {
      if (error !== null) reject(error);
      else resolve(derived as Buffer);
    });
  });

export interface ScryptOptions {
  readonly costParameter?: number;
  readonly blockSize?: number;
  readonly parallelization?: number;
  readonly keyLength?: number;
  readonly saltLength?: number;
}

/**
 * Hash de contraseñas con `scrypt` nativo (R2). Formato:
 * `scrypt$N=<n>$r=<r>$p=<p>$len=<len>$<saltHex>$<hashHex>`.
 * `verify` nunca lanza y compara en tiempo constante.
 */
export class ScryptPasswordHasher implements PasswordHasher {
  private readonly costParameter: number;
  private readonly blockSize: number;
  private readonly parallelization: number;
  private readonly keyLength: number;
  private readonly saltLength: number;

  constructor(options: ScryptOptions = {}) {
    this.costParameter = options.costParameter ?? 16384;
    this.blockSize = options.blockSize ?? 8;
    this.parallelization = options.parallelization ?? 1;
    this.keyLength = options.keyLength ?? 64;
    this.saltLength = options.saltLength ?? 16;
  }

  async hash(password: string): Promise<string> {
    const salt = randomBytes(this.saltLength);
    const derived = (await scryptAsync(password, salt, this.keyLength, {
      N: this.costParameter,
      r: this.blockSize,
      p: this.parallelization,
      maxmem: 64 * 1024 * 1024,
    })) as Buffer;
    return [
      'scrypt',
      `N=${this.costParameter}`,
      `r=${this.blockSize}`,
      `p=${this.parallelization}`,
      `len=${this.keyLength}`,
      salt.toString('hex'),
      derived.toString('hex'),
    ].join('$');
  }

  async verify(password: string, hash: string): Promise<boolean> {
    try {
      const parts = hash.split('$');
      if (parts.length !== 7 || parts[0] !== 'scrypt') return false;
      const params: Record<string, string> = {};
      for (const part of parts.slice(1, 5)) {
        const [key, value] = part.split('=') as [string, string];
        if (key === undefined || value === undefined) return false;
        params[key] = value;
      }
      const saltHex = parts[5] ?? '';
      const expectedHex = parts[6] ?? '';
      const keyLength = Number(params['len']);
      const expected = Buffer.from(expectedHex, 'hex');
      if (!Number.isInteger(keyLength) || keyLength <= 0 || expected.length === 0) return false;
      const derived = (await scryptAsync(password, Buffer.from(saltHex, 'hex'), keyLength, {
        N: Number(params['N']),
        r: Number(params['r']),
        p: Number(params['p']),
        maxmem: 64 * 1024 * 1024,
      })) as Buffer;
      return derived.length === expected.length && timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
}
