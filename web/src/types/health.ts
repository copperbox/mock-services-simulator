export interface DependencyStatus {
  name: string;
  description: string;
  impact: string;
  status: 'healthy' | 'unhealthy' | 'unknown';
  lastChecked: string | null;
  latencyMs: number | null;
  errorMessage: string | null;
  checkDetails: {
    type: string;
    method: string;
    url: string;
  };
}
