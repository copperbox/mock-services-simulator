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

export interface ManifestAlias {
  alias: string;
  canonical_name: string;
}

export interface ManifestCanonicalOverride {
  canonical_name: string;
  contact: Record<string, string>;
  impact: string;
}

export interface Manifest {
  version: number;
  services: ManifestService[];
  associations: ManifestAssociation[];
  aliases: ManifestAlias[];
  canonical_overrides: ManifestCanonicalOverride[];
}

type AssociationType = ManifestAssociation['association_type'];

/** Category suffixes that can be stripped to produce an alias. */
const CATEGORY_SUFFIXES = ['-svc', '-api', '-db', '-cache', '-store', '-index', '-queue', '-gateway'];

/**
 * Infer association type from the dependency service key.
 */
function inferAssociationType(depKey: string): AssociationType {
  if (depKey.includes('-db') || depKey.includes('-store') || depKey.includes('-index')) return 'database';
  if (depKey.includes('-cache')) return 'cache';
  if (depKey.includes('-queue')) return 'message_queue';
  return 'api_call';
}

/**
 * Generate aliases for services whose keys end with a known category suffix.
 * e.g. `auth-svc` → alias `auth`, `user-db` → alias `user`.
 */
function generateAliases(services: ManifestService[]): ManifestAlias[] {
  const aliases: ManifestAlias[] = [];
  const seen = new Set<string>();
  for (const svc of services) {
    for (const suffix of CATEGORY_SUFFIXES) {
      if (svc.key.endsWith(suffix)) {
        const prefix = svc.key.slice(0, -suffix.length);
        if (prefix.length > 0 && !seen.has(prefix)) {
          seen.add(prefix);
          aliases.push({ alias: prefix, canonical_name: svc.key });
        }
        break; // only match the first suffix
      }
    }
  }
  return aliases;
}

/**
 * Generate canonical overrides for the highest-layer service in the team.
 * If the team has 4+ services, also add an override for the first domain-layer service.
 */
function generateCanonicalOverrides(
  teamAssignment: TeamAssignment,
): ManifestCanonicalOverride[] {
  const { team, services: teamServices } = teamAssignment;
  const overrides: ManifestCanonicalOverride[] = [];

  if (teamServices.length === 0) return overrides;

  // Highest-layer service
  const sorted = [...teamServices].sort((a, b) => b.layer - a.layer);
  const topService = sorted[0];
  overrides.push({
    canonical_name: topService.key,
    contact: { team, email: `${team}@example.com`, slack: `#${team}-oncall` },
    impact: `${topService.name} is a critical ${topService.category}-layer service for ${team}`,
  });

  // If 4+ services, add override for first domain-layer service
  if (teamServices.length >= 4) {
    const domainService = teamServices.find(s => s.layer === 1);
    if (domainService && domainService.key !== topService.key) {
      overrides.push({
        canonical_name: domainService.key,
        contact: { team, email: `${team}@example.com` },
        impact: `${domainService.name} handles core domain logic for ${team}`,
      });
    }
  }

  return overrides;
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

  const aliases = generateAliases(services);
  const canonical_overrides = generateCanonicalOverrides(teamAssignment);

  return {
    version: 1,
    services,
    associations,
    aliases,
    canonical_overrides,
  };
}
