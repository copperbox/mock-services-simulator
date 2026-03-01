import { TeamAssignment } from './team-assigner';
import { Config } from './config';

export interface ManifestService {
  key: string;
  name: string;
  health_endpoint: string;
  description: string;
  metrics_endpoint: string;
  poll_interval_ms: number;
}

export interface ManifestAssociation {
  service_key: string;
  dependency_name: string;
  linked_service_key: string;
  association_type: 'api_call' | 'database' | 'message_queue' | 'cache' | 'other';
}

export interface Manifest {
  version: number;
  services: ManifestService[];
  associations: ManifestAssociation[];
}

type AssociationType = ManifestAssociation['association_type'];

/**
 * Infer association type from the dependency service key.
 */
function inferAssociationType(depKey: string): AssociationType {
  if (depKey.includes('-db') || depKey.includes('-store') || depKey.includes('-index')) return 'database';
  if (depKey.includes('-cache')) return 'cache';
  if (depKey.includes('-queue')) return 'message_queue';
  return 'api_call';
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
    health_endpoint: `${config.baseUrl}/${team}/${node.key}/health`,
    description: node.description,
    metrics_endpoint: `${config.baseUrl}/${team}/${node.key}/metrics`,
    poll_interval_ms: config.checkIntervalMs,
  }));

  const associations: ManifestAssociation[] = [];
  for (const node of teamServices) {
    for (const dep of node.dependencies) {
      const depTeam = serviceTeamMap.get(dep)!;
      associations.push({
        service_key: node.key,
        dependency_name: dep,
        linked_service_key: `${depTeam}/${dep}`,
        association_type: inferAssociationType(dep),
      });
    }
  }

  return {
    version: 1,
    services,
    associations,
  };
}
