import { Router } from 'express';
import { ManifestState } from './manifest-state';
import { ManifestService, ManifestAssociation } from './manifest';

/** Fields on ManifestService that can be overridden (everything except key). */
const OVERRIDABLE_FIELDS = new Set<string>([
  'name',
  'health_endpoint',
  'description',
  'metrics_endpoint',
  'poll_interval_ms',
]);

const VALID_ASSOCIATION_TYPES = new Set([
  'api_call',
  'database',
  'message_queue',
  'cache',
  'other',
]);

export interface ManifestRouterContext {
  team: string;
  baseUrl: string;
  pollIntervalMs: number;
}

export function createManifestRouter(state: ManifestState, ctx?: ManifestRouterContext): Router {
  const router = Router();

  // GET / — current (possibly mutated) manifest
  router.get('/', (_req, res) => {
    res.json(state.getManifest());
  });

  // GET /baseline — original manifest
  router.get('/baseline', (_req, res) => {
    res.json(state.getBaseline());
  });

  // GET /overlay — debug: current overlay state
  router.get('/overlay', (_req, res) => {
    const overlay = state.getOverlay();
    res.json({
      removedServices: [...overlay.removedServices],
      addedServices: overlay.addedServices,
      fieldOverrides: Object.fromEntries(overlay.fieldOverrides),
      removedAssociations: [...overlay.removedAssociations],
      addedAssociations: overlay.addedAssociations,
      removedAliases: [...overlay.removedAliases],
      addedAliases: overlay.addedAliases,
      removedCanonicalOverrides: [...overlay.removedCanonicalOverrides],
      addedCanonicalOverrides: overlay.addedCanonicalOverrides,
    });
  });

  // POST /reset — reset to baseline
  router.post('/reset', (_req, res) => {
    state.reset();
    res.json({ ok: true });
  });

  // --- Services ---

  // POST /services/:key/override — field drift
  router.post('/services/:key/override', (req, res) => {
    const { key } = req.params;
    const { field, value } = req.body || {};

    if (!field || value === undefined) {
      return res.status(400).json({ error: 'body must include "field" and "value"' });
    }
    if (!OVERRIDABLE_FIELDS.has(field)) {
      return res.status(400).json({
        error: `"${field}" is not an overridable field. Allowed: ${[...OVERRIDABLE_FIELDS].join(', ')}`,
      });
    }

    const found = state.overrideField(key, field, value);
    if (!found) {
      return res.status(404).json({ error: `service "${key}" not found` });
    }
    res.json({ ok: true, key, field, value });
  });

  // DELETE /services/:key — service removal
  router.delete('/services/:key', (req, res) => {
    const { key } = req.params;
    const found = state.removeService(key);
    if (!found) {
      return res.status(404).json({ error: `service "${key}" not found in baseline` });
    }
    res.json({ ok: true, removed: key });
  });

  // POST /services — service addition
  router.post('/services', (req, res) => {
    const body = req.body;
    if (!body || !body.key || !body.name) {
      return res.status(400).json({ error: 'body must include at least "key" and "name"' });
    }

    // Auto-generate endpoints from context when not provided
    const svc: ManifestService = {
      key: body.key,
      name: body.name,
      description: body.description || `${body.name} service`,
      health_endpoint: body.health_endpoint || (ctx ? `${ctx.baseUrl}/${ctx.team}/${body.key}/health` : ''),
      metrics_endpoint: body.metrics_endpoint || (ctx ? `${ctx.baseUrl}/${ctx.team}/${body.key}/metrics` : ''),
      poll_interval_ms: body.poll_interval_ms ?? (ctx ? ctx.pollIntervalMs : 15000),
    };

    if (!svc.health_endpoint || !svc.metrics_endpoint) {
      return res.status(400).json({
        error: 'health_endpoint and metrics_endpoint must be non-empty strings',
      });
    }

    state.addService(svc);
    res.status(201).json({ ok: true, added: svc.key });
  });

  // --- Associations ---

  // DELETE /associations/:serviceKey/:linkedTeam/:linkedKey
  router.delete('/associations/:serviceKey/:linkedTeam/:linkedKey', (req, res) => {
    const { serviceKey, linkedTeam, linkedKey } = req.params;
    const found = state.removeAssociation(serviceKey, linkedTeam, linkedKey);
    if (!found) {
      return res.status(404).json({
        error: `association ${serviceKey} -> ${linkedTeam}/${linkedKey} not found in baseline`,
      });
    }
    res.json({ ok: true, removed: { serviceKey, linkedTeam, linkedKey } });
  });

  // POST /associations — association addition
  router.post('/associations', (req, res) => {
    const assoc: ManifestAssociation = req.body;
    if (!assoc || !assoc.service_key || !assoc.linked_service_key || !assoc.association_type) {
      return res.status(400).json({
        error: 'body must include "service_key", "linked_service_key", and "association_type"',
      });
    }
    if (!VALID_ASSOCIATION_TYPES.has(assoc.association_type)) {
      return res.status(400).json({
        error: `invalid association_type "${assoc.association_type}". Valid: ${[...VALID_ASSOCIATION_TYPES].join(', ')}`,
      });
    }
    state.addAssociation(assoc);
    res.status(201).json({ ok: true, added: assoc });
  });

  // --- Aliases ---

  // DELETE /aliases/:alias
  router.delete('/aliases/:alias', (req, res) => {
    const { alias } = req.params;
    const found = state.removeAlias(alias);
    if (!found) {
      return res.status(404).json({ error: `alias "${alias}" not found in baseline` });
    }
    res.json({ ok: true, removed: alias });
  });

  // POST /aliases — alias addition
  router.post('/aliases', (req, res) => {
    const body = req.body;
    if (!body || !body.alias || !body.canonical_name) {
      return res.status(400).json({ error: 'body must include "alias" and "canonical_name"' });
    }
    const added = state.addAlias({ alias: body.alias, canonical_name: body.canonical_name });
    if (!added) {
      return res.status(409).json({ error: `alias "${body.alias}" already exists in this manifest` });
    }
    res.status(201).json({ ok: true, added: body.alias });
  });

  // --- Canonical Overrides ---

  // DELETE /canonical-overrides/:canonicalName
  router.delete('/canonical-overrides/:canonicalName', (req, res) => {
    const { canonicalName } = req.params;
    const found = state.removeCanonicalOverride(canonicalName);
    if (!found) {
      return res.status(404).json({
        error: `canonical override "${canonicalName}" not found in baseline`,
      });
    }
    res.json({ ok: true, removed: canonicalName });
  });

  // POST /canonical-overrides — override addition
  router.post('/canonical-overrides', (req, res) => {
    const body = req.body;
    if (!body || !body.canonical_name || !body.contact || !body.impact) {
      return res.status(400).json({
        error: 'body must include "canonical_name", "contact", and "impact"',
      });
    }
    state.addCanonicalOverride({
      canonical_name: body.canonical_name,
      contact: body.contact,
      impact: body.impact,
    });
    res.status(201).json({ ok: true, added: body.canonical_name });
  });

  return router;
}
