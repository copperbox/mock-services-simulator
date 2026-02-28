import { ServiceNode, ServiceTree } from './tree-generator';

export interface TeamAssignment {
  team: string;
  services: ServiceNode[];
}

export interface TeamTree {
  teams: TeamAssignment[];
  allServices: ServiceNode[];
  layers: number;
}

export const TEAM_NAMES = [
  'platform',
  'commerce',
  'data-eng',
  'infra',
  'mobile',
  'partner',
  'growth',
  'internal',
];

/**
 * Pick team names from the pool. If teamCount exceeds pool size,
 * overflow names get numeric suffixes (e.g. "platform-2").
 */
function pickTeamNames(count: number): string[] {
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i < TEAM_NAMES.length) {
      names.push(TEAM_NAMES[i]);
    } else {
      const baseIdx = i % TEAM_NAMES.length;
      const suffix = Math.floor(i / TEAM_NAMES.length) + 1;
      names.push(`${TEAM_NAMES[baseIdx]}-${suffix}`);
    }
  }
  return names;
}

/**
 * Assign services to teams using deterministic round-robin by layer.
 *
 * The global service tree is generated first (unchanged), then services
 * are distributed across teams. This preserves cross-team dependencies
 * naturally since the tree is built before partitioning.
 *
 * teamCount is clamped to min(teamCount, serviceCount) to avoid empty teams.
 */
export function assignTeams(tree: ServiceTree, teamCount: number): TeamTree {
  if (teamCount < 1) {
    throw new Error('TEAM_COUNT must be at least 1');
  }

  const effectiveCount = Math.min(teamCount, tree.services.length);
  const names = pickTeamNames(effectiveCount);

  // Initialize team buckets
  const teamMap = new Map<string, ServiceNode[]>();
  for (const name of names) {
    teamMap.set(name, []);
  }

  // Round-robin services across teams, ordered by layer.
  // A global counter persists across layers so that every team gets
  // at least one service (given clamping ensures effectiveCount <= serviceCount).
  const maxLayer = Math.max(...tree.services.map(s => s.layer));
  let globalIdx = 0;
  for (let layer = 0; layer <= maxLayer; layer++) {
    const layerServices = tree.services.filter(s => s.layer === layer);
    for (const svc of layerServices) {
      const teamName = names[globalIdx % effectiveCount];
      teamMap.get(teamName)!.push(svc);
      globalIdx++;
    }
  }

  const teams: TeamAssignment[] = names.map(name => ({
    team: name,
    services: teamMap.get(name)!,
  }));

  return {
    teams,
    allServices: tree.services,
    layers: tree.layers,
  };
}

/**
 * Build a map from service key to team name for O(1) lookups.
 */
export function buildServiceTeamMap(teamTree: TeamTree): Map<string, string> {
  const map = new Map<string, string>();
  for (const assignment of teamTree.teams) {
    for (const service of assignment.services) {
      map.set(service.key, assignment.team);
    }
  }
  return map;
}
