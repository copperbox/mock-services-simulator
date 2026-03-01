export interface ServiceRoutes {
  check: string;
  health: string;
  insert_failure: string;
  metrics: string;
}

export interface ServiceInfo {
  key: string;
  name: string;
  layer: number;
  category: string;
  dependencies: string[];
  routes: ServiceRoutes;
}

export interface ManifestDriftLinks {
  baseline: string;
  overlay: string;
  reset: string;
}

export interface TeamInfo {
  team: string;
  manifest: string;
  manifest_drift: ManifestDriftLinks;
  services: ServiceInfo[];
}

export interface RootData {
  service: string;
  serviceCount: number;
  teamCount: number;
  layers: number;
  teams: TeamInfo[];
}
