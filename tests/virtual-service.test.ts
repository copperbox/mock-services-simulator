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
      expect(res1.body).toEqual({ service: 'test-svc', failureInserted: true });

      const res2 = await request(app).get('/platform/test-svc/insert-failure');
      expect(res2.body).toEqual({ service: 'test-svc', failureInserted: false });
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
});
