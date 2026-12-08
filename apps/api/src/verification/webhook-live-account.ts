import { chmod, readFile, writeFile } from 'node:fs/promises';
import { liveTiveConfig, discoverTestAccount, makeReadOnlyTransport } from './webhook-live-rest.ts';

const envFile = new URL('../../../../.env', import.meta.url);
const transport = makeReadOnlyTransport();

try {
  // El cliente de #5 requiere un número al construirlo, pero GET /Accounts
  // omite la cabecera de cuenta. No se usa este marcador en ninguna otra ruta.
  const accountId = await discoverTestAccount(liveTiveConfig(1), transport.fetchFn);
  const contents = await readFile(envFile, 'utf8');
  const lines = contents.split(/\r?\n/).filter((line) => !/^\s*(?:export\s+)?TIVE_ACCOUNT_ID\s*=/.test(line));
  while (lines.at(-1) === '') lines.pop();
  await chmod(envFile, 0o600);
  await writeFile(envFile, [...lines, `TIVE_ACCOUNT_ID=${accountId}`, ''].join('\n'), { mode: 0o600 });
  process.stdout.write('account id guardado\n');
} catch {
  const statuses = transport.reads.map(({ route, status }) => `${route} ${status}`).join(', ');
  process.stderr.write(`No se pudo guardar el Account ID de Test. ${statuses || 'Sin respuesta HTTP registrada.'}\n`);
  process.exitCode = 1;
}
