import { TeamAssignment } from './team-assigner';
import { Config } from './config';

export interface ManifestService {
  key: string;
  name: string;
  team: string;
  health_endpoint: string;
  description: string;
  metrics_endpoint: string;
  poll_interval_ms: number;
}

export interface ManifestAssociation {
  service_key: string;
  dependency_name: string;
  dependency_team?: string;
  association_type: string;
}

export interface Manifest {
  version: number;
  team: string;
  services: ManifestService[];
  associations: ManifestAssociation[];
}

export function buildManifest(
  teamAssignment: TeamAssignment,
  config: Config,
  serviceTeamMap: Map<string, string>,
): Manifest {
  const { team, services: teamServices } = teamAssignment;

  const services: ManifestService[] = teamServices.map(node => ({
    key: node.key,
    name: node.name,
    team,
    health_endpoint: `${config.baseUrl}/${team}/${node.key}/health`,
    description: node.description,
    metrics_endpoint: `${config.baseUrl}/${team}/${node.key}/metrics`,
    poll_interval_ms: config.checkIntervalMs,
  }));

  const associations: ManifestAssociation[] = [];
  for (const node of teamServices) {
    for (const dep of node.dependencies) {
      const depTeam = serviceTeamMap.get(dep)!;
      const assoc: ManifestAssociation = {
        service_key: node.key,
        dependency_name: dep,
        association_type: 'api_call',
      };
      if (depTeam !== team) {
        assoc.dependency_team = depTeam;
      }
      associations.push(assoc);
    }
  }

  return {
    version: 1,
    team,
    services,
    associations,
  };
}
