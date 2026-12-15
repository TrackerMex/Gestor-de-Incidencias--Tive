import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, inventory, rules } from './audit-inventory.ts';

const battery = { type: 'BatteryPowerMin', triggerUnit: '%', triggerValue: '40', isActiveInTransit: true };
const light = { type: 'LightChanges', isActiveAtOrigin: true };
test('R5: distingue cero, falso y ausencia entre lista y detalle, sin datos libres', () => {
  const input = {
    id: 321,
    name: 'privado',
    description: 'privado',
    notifyWhenActive: false,
    assignees: [],
    percentTriggers: [battery],
    temperatureTriggers: [
      {
        type: 'TemperatureMin',
        triggerValue: '0',
        triggerUnit: 'C',
        intervalDelay: 0,
        intervalDelayUnit: 'Minutes',
        isActiveAtDestination: false,
      },
    ],
    geofenceTriggers: [{ type: 'LocationPerimeter', alertOn: 'Outside', locationId: 456 }],
    shockLightTriggers: [light, { type: 'privado', triggerValue: 'privado', triggerUnit: 'privado' }],
  };
  const output = inventory(
    [input, { id: 654 }],
    new Map([['321', { assignees: ['privado'], notifyAllCollaborators: true }]]),
  );
  assert.doesNotMatch(JSON.stringify(output), /privado|321|456|654/);
  const [first, second] = output;
  assert.ok(first?.detail);
  assert.equal(first.alias, 'P1');
  assert.equal(first.list.notifyWhenActive, false);
  assert.equal(first.list.notifyAllCollaborators, null);
  assert.equal(first.list.assignees, 0);
  assert.equal(first.detail.assignees, 1);
  assert.equal(first.detail.notifyAllCollaborators, true);
  assert.equal(second?.detail, null);
  assert.equal(second?.list.assignees, null);
  assert.equal(second?.list.triggerCounts.percentTriggers, null);
  assert.equal(first.list.triggerCounts.percentTriggers, 1);
  assert.equal(inventory([{ percentTriggers: [] }], new Map())[0]?.list.triggerCounts.percentTriggers, 0);
  const temperature = first.list.triggers.find((t) => t.type === 'TemperatureMin');
  assert.equal(temperature?.triggerValue, 0);
  assert.equal(temperature?.intervalDelay, 0);
  assert.equal(temperature?.intervalDelayUnit, 'Minutes');
  assert.equal(temperature?.isActiveAtDestination, false);
  assert.equal(first.list.triggers.find((t) => t.type === 'LocationPerimeter')?.alertOn, 'Outside');
  assert.equal(first.list.triggers.find((t) => t.type === 'LightChanges')?.triggerValue, null);
});
test('R5: elimina reglas deshabilitadas y conserva las demás familias al leer un detalle parcial', () => {
  const preset = { percentTriggers: [battery], shockLightTriggers: [light] };
  assert.deepEqual(rules(preset), { battery: true, light: true });
  assert.deepEqual(rules(preset, { percentTriggers: [{ ...battery, isEnabled: false }] }), {
    battery: false,
    light: true,
  });
  assert.deepEqual(
    rules({
      shockLightTriggers: [
        { ...light, isActiveAtOrigin: false, isActiveInTransit: false, isActiveAtDestination: false },
      ],
    }),
    { battery: false, light: false },
  );
  assert.equal(rules({ shockLightTriggers: [{ type: 'SmartLight' }] }).light, true);
  assert.equal(rules({ ...preset, enabled: false }).battery, false);
});

const names = [
  'Alerta Luz y Batería',
  'NOTIFICACIONES OMNI',
  'Patio Blvd Universidad',
  'Patio Carr. Colombia',
  'Patio Lib. Noreste',
  'Patio Olympic',
  'Patio Piedras Negras',
  'Puerto LZC',
  'Resguardo Kansas (Tren)',
  'Salidas y Llegadas',
];
const complete = {
  complete: true,
  presets: names.map((name, id) => ({
    id,
    name,
    percentTriggers: [battery],
    shockLightTriggers: [light],
    assignees: Array(5).fill('privado'),
  })),
  details: new Map([['0', { assignees: Array(6).fill('privado') }]]),
};
const partial = { ...complete, presets: complete.presets.slice(0, 3) };
test('R6: infiere una referencia única y contrasta los valores de plataforma sin inferir lux', () => {
  const [other, found] = compare([partial, complete]);
  assert.equal(other?.comparison, null);
  assert.equal(found?.reference, 'inferred');
  assert.equal(found?.matchedNames, 10);
  assert.deepEqual(found?.comparison?.baseline, [
    { preset: 'P1', battery40Percent: true, light2Lux: null, listAssignees5: true, detailAssignees6: true },
  ]);
  assert.doesNotMatch(JSON.stringify(found), /privado|Alerta Luz/);
});
test('R6: resuelve duplicados, diferencias y extras únicamente en la referencia confirmada', () => {
  const extra = { id: 987, name: 'privado' };
  const changed = {
    ...partial,
    presets: [extra, ...partial.presets, { ...partial.presets[1], id: 12 }],
    details: new Map([
      [
        '0',
        {
          percentTriggers: [{ ...battery, triggerValue: 30 }],
          shockLightTriggers: [{ ...light, triggerUnit: 'LUX', triggerValue: '2' }],
          assignees: [],
        },
      ],
    ]),
  };
  const result = compare([changed, complete], 0)[0];
  assert.equal(result?.reference, 'explicit');
  assert.equal(result?.matchedNames, 3);
  assert.deepEqual(result?.comparison?.duplicates, ['P02']);
  assert.deepEqual(result?.comparison?.additional, ['P1']);
  assert.equal(result?.comparison?.missing.length, 7);
  assert.deepEqual(result?.comparison?.baseline, [
    { preset: 'P2', battery40Percent: false, light2Lux: true, listAssignees5: true, detailAssignees6: false },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /privado|987/);
});
test('R6: empates, coincidencias parciales y páginas incompletas dejan faltantes sin determinar', () => {
  for (const accounts of [[complete, complete], [partial], [complete, { ...partial, complete: false }]]) {
    for (const result of compare(accounts)) {
      assert.equal(result.reference, 'unresolved');
      assert.equal(result.comparison, null);
    }
  }
  assert.equal(compare([partial])[0]?.candidate, true);
  assert.equal(compare([{ ...partial, complete: false }], 0)[0]?.comparison, null);
});
