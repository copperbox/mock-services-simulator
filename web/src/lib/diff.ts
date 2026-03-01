import type { Manifest, ManifestService, ManifestAssociation, ManifestAlias, ManifestCanonicalOverride } from '../types/manifest';

export interface FieldChange {
  field: string;
  baseline: unknown;
  current: unknown;
}

export interface ItemDiff<T> {
  added: T[];
  removed: T[];
  changed: { item: T; changes: FieldChange[] }[];
}

export interface ManifestDiffResult {
  services: ItemDiff<ManifestService>;
  associations: ItemDiff<ManifestAssociation>;
  aliases: ItemDiff<ManifestAlias>;
  canonical_overrides: ItemDiff<ManifestCanonicalOverride>;
  hasDrift: boolean;
}

function diffByKey<T>(
  baseline: T[],
  current: T[],
  keyFn: (item: T) => string,
  comparableFields: (keyof T & string)[],
): ItemDiff<T> {
  const baselineMap = new Map(baseline.map((item) => [keyFn(item), item]));
  const currentMap = new Map(current.map((item) => [keyFn(item), item]));

  const added: T[] = [];
  const removed: T[] = [];
  const changed: { item: T; changes: FieldChange[] }[] = [];

  for (const [key, item] of baselineMap) {
    if (!currentMap.has(key)) {
      removed.push(item);
    }
  }

  for (const [key, item] of currentMap) {
    if (!baselineMap.has(key)) {
      added.push(item);
    } else {
      const baseItem = baselineMap.get(key)!;
      const changes: FieldChange[] = [];
      for (const field of comparableFields) {
        const bVal = JSON.stringify(baseItem[field]);
        const cVal = JSON.stringify(item[field]);
        if (bVal !== cVal) {
          changes.push({ field, baseline: baseItem[field], current: item[field] });
        }
      }
      if (changes.length > 0) {
        changed.push({ item, changes });
      }
    }
  }

  return { added, removed, changed };
}

export function computeManifestDiff(baseline: Manifest, current: Manifest): ManifestDiffResult {
  const services = diffByKey(
    baseline.services,
    current.services,
    (s) => s.key,
    ['name', 'health_endpoint', 'description', 'metrics_endpoint', 'poll_interval_ms'],
  );

  const associations = diffByKey(
    baseline.associations,
    current.associations,
    (a) => `${a.service_key}::${a.linked_service_key}`,
    ['dependency_name', 'association_type'],
  );

  const aliases = diffByKey(
    baseline.aliases,
    current.aliases,
    (a) => a.alias,
    ['canonical_name'],
  );

  const canonical_overrides = diffByKey(
    baseline.canonical_overrides,
    current.canonical_overrides,
    (o) => o.canonical_name,
    ['contact', 'impact'],
  );

  const hasDrift =
    services.added.length > 0 || services.removed.length > 0 || services.changed.length > 0 ||
    associations.added.length > 0 || associations.removed.length > 0 || associations.changed.length > 0 ||
    aliases.added.length > 0 || aliases.removed.length > 0 || aliases.changed.length > 0 ||
    canonical_overrides.added.length > 0 || canonical_overrides.removed.length > 0 || canonical_overrides.changed.length > 0;

  return { services, associations, aliases, canonical_overrides, hasDrift };
}
