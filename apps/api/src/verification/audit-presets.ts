import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { auditAccounts, DETAIL_LIMIT } from './application/audit-accounts.ts';
import type { AuditReader } from '@/tive-api/domain/audit-contract.ts';
import { coverage } from '@/tive-api/domain/audit-coverage.ts';
import { compare, inventory } from '@/tive-api/domain/audit-inventory.ts';
import { AUDIT_LIMITS, createAuditReader } from '@/tive-api/infrastructure/audit-reader.ts';

type Audit = Awaited<ReturnType<typeof auditAccounts>>;
type Comparison = ReturnType<typeof compare>[number];

function evidence(audit: Audit, index: number, comparison: Comparison) {
  const { data, requests, durationMs, errors } = audit.results[index]!;
  const presets = inventory(data.presets, data.details);
  const findings = coverage(data);
  const questions = [
    'Coincidencia de nombres · ' + comparison.matchedNames + '/10. Los IDs de plataforma quedan sin verificar.',
    'Asignación por defecto pendiente. Una lectura no demuestra la causa.',
    'Actualización de envíos pendiente. Requiere verificar una escritura.',
    'Actualización de dispositivos pendiente. Requiere verificar una escritura.',
    'Asignaciones observadas en Devices.alertPresetIds y en tramos de Shipments. Ver cobertura y errores.',
    'Origen por webhook pendiente de una muestra real anonimizada. REST se informa por separado.',
    'Significado de resguardo y puerto pendiente. El nombre no demuestra el tipo de regla.',
    'Umbral de luz parcial. Ver triggerValue y triggerUnit en el inventario. Un valor nulo queda sin confirmar.',
    'Notificaciones de P01 · ' +
      (comparison.comparison?.baseline.length
        ? 'ver indicadores de lista y detalle del preset asociado.'
        : 'sin identificar.'),
    'Destinatarios · comparar los conteos en el inventario. La causa de diferencias queda pendiente.',
    'Retirada de asignaciones pendiente de revisión documental. No se ejecutó.',
    'OAuth client_credentials y límite local de ' +
      AUDIT_LIMITS.requestsPerMinute +
      ' GET por minuto por ruta y cuenta. Ver límites y errores.',
    'Rangos permitidos pendientes. Los valores observados no determinan los extremos válidos.',
  ];
  return {
    account: 'A' + (index + 1),
    date: new Date().toISOString(),
    requests,
    listingRequests: audit.listingRequests,
    durationMs,
    limits: { ...AUDIT_LIMITS, detailLimitPerResource: DETAIL_LIMIT },
    errors: [
      ...audit.listingErrors.map((e) => 'accounts:' + e),
      ...audit.unknown.map(() => 'accounts:unverified'),
      ...errors,
    ],
    presets,
    comparison,
    coverage: findings,
    questions,
  };
}

function report(item: ReturnType<typeof evidence>) {
  const { coverage: c, comparison, limits } = item;
  const lines = [
    '# Auditoría de Tive · ' + item.account,
    item.date +
      ' · ' +
      item.requests +
      ' GET en ' +
      item.durationMs +
      ' ms. Listado común de cuentas en ' +
      item.listingRequests +
      ' GET.',
    '## Alcance y límites',
    'Alertas REST de las últimas ' +
      limits.alertHours +
      ' h por consulta. Máximo de ' +
      limits.maxPages +
      ' páginas de ' +
      limits.pageSize +
      ' filas y ' +
      limits.detailLimitPerResource +
      ' consultas de detalle por recurso.',
    'Errores y límites alcanzados · ' +
      (item.errors.join(', ') || 'ninguno registrado') +
      '. Las lecturas incompletas no demuestran ausencias.',
    '## Presets',
    item.presets.length +
      ' observados. Coinciden ' +
      comparison.matchedNames +
      '/10 nombres. Referencia · ' +
      comparison.reference +
      '. Candidata · ' +
      (comparison.candidate ? 'sí' : 'no') +
      '.',
    'El inventario, los indicadores y las diferencias se detallan en snapshot_presets.json.',
    '## Evidencia de reglas',
    'La protección efectiva y la recepción por webhook siguen sin confirmar.',
    '| Nivel | Revisados | Batería | Luz |\n|---|---:|---:|---:|\n' +
      ['devices', 'legs']
        .map((key, i) => {
          const level = i ? c.legs : c.devices;
          return (
            '| ' +
            (key === 'devices' ? 'Dispositivos' : 'Tramos') +
            ' | ' +
            level.inspected +
            ' | ' +
            level.battery +
            ' | ' +
            level.light +
            ' |'
          );
        })
        .join('\n'),
    'Envíos sin datos de tramos · ' + (c.shipmentsWithoutLegData.join(', ') || 'ninguno observado'),
    ...[...c.devices.entities, ...c.legs.entities]
      .filter((e) => e.battery !== 'evidencia' || e.light !== 'evidencia')
      .map((e) => e.alias + ' · Batería ' + e.battery + ' · Luz ' + e.light),
    '## Alertas REST',
    ...[c.rest.devices, c.rest.shipments].map(
      (r, i) =>
        (i ? 'Envíos' : 'Dispositivos') +
        ' · ' +
        r.observations +
        ' observaciones, ' +
        r.known +
        ' vinculadas, ' +
        r.unresolved +
        ' sin resolver, ' +
        r.withoutId +
        ' sin ID.',
    ),
    '## Preguntas del brief',
    item.questions.map((q, i) => i + 1 + '. ' + q).join('\n'),
  ];
  return lines.join('\n\n') + '\n';
}

