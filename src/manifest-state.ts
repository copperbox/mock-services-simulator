import {
  Manifest,
  ManifestService,
  ManifestAssociation,
  ManifestAlias,
  ManifestCanonicalOverride,
} from './manifest';

export interface ManifestOverlay {
  removedServices: Set<string>;
  addedServices: ManifestService[];
  fieldOverrides: Map<string, Record<string, unknown>>;
  removedAssociations: Set<string>;
  addedAssociations: ManifestAssociation[];
  removedAliases: Set<string>;
  addedAliases: ManifestAlias[];
  removedCanonicalOverrides: Set<string>;
  addedCanonicalOverrides: ManifestCanonicalOverride[];
}

/** Build a unique key for identifying an association. */
function associationKey(serviceKey: string, linkedTeam: string, linkedKey: string): string {
  return `${serviceKey}::${linkedTeam}/${linkedKey}`;
}

/** Parse a linked_service_key like "platform/user-db" into [team, key]. */
function parseLinkedKey(linked: string): [string, string] {
  const slash = linked.indexOf('/');
  if (slash === -1) return ['', linked];
  return [linked.slice(0, slash), linked.slice(slash + 1)];
}

function emptyOverlay(): ManifestOverlay {
  return {
    removedServices: new Set(),
    addedServices: [],
    fieldOverrides: new Map(),
    removedAssociations: new Set(),
    addedAssociations: [],
    removedAliases: new Set(),
    addedAliases: [],
    removedCanonicalOverrides: new Set(),
    addedCanonicalOverrides: [],
  };
}

export class ManifestState {
  private readonly baseline: Manifest;
  private overlay: ManifestOverlay;

  constructor(baseline: Manifest) {
    // Deep clone so the baseline is immutable
    this.baseline = JSON.parse(JSON.stringify(baseline));
    this.overlay = emptyOverlay();
  }

  /** Return the original unmodified manifest. */
  getBaseline(): Manifest {
    return JSON.parse(JSON.stringify(this.baseline));
  }

  /** Return the current overlay for debugging. */
  getOverlay(): ManifestOverlay {
    return this.overlay;
  }

  /** Clear all mutations, returning to baseline. */
  reset(): void {
    this.overlay = emptyOverlay();
  }

  /** Apply the overlay to the baseline and return the effective manifest. */
  getManifest(): Manifest {
    const { overlay } = this;

    // Services: remove, then add, then apply field overrides
    let services = this.baseline.services.filter(
      s => !overlay.removedServices.has(s.key),
    );
    services = services.concat(overlay.addedServices);
    services = services.map(s => {
      const overrides = overlay.fieldOverrides.get(s.key);
      if (!overrides) return { ...s };
      return { ...s, ...overrides };
    });

    // Associations: remove, then add
    const associations = this.baseline.associations
      .filter(a => {
        const [team, key] = parseLinkedKey(a.linked_service_key);
        return !overlay.removedAssociations.has(associationKey(a.service_key, team, key));
      })
      .concat(overlay.addedAssociations);

    // Aliases: remove, then add
    const aliases = this.baseline.aliases
      .filter(a => !overlay.removedAliases.has(a.alias))
      .concat(overlay.addedAliases);

    // Canonical overrides: remove, then add
    const canonical_overrides = this.baseline.canonical_overrides
      .filter(o => !overlay.removedCanonicalOverrides.has(o.canonical_name))
      .concat(overlay.addedCanonicalOverrides);

    return {
      version: this.baseline.version,
      services,
      associations,
      aliases,
      canonical_overrides,
    };
  }

  // --- Mutation methods ---

  removeService(key: string): boolean {
    const exists = this.baseline.services.some(s => s.key === key);
    if (!exists) return false;
    this.overlay.removedServices.add(key);
    return true;
  }

  addService(service: ManifestService): void {
    this.overlay.addedServices.push(service);
  }

  overrideField(key: string, field: string, value: unknown): boolean {
    // Check service exists in baseline or added services
    const inBaseline = this.baseline.services.some(s => s.key === key);
    const inAdded = this.overlay.addedServices.some(s => s.key === key);
    if (!inBaseline && !inAdded) return false;

    const existing = this.overlay.fieldOverrides.get(key) || {};
    existing[field] = value;
    this.overlay.fieldOverrides.set(key, existing);
    return true;
  }

  removeAssociation(serviceKey: string, linkedTeam: string, linkedKey: string): boolean {
    const key = associationKey(serviceKey, linkedTeam, linkedKey);
    const exists = this.baseline.associations.some(a => {
      const [team, k] = parseLinkedKey(a.linked_service_key);
      return associationKey(a.service_key, team, k) === key;
    });
    if (!exists) return false;
    this.overlay.removedAssociations.add(key);
    return true;
  }

  addAssociation(association: ManifestAssociation): void {
    this.overlay.addedAssociations.push(association);
  }

  removeAlias(alias: string): boolean {
    const exists = this.baseline.aliases.some(a => a.alias === alias);
    if (!exists) return false;
    this.overlay.removedAliases.add(alias);
    return true;
  }

  addAlias(alias: ManifestAlias): boolean {
    // Check for duplicate against effective aliases (baseline minus removed, plus already added)
    const baselineAliases = this.baseline.aliases
      .filter(a => !this.overlay.removedAliases.has(a.alias))
      .map(a => a.alias);
    const addedAliases = this.overlay.addedAliases.map(a => a.alias);
    const allAliases = new Set([...baselineAliases, ...addedAliases]);

    if (allAliases.has(alias.alias)) {
      return false;
    }

    this.overlay.addedAliases.push(alias);
    return true;
  }

  removeCanonicalOverride(canonicalName: string): boolean {
    const exists = this.baseline.canonical_overrides.some(
      o => o.canonical_name === canonicalName,
    );
    if (!exists) return false;
    this.overlay.removedCanonicalOverrides.add(canonicalName);
    return true;
  }

  addCanonicalOverride(override: ManifestCanonicalOverride): void {
    this.overlay.addedCanonicalOverrides.push(override);
  }
}
