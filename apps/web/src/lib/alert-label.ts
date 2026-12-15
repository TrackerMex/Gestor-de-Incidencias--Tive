// Los identificadores de Tive siguen siendo las claves de filtros, sonidos y API.
const labels = {
  TemperatureMin: 'Temperatura mínima',
  TemperatureMax: 'Temperatura máxima',
  ProbeTemperatureMin: 'Temperatura mínima de la sonda',
  ProbeTemperatureMax: 'Temperatura máxima de la sonda',
  CumulativeTemperatureMin: 'Temperatura mínima acumulada',
  CumulativeTemperatureMax: 'Temperatura máxima acumulada',
  ShipmentArriveDepart: 'Llegada o salida del envío',
  ShipmentETA: 'Hora estimada de llegada del envío',
  ShipmentDepartDelay: 'Retraso en la salida del envío',
  ShipmentStopped: 'Envío detenido',
  Connectivity: 'Conectividad',
  ShipmentInbound: 'Envío entrante',
  ShockEvents: 'Eventos de impacto',
  LightChanges: 'Cambios de luz',
  SmartLight: 'Detección inteligente de luz',
  BatteryPowerMin: 'Nivel mínimo de batería',
  HumidityMin: 'Humedad mínima',
  HumidityMax: 'Humedad máxima',
  LocationPerimeter: 'Perímetro de ubicación',
  PressureMin: 'Presión mínima',
  PressureMax: 'Presión máxima',
  PolygonGeofence: 'Geocerca poligonal',
  RedZoneGeofence: 'Geocerca de zona roja',
  RiskZoneGeofence: 'Geocerca de zona de riesgo',
  RouteGeofence: 'Geocerca de ruta',
  SealTampered: 'Sello manipulado',
  BeaconSeparation: 'Separación de la baliza',
  Tilt: 'Inclinación',
  RouteDeviation: 'Desvío de ruta',
  temperature: 'Temperatura',
  temp: 'Temperatura',
  TEMP_HIGH: 'Temperatura alta',
  TEMP_LOW: 'Temperatura baja',
  light: 'Luz',
  battery: 'Batería',
  geofence: 'Geocerca',
  stop: 'Parada',
  humidity: 'Humedad',
  pressure: 'Presión',
  shock: 'Impacto',
  delay: 'Retraso',
};

export function searchText(value: string): string {
  return value.trim().toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}
const key = (value: string) => searchText(value).replace(/[ _-]/g, '');
const translations = new Map(Object.entries(labels).map(([code, label]) => [key(code), label]));

export function alertLabel(code: string, label?: string | null): string {
  const name = label?.trim() || code;
  if (name.toLowerCase() === 'impacto/shock') return 'Impacto';
  return translations.get(key(name)) ?? name;
}

export function alertCode(input: string, catalog: Record<string, string>, previous?: string | null): string {
  const value = input.trim();
  if (previous && (value === alertLabel(previous) || value === alertLabel(previous, catalog[previous])))
    return previous;
  if (Object.hasOwn(catalog, value)) return value;
  const query = searchText(value);
  const matches = Object.entries(catalog).filter(([code, label]) => searchText(alertLabel(code, label)) === query);
  if (matches.length) return matches.length === 1 ? matches[0]![0] : value;
  return Object.entries(labels).find(([, label]) => searchText(label) === query)?.[0] ?? value;
}

const units = new Map<string, [string, string]>([
  ['minutes', ['minuto', 'minutos']],
  ['hours', ['hora', 'horas']],
  ['days', ['día', 'días']],
  ['weeks', ['semana', 'semanas']],
  ['miles', ['milla', 'millas']],
  ['kilometers', ['km', 'km']],
  ['degrees', ['°', '°']],
  ['percent', ['%', '%']],
  ['percentage', ['%', '%']],
  ['c', ['°C', '°C']],
  ['f', ['°F', '°F']],
]);
export function alertUnit(unit: string | null, value: number | null): string {
  return units.get(unit?.toLowerCase() ?? '')?.[value === 1 ? 0 : 1] ?? unit ?? '';
}
