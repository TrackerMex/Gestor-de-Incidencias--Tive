import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { AuthUser } from '@/auth/domain/auth-types.ts';
import type { IssuedSession, SessionClaims, SessionService } from '@/auth/domain/auth-ports.ts';

export interface HmacSessionOptions {
  readonly secret: string;
  readonly ttlSeconds: number;
  readonly now?: () => number;
}

const b64u = (bytes: Buffer): string => bytes.toString('base64url');
const unb64u = (text: string): Buffer => Buffer.from(text, 'base64url');

/**
 * Sesiones firmadas con HMAC-SHA256 (R2): `payload_b64.sig_b64` con
 * `{ sub, role, exp, sid }`. Verificación en tiempo constante; expira por TTL.
 * No incluye secretos en errores (nunca lanza).
 */
export class HmacSessionService implements SessionService {
  private readonly secret: Buffer;
  private readonly ttlSeconds: number;
  private readonly now: () => number;

  constructor(options: HmacSessionOptions) {
    this.secret = Buffer.from(options.secret, 'utf8');
    this.ttlSeconds = options.ttlSeconds;
    this.now = options.now ?? Date.now;
  }

  issue(user: Pick<AuthUser, 'id' | 'role'>): IssuedSession {
    const payload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        sid: randomUUID(),
        role: user.role,
        exp: Math.floor(this.now() / 1000) + this.ttlSeconds,
      }),
      'utf8',
    );
    const signature = createHmac('sha256', this.secret).update(payload).digest();
    return { token: `${b64u(payload)}.${b64u(signature)}`, maxAgeSeconds: this.ttlSeconds };
  }

  verify(token: string): SessionClaims | null {
    try {
      const [payloadB64, sigB64] = token.split('.');
      if (payloadB64 === undefined || sigB64 === undefined) return null;
      const payload = unb64u(payloadB64);
      const signature = unb64u(sigB64);
      const expected = createHmac('sha256', this.secret).update(payload).digest();
      if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) {
        return null;
      }
      const claims = JSON.parse(payload.toString('utf8')) as Record<string, unknown>;
      if (typeof claims['sub'] !== 'string' || (claims['role'] !== 'admin' && claims['role'] !== 'monitorista')) {
        return null;
      }
      if (typeof claims['exp'] !== 'number' || claims['exp'] * 1000 <= this.now()) return null;
      return { sub: claims['sub'], role: claims['role'] };
    } catch {
      return null;
    }
  }
}
