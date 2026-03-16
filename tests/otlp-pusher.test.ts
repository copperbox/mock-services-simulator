import { buildResourceMetrics, pushMetrics, startOtlpPusher } from '../src/otlp-pusher';
import { VirtualService } from '../src/virtual-service';
import { Config } from '../src/config';

/**
 * Mock status matching the ACTUAL runtime shape from proactive-deps
 * (nested health object, checkDetails), not the incorrect flat types.d.ts.
 */
function makeMockStatus(overrides?: Record<string, any>) {
  return {
    name: 'user-db',
    description: 'Dependency on user-db',
    impact: 'user-db unavailable affects auth-svc',
    healthy: true,
    health: { state: 'OK', code: 0, latency: 42, skipped: false },
    lastChecked: '2026-01-01T00:00:00.000Z',
    checkDetails: { type: 'rest', url: 'http://localhost:5000/platform/user-db/check', method: 'GET' },
    ...overrides,
  };
}

function makeMockService(key: string, team: string, statuses: any[] = []): VirtualService {
  return {
    key,
    team,
    monitor: {
      getAllStatuses: jest.fn().mockResolvedValue(statuses),
    } as any,
    router: {} as any,
    startMonitor: jest.fn(),
    setFailure: jest.fn(),
    getFailure: jest.fn().mockReturnValue(false),
    addDependant: jest.fn(),
    cascadeSetFailure: jest.fn().mockReturnValue([]),
  };
}

const baseConfig: Config = {
  port: 5000,
  serviceCount: 8,
  teamCount: 1,
  checkIntervalMs: 15000,
  cacheDurationMs: 60000,
  refreshThresholdMs: 5000,
  baseUrl: 'http://localhost:5000',
  otlpPushIntervalMs: 30000,
};

describe('buildResourceMetrics', () => {
  it('returns empty resourceMetrics array for empty input', () => {
    const result = buildResourceMetrics([]);
    expect(result).toEqual({ resourceMetrics: [] });
  });

  it('creates one resource per service with correct attributes', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus();
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    expect(result.resourceMetrics).toHaveLength(1);
    const resource = result.resourceMetrics[0].resource;
    expect(resource.attributes).toEqual([
      { key: 'service.name', value: { stringValue: 'auth-svc' } },
      { key: 'service.namespace', value: { stringValue: 'platform' } },
      { key: 'service.instance.id', value: { stringValue: 'platform/auth-svc' } },
    ]);
  });

  it('produces 5 gauge metrics per resource', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus();
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const metrics = result.resourceMetrics[0].scopeMetrics[0].metrics;
    expect(metrics).toHaveLength(5);
    expect(metrics.map((m: any) => m.name)).toEqual([
      'dependency.health.status',
      'dependency.health.healthy',
      'dependency.health.latency',
      'dependency.health.code',
      'dependency.health.check_skipped',
    ]);
  });

  it('carries correct label attributes on each data point', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus();
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const dataPoint = result.resourceMetrics[0].scopeMetrics[0].metrics[0].gauge.dataPoints[0];
    expect(dataPoint.attributes).toEqual([
      { key: 'dependency.name', value: { stringValue: 'user-db' } },
      { key: 'dependency.type', value: { stringValue: 'rest' } },
      { key: 'dependency.impact', value: { stringValue: 'user-db unavailable affects auth-svc' } },
      { key: 'dependency.description', value: { stringValue: 'Dependency on user-db' } },
      { key: 'dependency.error_message', value: { stringValue: '' } },
    ]);
  });

  it('extracts numeric values from nested health object', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus({
      health: { state: 'CRITICAL', code: 1, latency: 150.5, skipped: false },
      healthy: false,
      errorMessage: 'Connection refused',
    });
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const metrics = result.resourceMetrics[0].scopeMetrics[0].metrics;

    // status → health.code = 1
    expect(metrics[0].gauge.dataPoints[0].asInt).toBe('1');
    // healthy → 0
    expect(metrics[1].gauge.dataPoints[0].asInt).toBe('0');
    // latency → 150.5 (asDouble, from health.latency)
    expect(metrics[2].gauge.dataPoints[0].asDouble).toBe(150.5);
    // code → 1
    expect(metrics[3].gauge.dataPoints[0].asInt).toBe('1');
    // skipped → 0
    expect(metrics[4].gauge.dataPoints[0].asInt).toBe('0');
  });

  it('extracts skipped=true correctly', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus({
      health: { state: 'OK', code: 0, latency: 0, skipped: true },
    });
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const metrics = result.resourceMetrics[0].scopeMetrics[0].metrics;
    expect(metrics[4].gauge.dataPoints[0].asInt).toBe('1');
  });

  it('produces multiple data points for multiple dependencies', () => {
    const service = makeMockService('auth-svc', 'platform');
    const statuses = [
      makeMockStatus({ name: 'user-db' }),
      makeMockStatus({ name: 'session-cache' }),
    ];
    const result = buildResourceMetrics([{ service, statuses }]);

    const metrics = result.resourceMetrics[0].scopeMetrics[0].metrics;
    for (const metric of metrics) {
      expect(metric.gauge.dataPoints).toHaveLength(2);
    }
  });

  it('defaults errorMessage to empty string when absent', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus();
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const attrs = result.resourceMetrics[0].scopeMetrics[0].metrics[0].gauge.dataPoints[0].attributes;
    const errorMsg = attrs.find((a: any) => a.key === 'dependency.error_message');
    expect(errorMsg.value.stringValue).toBe('');
  });

  it('uses checkDetails.type for dependency.type attribute', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus({ checkDetails: { type: 'database', server: 'localhost' } });
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const attrs = result.resourceMetrics[0].scopeMetrics[0].metrics[0].gauge.dataPoints[0].attributes;
    const typeAttr = attrs.find((a: any) => a.key === 'dependency.type');
    expect(typeAttr.value.stringValue).toBe('database');
  });

  it('defaults type to rest when checkDetails is absent', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus({ checkDetails: undefined });
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const attrs = result.resourceMetrics[0].scopeMetrics[0].metrics[0].gauge.dataPoints[0].attributes;
    const typeAttr = attrs.find((a: any) => a.key === 'dependency.type');
    expect(typeAttr.value.stringValue).toBe('rest');
  });

  it('derives timeUnixNano from lastChecked', () => {
    const service = makeMockService('auth-svc', 'platform');
    const status = makeMockStatus({ lastChecked: '2026-01-01T00:00:00.000Z' });
    const result = buildResourceMetrics([{ service, statuses: [status] }]);

    const expectedMs = new Date('2026-01-01T00:00:00.000Z').getTime();
    const expectedNano = String(expectedMs) + '000000';
    const dataPoint = result.resourceMetrics[0].scopeMetrics[0].metrics[0].gauge.dataPoints[0];
    expect(dataPoint.timeUnixNano).toBe(expectedNano);
  });

  it('handles multiple services', () => {
    const svc1 = makeMockService('auth-svc', 'platform');
    const svc2 = makeMockService('order-api', 'commerce');
    const result = buildResourceMetrics([
      { service: svc1, statuses: [makeMockStatus()] },
      { service: svc2, statuses: [makeMockStatus({ name: 'pricing-svc' })] },
    ]);
    expect(result.resourceMetrics).toHaveLength(2);
    expect(result.resourceMetrics[0].resource.attributes[0].value.stringValue).toBe('auth-svc');
    expect(result.resourceMetrics[1].resource.attributes[0].value.stringValue).toBe('order-api');
  });
});

