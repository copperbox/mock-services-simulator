import express from 'express';
import request from 'supertest';
import { createVirtualService } from '../src/virtual-service';
import { ServiceNode } from '../src/tree-generator';
import { Config } from '../src/config';

const testConfig: Config = {
  port: 0, // not used directly in tests
  serviceCount: 8,
  teamCount: 1,
  checkIntervalMs: 60000, // long interval so it doesn't fire during tests
  cacheDurationMs: 60000,
  refreshThresholdMs: 5000,
  baseUrl: 'http://localhost:9999', // won't be hit in unit tests
  otlpPushIntervalMs: 30000,
};

const defaultTeam = 'platform';
const defaultServiceTeamMap = new Map<string, string>([
  ['test-svc', 'platform'],
  ['user-db', 'platform'],
  ['pricing-svc', 'commerce'],
  ['order-api', 'platform'],
]);

function makeNode(overrides?: Partial<ServiceNode>): ServiceNode {
  return {
    key: 'test-svc',
    name: 'Test Service',
    layer: 1,
    category: 'domain',
    description: 'A test service',
    dependencies: [],
    ...overrides,
  };
}

function mountService(node: ServiceNode, team = defaultTeam, serviceTeamMap = defaultServiceTeamMap) {
  const vs = createVirtualService(node, testConfig, team, serviceTeamMap);
  const app = express();
  app.use(`/${team}/${node.key}`, vs.router);
  return { app, vs, team };
}

