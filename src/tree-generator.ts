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

interface ServiceDef {
  key: string;
  description: string;
}

interface LayerDef {
  category: string;
  services: ServiceDef[];
}

const LAYER_DEFS: LayerDef[] = [
  {
    category: 'data',
    services: [
      { key: 'user-db', description: 'Stores user accounts and profile data' },
      { key: 'product-db', description: 'Stores product catalog and metadata' },
      { key: 'session-cache', description: 'Caches active user sessions and auth tokens' },
      { key: 'event-store', description: 'Persists domain events for event sourcing' },
      { key: 'config-store', description: 'Stores service configuration and feature flags' },
      { key: 'order-db', description: 'Stores order history and transaction records' },
      { key: 'analytics-db', description: 'Stores analytics events and aggregated metrics' },
      { key: 'media-store', description: 'Stores uploaded files and media asset references' },
      { key: 'search-index', description: 'Full-text search index for catalog and content' },
      { key: 'message-queue', description: 'Async message broker for inter-service communication' },
      { key: 'audit-log-db', description: 'Stores audit trail entries for compliance' },
      { key: 'geo-db', description: 'Stores geolocation and regional mapping data' },
      { key: 'recommendation-db', description: 'Stores recommendation models and user affinities' },
      { key: 'rate-limit-cache', description: 'Tracks request rates for throttling enforcement' },
      { key: 'tenant-db', description: 'Stores multi-tenant configuration and isolation rules' },
      { key: 'notification-db', description: 'Stores notification preferences and delivery history' },
      { key: 'permission-db', description: 'Stores roles, permissions, and access control policies' },
      { key: 'inventory-db', description: 'Stores warehouse stock levels and bin locations' },
    ],
  },
  {
    category: 'domain',
    services: [
      { key: 'auth-svc', description: 'Handles authentication and token lifecycle management' },
      { key: 'inventory-svc', description: 'Manages product inventory and stock reservations' },
      { key: 'pricing-svc', description: 'Calculates pricing, discounts, and promotions' },
      { key: 'notification-svc', description: 'Dispatches notifications across email, SMS, and push' },
      { key: 'payment-svc', description: 'Processes payments and manages billing cycles' },
      { key: 'shipping-svc', description: 'Calculates shipping rates and tracks fulfillment' },
      { key: 'email-svc', description: 'Renders and delivers transactional email templates' },
      { key: 'recommendation-svc', description: 'Generates personalized product recommendations' },
      { key: 'fraud-detection-svc', description: 'Scores transactions for fraud risk in real-time' },
      { key: 'tax-svc', description: 'Calculates tax obligations per jurisdiction' },
      { key: 'loyalty-svc', description: 'Manages loyalty points and reward tier programs' },
      { key: 'review-svc', description: 'Handles product reviews, ratings, and moderation' },
      { key: 'subscription-svc', description: 'Manages recurring subscriptions and renewal cycles' },
      { key: 'identity-svc', description: 'Verifies user identity and handles KYC workflows' },
      { key: 'workflow-svc', description: 'Orchestrates multi-step business process workflows' },
      { key: 'discount-svc', description: 'Evaluates and applies coupon and promotional rules' },
      { key: 'scheduling-svc', description: 'Manages appointment booking and time-slot reservations' },
      { key: 'content-svc', description: 'Manages CMS content and editorial publishing workflows' },
    ],
  },
  {
    category: 'api',
    services: [
      { key: 'user-api', description: 'User account management and profile endpoints' },
      { key: 'catalog-api', description: 'Product catalog browsing and filtering endpoints' },
      { key: 'order-api', description: 'Order placement and lifecycle management endpoints' },
      { key: 'search-api', description: 'Full-text search and faceted discovery endpoints' },
      { key: 'admin-api', description: 'Internal administration and operations endpoints' },
      { key: 'checkout-api', description: 'Shopping cart and checkout flow endpoints' },
      { key: 'analytics-api', description: 'Analytics dashboards and reporting endpoints' },
      { key: 'media-api', description: 'Media upload and asset management endpoints' },
      { key: 'review-api', description: 'Product reviews and ratings submission endpoints' },
      { key: 'subscription-api', description: 'Subscription management and plan billing endpoints' },
      { key: 'shipping-api', description: 'Shipping estimates and package tracking endpoints' },
      { key: 'billing-api', description: 'Invoice generation and payment history endpoints' },
      { key: 'webhook-api', description: 'Webhook registration and delivery management endpoints' },
      { key: 'content-api', description: 'CMS content delivery and authoring endpoints' },
      { key: 'loyalty-api', description: 'Loyalty program and rewards redemption endpoints' },
      { key: 'reporting-api', description: 'Business intelligence and data export endpoints' },
      { key: 'marketplace-api', description: 'Third-party seller and listing management endpoints' },
      { key: 'support-api', description: 'Customer support ticket and live chat endpoints' },
    ],
  },
  {
    category: 'gateway',
    services: [
      { key: 'public-gateway', description: 'Public-facing API gateway for web clients' },
      { key: 'admin-gateway', description: 'Internal admin and back-office gateway' },
      { key: 'partner-gateway', description: 'Third-party partner integration gateway' },
      { key: 'mobile-gateway', description: 'Mobile app optimized BFF gateway' },
      { key: 'webhook-gateway', description: 'Inbound webhook receiver and event dispatcher' },
      { key: 'graphql-gateway', description: 'Unified GraphQL federation gateway' },
      { key: 'streaming-gateway', description: 'Real-time event streaming and SSE gateway' },
      { key: 'internal-gateway', description: 'Service-to-service internal routing gateway' },
      { key: 'iot-gateway', description: 'IoT device communication and telemetry gateway' },
      { key: 'batch-gateway', description: 'Batch processing and bulk operation gateway' },
      { key: 'edge-gateway', description: 'CDN edge compute and request routing gateway' },
      { key: 'sdk-gateway', description: 'Developer SDK and platform API gateway' },
    ],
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
    if (i < layerDef.services.length) {
      result.push(layerDef.services[i].key);
    } else {
      const baseIdx = i % layerDef.services.length;
      const suffix = Math.floor(i / layerDef.services.length) + 1;
      result.push(`${layerDef.services[baseIdx].key}-${suffix}`);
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
    iot: 'IoT',
    graphql: 'GraphQL',
    sdk: 'SDK',
    sse: 'SSE',
    cdn: 'CDN',
    bff: 'BFF',
    cms: 'CMS',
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
  const serviceDef = layerDef.services.find(s => s.key === baseKey);
  return serviceDef?.description || `${keyToDisplayName(key)} service`;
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