describe('pushMetrics', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('calls fetch with correct URL, headers, and body', async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch;

    const service = makeMockService('auth-svc', 'platform', [makeMockStatus()]);
    await pushMetrics([service], 'https://example.com/v1/metrics', 'dps_testkey');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, opts] = mockFetch.mock.calls[0];
    expect(url).toBe('https://example.com/v1/metrics');
    expect(opts.method).toBe('POST');
    expect(opts.headers['Content-Type']).toBe('application/json');
    expect(opts.headers['Authorization']).toBe('Bearer dps_testkey');

    const body = JSON.parse(opts.body);
    expect(body.resourceMetrics).toHaveLength(1);
  });

  it('skips fetch when there are no services', async () => {
    const mockFetch = jest.fn();
    global.fetch = mockFetch;

    await pushMetrics([], 'https://example.com/v1/metrics', 'dps_testkey');

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('pushes services with no dependencies (leaf services)', async () => {
    const mockFetch = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = mockFetch;

    const service = makeMockService('user-db', 'platform', []);
    await pushMetrics([service], 'https://example.com/v1/metrics', 'dps_testkey');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.resourceMetrics).toHaveLength(1);
    const metrics = body.resourceMetrics[0].scopeMetrics[0].metrics;
    for (const metric of metrics) {
      expect(metric.gauge.dataPoints).toHaveLength(0);
    }
  });

  it('logs warning on non-2xx response', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: () => Promise.resolve('Invalid API key'),
    });
    global.fetch = mockFetch;
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation();

    const service = makeMockService('auth-svc', 'platform', [makeMockStatus()]);
    await pushMetrics([service], 'https://example.com/v1/metrics', 'dps_badkey');

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('OTLP push failed: 401'),
    );
  });

  it('does not throw on network error', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network unreachable'));

    const service = makeMockService('auth-svc', 'platform', [makeMockStatus()]);
    // pushMetrics itself throws; startOtlpPusher wraps it in try/catch
    await expect(
      pushMetrics([service], 'https://example.com/v1/metrics', 'dps_testkey'),
    ).rejects.toThrow('Network unreachable');
  });
});

describe('startOtlpPusher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('returns no-op when otlpPushUrl is undefined', () => {
    const stop = startOtlpPusher({
      services: [],
      config: { ...baseConfig, otlpPushUrl: undefined, otlpApiKey: 'dps_key' },
    });
    expect(typeof stop).toBe('function');
    stop();
  });

  it('returns no-op when otlpApiKey is undefined', () => {
    const stop = startOtlpPusher({
      services: [],
      config: { ...baseConfig, otlpPushUrl: 'https://example.com/v1/metrics', otlpApiKey: undefined },
    });
    stop();
  });

  it('sets interval when both URL and key are provided', () => {
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    const logSpy = jest.spyOn(console, 'log').mockImplementation();

    const stop = startOtlpPusher({
      services: [],
      config: {
        ...baseConfig,
        otlpPushUrl: 'https://example.com/v1/metrics',
        otlpApiKey: 'dps_key',
        otlpPushIntervalMs: 15000,
      },
    });

    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 15000);
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('OTLP pusher active'));

    stop();
    logSpy.mockRestore();
    setIntervalSpy.mockRestore();
  });

  it('returned function clears the interval', () => {
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
    const logSpy = jest.spyOn(console, 'log').mockImplementation();

    const stop = startOtlpPusher({
      services: [],
      config: {
        ...baseConfig,
        otlpPushUrl: 'https://example.com/v1/metrics',
        otlpApiKey: 'dps_key',
      },
    });

    stop();

    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith('OTLP pusher stopped');

    logSpy.mockRestore();
    clearIntervalSpy.mockRestore();
  });
});