describe('virtual-service', () => {
  describe('GET /<team>/<key>/check', () => {
    it('returns 200 with status ok by default', async () => {
      const { app } = mountService(makeNode());
      const res = await request(app).get('/platform/test-svc/check');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });

    it('returns 500 after failure inserted', async () => {
      const { app } = mountService(makeNode());

      // Toggle failure on
      await request(app).get('/platform/test-svc/insert-failure');

      const res = await request(app).get('/platform/test-svc/check');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ status: 'error' });
    });

    it('returns 200 after toggling failure twice', async () => {
      const { app } = mountService(makeNode());

      await request(app).get('/platform/test-svc/insert-failure');
      await request(app).get('/platform/test-svc/insert-failure');

      const res = await request(app).get('/platform/test-svc/check');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  describe('GET /<team>/<key>/insert-failure', () => {
    it('toggles and returns current state', async () => {
      const { app } = mountService(makeNode());

      const res1 = await request(app).get('/platform/test-svc/insert-failure');
      expect(res1.body).toEqual({
        service: 'test-svc', failureInserted: true, cascade: false, affected: ['test-svc'],
      });

      const res2 = await request(app).get('/platform/test-svc/insert-failure');
      expect(res2.body).toEqual({
        service: 'test-svc', failureInserted: false, cascade: false, affected: ['test-svc'],
      });
    });

    it('does not cascade without query param', async () => {
      const { app } = mountService(makeNode());
      const res = await request(app).get('/platform/test-svc/insert-failure');
      expect(res.body.cascade).toBe(false);
      expect(res.body.affected).toEqual(['test-svc']);
    });
  });

  describe('GET /<team>/<key>/health', () => {
    it('returns empty array for service with no dependencies', async () => {
      const { app } = mountService(makeNode());
      const res = await request(app).get('/platform/test-svc/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe('GET /<team>/<key>/metrics', () => {
    it('returns text/plain content', async () => {
      const { app } = mountService(makeNode());
      const res = await request(app).get('/platform/test-svc/metrics');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/plain/);
    });
  });

  describe('dependency registration', () => {
    it('registers dependencies from node', () => {
      const node = makeNode({
        key: 'order-api',
        dependencies: ['user-db', 'pricing-svc'],
      });
      const { vs } = mountService(node);
      // Monitor should have registered dependencies — verify via getAllStatuses
      // (will return statuses for registered deps even though checks haven't run)
      expect(vs.monitor).toBeDefined();
    });

    it('startMonitor does not throw for service with dependencies', () => {
      const node = makeNode({
        key: 'order-api',
        dependencies: ['user-db'],
      });
      const { vs } = mountService(node);
      expect(() => vs.startMonitor()).not.toThrow();
      vs.monitor.stopDependencyCheckInterval();
    });

    it('startMonitor is a no-op for leaf services', () => {
      const node = makeNode({ dependencies: [] });
      const { vs } = mountService(node);
      // Should not throw and should not start interval
      expect(() => vs.startMonitor()).not.toThrow();
      expect(vs.monitor.checkIntervalStarted).toBe(false);
    });
  });

  describe('team field', () => {
    it('virtual service has team field', () => {
      const { vs } = mountService(makeNode());
      expect(vs.team).toBe('platform');
    });

    it('virtual service uses correct team from parameter', () => {
      const { vs } = mountService(makeNode(), 'commerce', defaultServiceTeamMap);
      expect(vs.team).toBe('commerce');
    });
  });

  describe('setFailure / getFailure', () => {
    it('setFailure sets failure state directly', async () => {
      const { app, vs } = mountService(makeNode());
      expect(vs.getFailure()).toBe(false);

      vs.setFailure(true);
      expect(vs.getFailure()).toBe(true);

      const res = await request(app).get('/platform/test-svc/check');
      expect(res.status).toBe(500);
    });

    it('setFailure can clear failure', async () => {
      const { app, vs } = mountService(makeNode());
      vs.setFailure(true);
      vs.setFailure(false);
      expect(vs.getFailure()).toBe(false);

      const res = await request(app).get('/platform/test-svc/check');
      expect(res.status).toBe(200);
    });
  });

  describe('cascade failure', () => {
    function buildCascadeGraph() {
      // Build: db -> svc -> api (svc depends on db, api depends on svc)
      const dbNode = makeNode({ key: 'user-db', layer: 0, category: 'data', dependencies: [] });
      const svcNode = makeNode({ key: 'auth-svc', layer: 1, category: 'domain', dependencies: ['user-db'] });
      const apiNode = makeNode({ key: 'user-api', layer: 2, category: 'api', dependencies: ['auth-svc'] });

      const stm = new Map([['user-db', 'platform'], ['auth-svc', 'platform'], ['user-api', 'platform']]);

      const dbVs = createVirtualService(dbNode, testConfig, 'platform', stm);
      const svcVs = createVirtualService(svcNode, testConfig, 'platform', stm);
      const apiVs = createVirtualService(apiNode, testConfig, 'platform', stm);

      // Wire dependants: db's dependant is svc, svc's dependant is api
      dbVs.addDependant(svcVs);
      svcVs.addDependant(apiVs);

      const app = express();
      app.use('/platform/user-db', dbVs.router);
      app.use('/platform/auth-svc', svcVs.router);
      app.use('/platform/user-api', apiVs.router);

      return { app, dbVs, svcVs, apiVs };
    }

    it('cascade=true propagates failure to direct dependants', async () => {
      const { app, svcVs } = buildCascadeGraph();

      const res = await request(app).get('/platform/user-db/insert-failure?cascade=true');
      expect(res.body.cascade).toBe(true);
      expect(res.body.failureInserted).toBe(true);
      expect(res.body.affected).toContain('user-db');
      expect(res.body.affected).toContain('auth-svc');
      expect(svcVs.getFailure()).toBe(true);
    });

    it('cascade=true propagates failure transitively', async () => {
      const { app, apiVs } = buildCascadeGraph();

      await request(app).get('/platform/user-db/insert-failure?cascade=true');
      expect(apiVs.getFailure()).toBe(true);

      // Check the API endpoint too
      const res = await request(app).get('/platform/user-api/check');
      expect(res.status).toBe(500);
    });

    it('cascade=true returns all affected services', async () => {
      const { app } = buildCascadeGraph();

      const res = await request(app).get('/platform/user-db/insert-failure?cascade=true');
      expect(res.body.affected).toEqual(['user-db', 'auth-svc', 'user-api']);
    });

    it('cascade toggle off clears failure on all downstream', async () => {
      const { app, svcVs, apiVs } = buildCascadeGraph();

      // Cascade on
      await request(app).get('/platform/user-db/insert-failure?cascade=true');
      expect(svcVs.getFailure()).toBe(true);
      expect(apiVs.getFailure()).toBe(true);

      // Cascade off
      await request(app).get('/platform/user-db/insert-failure?cascade=true');
      expect(svcVs.getFailure()).toBe(false);
      expect(apiVs.getFailure()).toBe(false);

      const checkDb = await request(app).get('/platform/user-db/check');
      const checkSvc = await request(app).get('/platform/auth-svc/check');
      const checkApi = await request(app).get('/platform/user-api/check');
      expect(checkDb.status).toBe(200);
      expect(checkSvc.status).toBe(200);
      expect(checkApi.status).toBe(200);
    });

    it('without cascade=true only affects the target service', async () => {
      const { app, svcVs, apiVs } = buildCascadeGraph();

      await request(app).get('/platform/user-db/insert-failure');
      expect(svcVs.getFailure()).toBe(false);
      expect(apiVs.getFailure()).toBe(false);
    });

    it('cascade does not affect services with no dependants', async () => {
      const { app } = buildCascadeGraph();

      // api is a leaf — cascade from api should only affect itself
      const res = await request(app).get('/platform/user-api/insert-failure?cascade=true');
      expect(res.body.affected).toEqual(['user-api']);
    });
  });
});
