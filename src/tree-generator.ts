export interface ServiceNode {
  key: string;
  name: string;
  layer: number;
  category: string;
  description: string;
  dependencies: string[];
}

export interface ServiceTree {
  services: ServiceNode[];
  layers: number;
}

interface LayerDef {
  category: string;
  names: string[];
  descriptions: Map<string, string>;
}

const LAYER_DEFS: LayerDef[] = [
  {
    category: 'data',
    names: ['user-db', 'product-db', 'session-cache', 'event-store', 'config-store'],
    descriptions: new Map([
      ['user-db', 'Stores user account data'],
      ['product-db', 'Stores product catalog data'],
      ['session-cache', 'Caches active user sessions'],
      ['event-store', 'Persists domain events'],
      ['config-store', 'Stores service configuration'],
    ]),
  },
  {
    category: 'domain',
    names: ['auth-svc', 'inventory-svc', 'pricing-svc', 'notification-svc', 'payment-svc'],
    descriptions: new Map([
      ['auth-svc', 'Handles authentication and authorization'],
      ['inventory-svc', 'Manages product inventory levels'],
      ['pricing-svc', 'Calculates product pricing'],
      ['notification-svc', 'Sends user notifications'],
      ['payment-svc', 'Processes payment transactions'],
    ]),
  },
  {
    category: 'api',
    names: ['user-api', 'catalog-api', 'order-api', 'search-api', 'admin-api'],
    descriptions: new Map([
      ['user-api', 'User management API'],
      ['catalog-api', 'Product catalog API'],
      ['order-api', 'Order processing API'],
      ['search-api', 'Search and discovery API'],
      ['admin-api', 'Administration API'],
    ]),
  },
  {
    category: 'gateway',
    names: ['public-gateway', 'admin-gateway', 'partner-gateway', 'mobile-gateway'],
    descriptions: new Map([
      ['public-gateway', 'Public-facing API gateway'],
      ['admin-gateway', 'Internal admin gateway'],
      ['partner-gateway', 'Third-party partner gateway'],
      ['mobile-gateway', 'Mobile client gateway'],
    ]),
  },
];

/**
 * Simple deterministic hash for seeded random number generation.
 * Produces consistent results for the same seed.
 */
function seededRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

/**
 * Compute number of active layers based on service count.
 */
export function computeLayerCount(serviceCount: number): number {
  return Math.min(serviceCount, Math.min(4, Math.max(2, Math.ceil(serviceCount / 2))));
}

/**
 * Distribute services across layers with weighted allocation.
 * Weights: ~25% / 30% / 25% / 20% for layers 0-3.
 */
function distributeAcrossLayers(serviceCount: number, layerCount: number): number[] {
  const weights = [0.25, 0.30, 0.25, 0.20].slice(0, layerCount);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const normalized = weights.map(w => w / totalWeight);

  const counts: number[] = normalized.map(w => Math.max(1, Math.floor(w * serviceCount)));

  // Distribute remainder
  let assigned = counts.reduce((a, b) => a + b, 0);
  let idx = 0;
  while (assigned < serviceCount) {
    counts[idx % layerCount]++;
    assigned++;
    idx++;
  }
  // Trim excess (if rounding gave too many)
  while (assigned > serviceCount) {
    for (let i = layerCount - 1; i >= 0 && assigned > serviceCount; i--) {
      if (counts[i] > 1) {
        counts[i]--;
        assigned--;
      }
    }
  }

  return counts;
}

/**
 * Pick names for a layer, appending numeric suffixes when the pool is exhausted.
 */
function pickNames(layerDef: LayerDef, count: number): string[] {
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i < layerDef.names.length) {
      result.push(layerDef.names[i]);
    } else {
      const baseIdx = i % layerDef.names.length;
      const suffix = Math.floor(i / layerDef.names.length) + 1;
      result.push(`${layerDef.names[baseIdx]}-${suffix}`);
    }
  }
  return result;
}

