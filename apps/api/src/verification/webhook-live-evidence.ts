import { randomInt } from 'node:crypto';

const privateKey =
  /^(?:accesstoken|refreshtoken|authorization|tivesignature|xtivesignature|signature|secret|secretkey|clientsecret|password|cookie|setcookie|apikey)$/i;
const DAY_MS = 86_400_000;

// Alias de una sola ejecución. El desplazamiento y el mapa viven en memoria.
export function createAnonymizer() {
  const aliases = new Map<string | number, string | number>();
  const shiftDays = randomInt(10_000, 20_000);
  const coordinates = { latitude: 0, longitude: 0 };
  const redact = (value: unknown, key = ''): unknown => {
    if (value === null || typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.map((item) => redact(item, key));
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([name]) => !privateKey.test(name.replace(/[^a-z]/gi, '')))
          .map(([name, child]) => [name, redact(child, name)]),
      );
    }
    if (typeof value === 'number') {
      if (/^(latitude|longitude)$/i.test(key)) return coordinates[key.toLowerCase() as keyof typeof coordinates];
      if (/(date|time|epoch|timestamp)/i.test(key) && value > 1_000_000_000) {
        return value - shiftDays * (value > 100_000_000_000 ? DAY_MS : DAY_MS / 1_000);
      }
      const substitute =
        aliases.get(value) ?? (Number.isInteger(value) ? 10_000 + aliases.size : (100 + aliases.size) / 100);
      aliases.set(value, substitute);
      return substitute;
    }
    if (typeof value !== 'string' || value === '') return value;
    if (/^(?:0001|9999)-\d\d-\d\d(?:[T ].*)?$/.test(value)) return value;
    const date = /^(\d{4}-\d\d-\d\d)((?:[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?)$/.exec(value);
    if (date) {
      const utc = Date.parse(date[1] + 'T00:00:00Z');
      if (Number.isFinite(utc)) return new Date(utc - shiftDays * DAY_MS).toISOString().slice(0, 10) + date[2];
    }
    const n = String(aliases.size + 1);
    const substitute =
      aliases.get(value) ??
      (/^https?:\/\//i.test(value)
        ? `https://example.invalid/muestra-${n}`
        : /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value)
          ? `00000000-0000-4000-8000-${n.padStart(12, '0')}`
          : `muestra-${n}`);
    aliases.set(value, substitute);
    return substitute;
  };
  return (value: unknown): unknown => redact(value);
}
