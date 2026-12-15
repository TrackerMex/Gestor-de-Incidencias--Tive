/** Los filtros aplicados identifican la cola. La sección pertenece a la ruta y el cursor a la página. */
const filters = ['status', 'view', 'alertType', 'severity', 'deviceId', 'shipmentId', 'q', 'fromDay', 'toDay'];

export function normalizeQueueSearch(search: string): string {
  const source = new URLSearchParams(search);
  const result = new URLSearchParams();
  for (const key of filters) {
    const value = source.get(key)?.trim();
    if (value && !(key === 'view' && value === 'all')) result.set(key, value);
  }
  return result.toString();
}

export function queuePath(search: string, history: boolean): string {
  const query = normalizeQueueSearch(search);
  return (history ? '/history' : '/') + (query ? '?' + query : '');
}

export function incidentPath(id: string, search: string, history: boolean): string {
  const params = new URLSearchParams(normalizeQueueSearch(search));
  if (history) params.set('section', 'history');
  return '/incidents/' + id + (params.size ? '?' + params : '');
}
