export type ModuleCounterMap = Record<string, number> | undefined;

function normalizeCounterKey(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

export function getCounterValue(
  counters: ModuleCounterMap,
  key: string,
  fallback = 0,
  aliases: string[] = [],
): number {
  if (!counters) return fallback;

  const candidates = [key, ...aliases].map(normalizeCounterKey);
  for (const candidate of candidates) {
    const direct = counters[candidate];
    if (typeof direct === 'number' && Number.isFinite(direct)) {
      return direct;
    }
  }

  return fallback;
}

