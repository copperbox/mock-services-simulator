import express from 'express';
import request from 'supertest';
import { createManifestRouter } from '../src/manifest-router';
import { ManifestState } from '../src/manifest-state';
import { Manifest } from '../src/manifest';

function makeBaseline(): Manifest {
  return {
    version: 1,
    services: [
      {
        key: 'auth-svc',
        name: 'Auth Service',
        health_endpoint: 'http://localhost:5000/platform/auth-svc/health',
        description: 'Handles authentication',
        metrics_endpoint: 'http://localhost:5000/platform/auth-svc/metrics',
        poll_interval_ms: 15000,
      },
      {
        key: 'user-db',
        name: 'User Database',
        health_endpoint: 'http://localhost:5000/platform/user-db/health',
        description: 'Stores users',
        metrics_endpoint: 'http://localhost:5000/platform/user-db/metrics',
        poll_interval_ms: 15000,
      },
    ],
    associations: [
      {
        service_key: 'auth-svc',
        dependency_name: 'user-db',
        linked_service_key: 'platform/user-db',
        association_type: 'database',
      },
    ],
    aliases: [
      { alias: 'auth', canonical_name: 'auth-svc' },
    ],
    canonical_overrides: [
      {
        canonical_name: 'auth-svc',
        contact: { team: 'platform', email: 'platform@example.com' },
        impact: 'Auth Service is critical',
      },
    ],
  };
}

function createApp() {
  const state = new ManifestState(makeBaseline());
  const app = express();
  app.use(express.json());
  app.use('/manifest', createManifestRouter(state, {
    team: 'platform',
    baseUrl: 'http://localhost:5000',
    pollIntervalMs: 15000,
  }));
  return { app, state };
}

