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

  // GET /<key>/insert-failure
  router.get('/insert-failure', (_req, res) => {
    failureInserted = !failureInserted;
    res.json({ service: node.key, failureInserted });
  });

  // GET /<key>/metrics
  router.get('/metrics', async (_req, res) => {
    const metrics = await monitor.getPrometheusMetrics();
    res.type('text/plain').send(metrics);
  });

  return {
    key: node.key,
    team,
    router,
    monitor,
    startMonitor: () => {
      if (node.dependencies.length > 0) {
        monitor.startDependencyCheckInterval();
      }
    },
  };
}