/**
 * Convert a key like "user-db" to a display name like "User Database".
 */
function keyToDisplayName(key: string): string {
  const abbreviations: Record<string, string> = {
    db: 'Database',
    svc: 'Service',
    api: 'API',
  };
  return key
    .split('-')
    .map((part, i, parts) => {
      // If last part is a number suffix, keep as-is
      if (/^\d+$/.test(part)) return part;
      const abbr = abbreviations[part];
      if (abbr) return abbr;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

/**
 * Get description for a service key, falling back to a generated one.
 */
function getDescription(key: string, layerDef: LayerDef): string {
  // Strip numeric suffix for lookup
  const baseKey = key.replace(/-\d+$/, '');
  return layerDef.descriptions.get(baseKey) || `${keyToDisplayName(key)} service`;
}

/**
 * Generate a deterministic service dependency tree.
 *
 * Same serviceCount always produces the same tree.
 */
export function generateServiceTree(serviceCount: number): ServiceTree {
  if (serviceCount < 1) {
    throw new Error('SERVICE_COUNT must be at least 1');
  }

  const layerCount = computeLayerCount(serviceCount);
  const distribution = distributeAcrossLayers(serviceCount, layerCount);
  const rng = seededRng(serviceCount * 7919); // Prime-based seed for good distribution

  // Build service nodes per layer
  const layerServices: ServiceNode[][] = [];
  const allPriorKeys: string[] = [];

  for (let layer = 0; layer < layerCount; layer++) {
    const layerDef = LAYER_DEFS[layer];
    const names = pickNames(layerDef, distribution[layer]);
    const nodes: ServiceNode[] = [];

    for (const key of names) {
      const deps: string[] = [];

      if (layer > 0) {
        // Guarantee at least one dep from layer N-1
        const prevLayer = layerServices[layer - 1];
        const guaranteedIdx = Math.floor(rng() * prevLayer.length);
        deps.push(prevLayer[guaranteedIdx].key);

        // Possibly add 1-2 more deps from any prior layer
        const maxExtra = Math.min(2, allPriorKeys.length - 1);
        const extraCount = Math.floor(rng() * (maxExtra + 1));
        for (let e = 0; e < extraCount; e++) {
          const candidateIdx = Math.floor(rng() * allPriorKeys.length);
          const candidate = allPriorKeys[candidateIdx];
          if (candidate !== key && !deps.includes(candidate)) {
            deps.push(candidate);
          }
        }
      }

      nodes.push({
        key,
        name: keyToDisplayName(key),
        layer,
        category: layerDef.category,
        description: getDescription(key, layerDef),
        dependencies: deps,
      });
    }

    layerServices.push(nodes);
    for (const n of nodes) {
      allPriorKeys.push(n.key);
    }
  }

  // Coverage pass: ensure every non-top-layer service is depended on by
  // at least one service from a higher layer. For any uncovered service,
  // pick a deterministic service from the next layer up and add the dep.
  for (let layer = 0; layer < layerCount - 1; layer++) {
    const coveredKeys = new Set<string>();
    for (let upper = layer + 1; upper < layerCount; upper++) {
      for (const node of layerServices[upper]) {
        for (const dep of node.dependencies) {
          const depLayer = layerServices[layer].findIndex(n => n.key === dep);
          if (depLayer !== -1) coveredKeys.add(dep);
        }
      }
    }

    for (const node of layerServices[layer]) {
      if (coveredKeys.has(node.key)) continue;
      // Pick a service from layer+1 to adopt this dependency
      const nextLayer = layerServices[layer + 1];
      const adoptIdx = Math.floor(rng() * nextLayer.length);
      const adopter = nextLayer[adoptIdx];
      if (!adopter.dependencies.includes(node.key)) {
        adopter.dependencies.push(node.key);
      }
    }
  }

  return {
    services: layerServices.flat(),
    layers: layerCount,
  };
}
