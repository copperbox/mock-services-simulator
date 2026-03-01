import { Router } from 'express';
import { DependencyMonitor, SUCCESS_STATUS_CODE, ERROR_STATUS_CODE } from 'proactive-deps';
import { ServiceNode } from './tree-generator';
import { Config } from './config';

export interface VirtualService {
  key: string;
  team: string;
  router: Router;
  monitor: DependencyMonitor;
  startMonitor: () => void;
  setFailure: (failed: boolean) => void;
  getFailure: () => boolean;
  addDependant: (service: VirtualService) => void;
  /** Recursively set failure on all downstream dependants. Returns affected keys. */
  cascadeSetFailure: (failed: boolean, visited: Set<string>) => string[];
}

function mkRestCheck(name: string, url: string) {
  return async () => {
    try {
      const r = await fetch(url);
      if (r.ok) return SUCCESS_STATUS_CODE;
      return { code: ERROR_STATUS_CODE, errorMessage: `Unexpected status ${r.status}` };
    } catch (error: any) {
      return { code: ERROR_STATUS_CODE, error, errorMessage: `${name} unreachable` };
    }
  };
}

export function createVirtualService(
  node: ServiceNode,
  config: Config,
  team: string,
  serviceTeamMap: Map<string, string>,
): VirtualService {
  const router = Router();
  const monitor = new DependencyMonitor({
    checkIntervalMs: config.checkIntervalMs,
    cacheDurationMs: config.cacheDurationMs,
    refreshThresholdMs: config.refreshThresholdMs,
  });

  let failureInserted = false;
  const dependants: VirtualService[] = [];

  // Register dependencies
  for (const depKey of node.dependencies) {
    const depTeam = serviceTeamMap.get(depKey) || team;
    const checkUrl = `${config.baseUrl}/${depTeam}/${depKey}/check`;
    monitor.register({
      name: depKey,
      description: `Dependency on ${depKey}`,
      impact: `${depKey} unavailable affects ${node.key}`,
      check: mkRestCheck(depKey, checkUrl),
      checkDetails: { type: 'rest', method: 'GET', url: checkUrl },
    });
  }

  // GET /<key>/check
  router.get('/check', (_req, res) => {
    if (failureInserted) {
      res.status(500).json({ status: 'error' });
    } else {
      res.json({ status: 'ok' });
    }
  });

  // GET /<key>/health
  router.get('/health', async (_req, res) => {
    const statuses = await monitor.getAllStatuses();
    res.json(statuses);
  });

  // GET /<key>/insert-failure?cascade=true
  router.get('/insert-failure', (req, res) => {
    failureInserted = !failureInserted;
    const cascade = req.query.cascade === 'true';
    const affected = [node.key];
    if (cascade) {
      const visited = new Set<string>([node.key]);
      affected.push(...vs.cascadeSetFailure(failureInserted, visited));
    }
    res.json({ service: node.key, failureInserted, cascade, affected });
  });

  // GET /<key>/metrics
  router.get('/metrics', async (_req, res) => {
    const metrics = await monitor.getPrometheusMetrics();
    res.type('text/plain').send(metrics);
  });

  const vs: VirtualService = {
    key: node.key,
    team,
    router,
    monitor,
    startMonitor: () => {
      if (node.dependencies.length > 0) {
        monitor.startDependencyCheckInterval();
      }
    },
    setFailure: (failed: boolean) => { failureInserted = failed; },
    getFailure: () => failureInserted,
    addDependant: (service: VirtualService) => { dependants.push(service); },
    cascadeSetFailure: (failed: boolean, visited: Set<string>) => {
      const affected: string[] = [];
      for (const dep of dependants) {
        if (visited.has(dep.key)) continue;
        visited.add(dep.key);
        dep.setFailure(failed);
        affected.push(dep.key);
        affected.push(...dep.cascadeSetFailure(failed, visited));
      }
      return affected;
    },
  };

  return vs;
}
