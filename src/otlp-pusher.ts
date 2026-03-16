import { VirtualService } from './virtual-service';
import { Config } from './config';

/**
 * The actual runtime shape returned by proactive-deps DependencyMonitor.getAllStatuses().
 * Note: the published TypeScript types in dist/types.d.ts are incorrect (flat fields like
 * latencyMs, code) — the runtime object uses a nested health object and checkDetails.
 * See proactive-deps dist/lib/format-check-result.js for the real shape.
 */
interface RuntimeDependencyStatus {
  name: string;
  description: string;
  impact: string;
  healthy: boolean;
  health: {
    state: string;
    code: number;
    latency: number;
    skipped: boolean;
  };
  lastChecked: string;
  checkDetails?: { type: string; [key: string]: any };
  errorMessage?: string;
}

interface ServiceStatuses {
  service: VirtualService;
  statuses: RuntimeDependencyStatus[];
}

export interface OtlpPusherOptions {
  services: VirtualService[];
  config: Config;
}

function makeStringAttribute(key: string, value: string) {
  return { key, value: { stringValue: value } };
}

function toNanoTimestamp(isoString: string): string {
  const ms = new Date(isoString).getTime();
  if (isNaN(ms)) return String(Date.now() * 1_000_000);
  return String(ms) + '000000';
}

function makeDataPoints(
  statuses: RuntimeDependencyStatus[],
  valueExtractor: (s: RuntimeDependencyStatus) => number,
  useDouble: boolean,
) {
  return statuses.map(s => {
    const point: Record<string, any> = {
      timeUnixNano: toNanoTimestamp(s.lastChecked),
      attributes: [
        makeStringAttribute('dependency.name', s.name),
        makeStringAttribute('dependency.type', s.checkDetails?.type || 'rest'),
        makeStringAttribute('dependency.impact', s.impact),
        makeStringAttribute('dependency.description', s.description),
        makeStringAttribute('dependency.error_message', s.errorMessage || ''),
      ],
    };
    if (useDouble) {
      point.asDouble = valueExtractor(s);
    } else {
      point.asInt = String(valueExtractor(s));
    }
    return point;
  });
}

const METRIC_DEFS: Array<{
  name: string;
  description: string;
  unit: string;
  extractor: (s: RuntimeDependencyStatus) => number;
  useDouble: boolean;
}> = [
  {
    name: 'dependency.health.status',
    description: 'Health state code: 0=OK, 1=CRITICAL, 2=WARNING',
    unit: '',
    extractor: s => s.health.code,
    useDouble: false,
  },
  {
    name: 'dependency.health.healthy',
    description: 'Whether dependency is healthy: 1=true, 0=false',
    unit: '',
    extractor: s => (s.healthy ? 1 : 0),
    useDouble: false,
  },
  {
    name: 'dependency.health.latency',
    description: 'Health check latency',
    unit: 'ms',
    extractor: s => s.health.latency,
    useDouble: true,
  },
  {
    name: 'dependency.health.code',
    description: 'Health status code: 0=OK, 1=CRITICAL, 2=WARNING',
    unit: '',
    extractor: s => s.health.code,
    useDouble: false,
  },
  {
    name: 'dependency.health.check_skipped',
    description: 'Whether health check was skipped: 1=true, 0=false',
    unit: '',
    extractor: s => (s.health.skipped ? 1 : 0),
    useDouble: false,
  },
];

export function buildResourceMetrics(serviceStatuses: ServiceStatuses[]) {
  return {
    resourceMetrics: serviceStatuses.map(({ service, statuses }) => ({
      resource: {
        attributes: [
          makeStringAttribute('service.name', service.key),
          makeStringAttribute('service.namespace', service.team),
          makeStringAttribute('service.instance.id', `${service.team}/${service.key}`),
        ],
      },
      scopeMetrics: [
        {
          scope: { name: 'multi-api-otlp-pusher', version: '1.0.0' },
          metrics: METRIC_DEFS.map(def => ({
            name: def.name,
            description: def.description,
            unit: def.unit,
            gauge: {
              dataPoints: makeDataPoints(statuses, def.extractor, def.useDouble),
            },
          })),
        },
      ],
    })),
  };
}

export async function pushMetrics(
  services: VirtualService[],
  pushUrl: string,
  apiKey: string,
): Promise<void> {
  const serviceStatuses = await Promise.all(
    services.map(async service => ({
      service,
      statuses: await service.monitor.getAllStatuses() as unknown as RuntimeDependencyStatus[],
    })),
  );

  if (serviceStatuses.length === 0) return;

  const body = buildResourceMetrics(serviceStatuses);

  const response = await fetch(pushUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.warn(`OTLP push failed: ${response.status} ${response.statusText} - ${text.slice(0, 200)}`);
  }
}

export function startOtlpPusher(options: OtlpPusherOptions): () => void {
  const { services, config } = options;
  const { otlpPushUrl, otlpApiKey, otlpPushIntervalMs } = config;

  if (!otlpPushUrl || !otlpApiKey) {
    return () => {};
  }

  console.log(`OTLP pusher active: pushing to ${otlpPushUrl} every ${otlpPushIntervalMs}ms`);

  const intervalId = setInterval(async () => {
    try {
      await pushMetrics(services, otlpPushUrl, otlpApiKey);
    } catch (err: any) {
      console.warn(`OTLP push error: ${err.message}`);
    }
  }, otlpPushIntervalMs);

  return () => {
    clearInterval(intervalId);
    console.log('OTLP pusher stopped');
  };
}
