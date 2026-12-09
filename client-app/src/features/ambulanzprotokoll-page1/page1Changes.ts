import type { Page1State, PendingPage1Field } from './page1State';

// Arrays represent one field; omitted object properties are never sent as defaults.
export function flattenFields(value: unknown, prefix = ''): Record<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.assign({}, ...Object.entries(value).map(([key, child]) => flattenFields(child, prefix ? `${prefix}.${key}` : key)));
  }
  return { [prefix]: value };
}

function setPath(target: Record<string, unknown>, path: string, value: unknown) {
  const segments = path.split('.');
  let current = target;
  for (const segment of segments.slice(0, -1)) {
    current[segment] ??= {};
    current = current[segment] as Record<string, unknown>;
  }
  current[segments.at(-1)!] = value;
}

export function patchFields(state: Page1State, fields: Record<string, PendingPage1Field>): Page1State {
  const next = structuredClone(state);
  for (const [path, entry] of Object.entries(fields)) setPath(next as unknown as Record<string, unknown>, path, entry.value);
  return next;
}

export function pendingPayload(fields: Record<string, PendingPage1Field>, finalizeAt: string | null, versions: Record<string, string>) {
  const formState: Record<string, unknown> = {};
  const baseFieldVersions: Record<string, string> = finalizeAt ? { ...versions } : {};
  for (const [path, entry] of Object.entries(fields)) {
    if (entry.baseVersion === undefined) throw new Error('Unbekannter Bearbeitungsstand');
    setPath(formState, path, entry.value);
    baseFieldVersions[`form.${path}`] = entry.baseVersion;
  }
  return { formState, baseFieldVersions, status: finalizeAt ? 'finalized' as const : 'draft' as const };
}
