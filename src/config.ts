export interface Config {
  port: number;
  serviceCount: number;
  teamCount: number;
  checkIntervalMs: number;
  cacheDurationMs: number;
  refreshThresholdMs: number;
  baseUrl: string;
  otlpPushUrl?: string;
  otlpApiKey?: string;
  otlpPushIntervalMs: number;
}

export function loadConfig(): Config {
  const port = parseInt(process.env.PORT || '5000', 10);
  return {
    port,
    serviceCount: parseInt(process.env.SERVICE_COUNT || '8', 10),
    teamCount: parseInt(process.env.TEAM_COUNT || '1', 10),
    checkIntervalMs: parseInt(process.env.CHECK_INTERVAL_MS || '15000', 10),
    cacheDurationMs: parseInt(process.env.CACHE_DURATION_MS || '60000', 10),
    refreshThresholdMs: parseInt(process.env.REFRESH_THRESHOLD_MS || '5000', 10),
    baseUrl: process.env.BASE_URL || `http://localhost:${port}`,
    otlpPushUrl: process.env.OTLP_PUSH_URL || undefined,
    otlpApiKey: process.env.OTLP_API_KEY || undefined,
    otlpPushIntervalMs: parseInt(process.env.OTLP_PUSH_INTERVAL_MS || '30000', 10),
  };
}