describe('manifest-router', () => {
  describe('GET /manifest', () => {
    it('returns the current manifest', async () => {
      const { app } = createApp();
      const res = await request(app).get('/manifest');
      expect(res.status).toBe(200);
      expect(res.body.version).toBe(1);
      expect(res.body.services).toHaveLength(2);
    });
  });

  describe('GET /manifest/baseline', () => {
    it('returns the original manifest even after mutations', async () => {
      const { app } = createApp();
      await request(app).delete('/manifest/services/auth-svc');
      const res = await request(app).get('/manifest/baseline');
      expect(res.status).toBe(200);
      expect(res.body.services).toHaveLength(2);
    });
  });

  describe('GET /manifest/overlay', () => {
    it('returns the current overlay state', async () => {
      const { app } = createApp();
      const res = await request(app).get('/manifest/overlay');
      expect(res.status).toBe(200);
      expect(res.body.removedServices).toEqual([]);
    });
  });

  describe('POST /manifest/reset', () => {
    it('clears all mutations', async () => {
      const { app } = createApp();
      await request(app).delete('/manifest/services/auth-svc');

      // Verify removal
      let res = await request(app).get('/manifest');
      expect(res.body.services).toHaveLength(1);

      // Reset
      res = await request(app).post('/manifest/reset');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);

      // Verify reset
      res = await request(app).get('/manifest');
      expect(res.body.services).toHaveLength(2);
    });
  });

  describe('POST /manifest/services/:key/override', () => {
    it('overrides a field on an existing service', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services/auth-svc/override')
        .send({ field: 'name', value: 'Renamed Auth' });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);

      const manifest = await request(app).get('/manifest');
      const svc = manifest.body.services.find((s: any) => s.key === 'auth-svc');
      expect(svc.name).toBe('Renamed Auth');
    });

    it('returns 400 for missing field', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services/auth-svc/override')
        .send({ value: 'x' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for non-overridable field', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services/auth-svc/override')
        .send({ field: 'key', value: 'hacked' });
      expect(res.status).toBe(400);
    });

    it('returns 404 for unknown service', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services/nope/override')
        .send({ field: 'name', value: 'x' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /manifest/services/:key', () => {
    it('removes a service', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/services/auth-svc');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.services.map((s: any) => s.key)).toEqual(['user-db']);
    });

    it('returns 404 for unknown service', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/services/nope');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /manifest/services', () => {
    it('adds a new service with explicit endpoints', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services')
        .send({
          key: 'new-svc',
          name: 'New Service',
          health_endpoint: 'http://localhost:5000/platform/new-svc/health',
          description: 'A new service',
          metrics_endpoint: 'http://localhost:5000/platform/new-svc/metrics',
          poll_interval_ms: 15000,
        });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.services).toHaveLength(3);
    });

    it('auto-generates endpoints from context when not provided', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services')
        .send({ key: 'auto-svc', name: 'Auto Service' });
      expect(res.status).toBe(201);

      const manifest = await request(app).get('/manifest');
      const svc = manifest.body.services.find((s: any) => s.key === 'auto-svc');
      expect(svc.health_endpoint).toBe('http://localhost:5000/platform/auto-svc/health');
      expect(svc.metrics_endpoint).toBe('http://localhost:5000/platform/auto-svc/metrics');
      expect(svc.poll_interval_ms).toBe(15000);
      expect(svc.description).toBe('Auto Service service');
    });

    it('returns 400 for missing key', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/services')
        .send({ name: 'No Key' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for empty endpoints without context', async () => {
      const state = new ManifestState(makeBaseline());
      const app = express();
      app.use(express.json());
      app.use('/manifest', createManifestRouter(state));

      const res = await request(app)
        .post('/manifest/services')
        .send({ key: 'no-ctx', name: 'No Context' });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('non-empty');
    });
  });

  describe('DELETE /manifest/associations/:serviceKey/:linkedTeam/:linkedKey', () => {
    it('removes an association', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/associations/auth-svc/platform/user-db');
      expect(res.status).toBe(200);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.associations).toHaveLength(0);
    });

    it('returns 404 for non-existent association', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/associations/auth-svc/nope/nope');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /manifest/associations', () => {
    it('adds a new association', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/associations')
        .send({
          service_key: 'user-db',
          dependency_name: 'config-store',
          linked_service_key: 'infra/config-store',
          association_type: 'database',
        });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);
    });

    it('returns 400 for missing fields', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/associations')
        .send({ service_key: 'user-db' });
      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid association_type', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/associations')
        .send({
          service_key: 'user-db',
          dependency_name: 'x',
          linked_service_key: 'a/b',
          association_type: 'invalid',
        });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /manifest/aliases/:alias', () => {
    it('removes an alias', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/aliases/auth');
      expect(res.status).toBe(200);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.aliases).toHaveLength(0);
    });

    it('returns 404 for unknown alias', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/aliases/nope');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /manifest/aliases', () => {
    it('adds a new alias', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/aliases')
        .send({ alias: 'users', canonical_name: 'user-db' });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.aliases).toHaveLength(2);
    });

    it('returns 400 for missing fields', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/aliases')
        .send({ alias: 'x' });
      expect(res.status).toBe(400);
    });

    it('returns 409 for duplicate alias', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/aliases')
        .send({ alias: 'auth', canonical_name: 'something-else' });
      expect(res.status).toBe(409);
      expect(res.body.error).toContain('already exists');
    });
  });

  describe('DELETE /manifest/canonical-overrides/:canonicalName', () => {
    it('removes a canonical override', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/canonical-overrides/auth-svc');
      expect(res.status).toBe(200);

      const manifest = await request(app).get('/manifest');
      expect(manifest.body.canonical_overrides).toHaveLength(0);
    });

    it('returns 404 for unknown override', async () => {
      const { app } = createApp();
      const res = await request(app).delete('/manifest/canonical-overrides/nope');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /manifest/canonical-overrides', () => {
    it('adds a new canonical override', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/canonical-overrides')
        .send({
          canonical_name: 'user-db',
          contact: { team: 'platform' },
          impact: 'Critical data store',
        });
      expect(res.status).toBe(201);
      expect(res.body.ok).toBe(true);
    });

    it('returns 400 for missing fields', async () => {
      const { app } = createApp();
      const res = await request(app)
        .post('/manifest/canonical-overrides')
        .send({ canonical_name: 'x' });
      expect(res.status).toBe(400);
    });
  });

  describe('roundtrip: mutate → verify → reset → verify', () => {
    it('full drift cycle works end-to-end', async () => {
      const { app } = createApp();
      const baseline = makeBaseline();

      // 1. Override a field
      await request(app)
        .post('/manifest/services/auth-svc/override')
        .send({ field: 'name', value: 'Drifted' });

      // 2. Remove a service
      await request(app).delete('/manifest/services/user-db');

      // 3. Remove an alias
      await request(app).delete('/manifest/aliases/auth');

      // 4. Verify mutations
      let res = await request(app).get('/manifest');
      expect(res.body.services).toHaveLength(1);
      expect(res.body.services[0].name).toBe('Drifted');
      expect(res.body.aliases).toHaveLength(0);

      // 5. Baseline unchanged
      res = await request(app).get('/manifest/baseline');
      expect(res.body).toEqual(baseline);

      // 6. Reset
      await request(app).post('/manifest/reset');

      // 7. Verify back to baseline
      res = await request(app).get('/manifest');
      expect(res.body).toEqual(baseline);
    });
  });
});