export async function runAudit(reader: AuditReader, args: string[], home: string, print: (text: string) => void) {
  const { values } = parseArgs({
    args,
    options: { list: { type: 'boolean' }, account: { type: 'string', multiple: true }, reference: { type: 'string' } },
  });
  const ids = values.account ?? [];
  if (
    (values.list && ids.length) ||
    (values.reference !== undefined && !ids.includes(values.reference)) ||
    ids.some((id) => !/^\d+$/.test(id))
  )
    throw Error('selección inválida');
  const audit = await auditAccounts(reader, ids, values.reference);
  if (audit.listingErrors.length) print('Listado incompleto · ' + audit.listingErrors.join(', '));
  if (!ids.length) {
    for (const a of audit.accounts) print(a.id + ' ' + JSON.stringify(a.name));
    if (!audit.accounts.length) print('Sin cuentas disponibles.');
    return;
  }
  for (const id of audit.unknown) print('Cuenta no verificada en posición ' + (ids.indexOf(id) + 1));
  if (!audit.results.length) return;
  const selectionIncomplete = !!(audit.unknown.length || audit.listingErrors.length);
  const comparisons = compare(
    audit.results.map((r) => ({
      ...r.data,
      complete: r.data.complete && (!selectionIncomplete || audit.referenceIndex !== undefined),
    })),
    audit.referenceIndex,
  );
  const dir = await mkdtemp(join(home, 'tive-audit-'));
  for (const [index, comparison] of comparisons.entries()) {
    const item = evidence(audit, index, comparison);
    const folder = join(dir, item.account);
    await mkdir(folder, { mode: 0o700 });
    await writeFile(join(folder, 'snapshot_presets.json'), JSON.stringify(item, null, 2) + '\n', { mode: 0o600 });
    await writeFile(join(folder, 'informe.md'), report(item), { mode: 0o600 });
    print(
      item.account +
        ' · posición ' +
        (ids.indexOf(audit.valid[index]!) + 1) +
        ' · ' +
        item.errors.length +
        ' incidencias de lectura',
    );
  }
  return dir;
}

if (import.meta.main) {
  const { TIVE_CLIENT_ID: clientId, TIVE_CLIENT_SECRET: clientSecret } = process.env;
  if (!clientId || !clientSecret || clientId === 'change-me' || clientSecret === 'change-me') {
    process.stderr.write('Configura las credenciales OAuth de Tive antes de auditar.\n');
    process.exitCode = 1;
  } else {
    try {
      const args = process.argv.slice(2);
      if (!args.some((a) => a === '--account' || a.startsWith('--account=')) && !process.stdout.isTTY) throw Error();
      const dir = await runAudit(createAuditReader({ clientId, clientSecret }), args, homedir(), (s) =>
        process.stdout.write(s + '\n'),
      );
      if (dir) process.stdout.write('Informes en ~/' + dir.split('/').at(-1) + '\n');
      else if (args.some((a) => a.startsWith('--account'))) process.exitCode = 1;
    } catch {
      process.stderr.write(
        'Revisa la terminal interactiva, los permisos y la selección (--list o --account ID [--reference ID]).\n',
      );
      process.exitCode = 1;
    }
  }
}
