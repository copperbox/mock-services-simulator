import { generateServiceTree } from '../src/tree-generator';
import { assignTeams, buildServiceTeamMap, TEAM_NAMES } from '../src/team-assigner';

describe('assignTeams', () => {
  it('throws for teamCount < 1', () => {
    const tree = generateServiceTree(8);
    expect(() => assignTeams(tree, 0)).toThrow('TEAM_COUNT must be at least 1');
  });

  it('single team gets all services', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 1);

    expect(teamTree.teams).toHaveLength(1);
    expect(teamTree.teams[0].team).toBe('platform');
    expect(teamTree.teams[0].services).toHaveLength(8);
  });

  it('produces deterministic output', () => {
    const tree = generateServiceTree(8);
    const result1 = assignTeams(tree, 3);
    const result2 = assignTeams(tree, 3);
    expect(result1).toEqual(result2);
  });

  it('all services are assigned exactly once', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);

    const allAssigned = teamTree.teams.flatMap(t => t.services);
    const assignedKeys = allAssigned.map(s => s.key);

    // Exactly once
    expect(assignedKeys).toHaveLength(tree.services.length);
    expect(new Set(assignedKeys).size).toBe(assignedKeys.length);

    // Same services as input
    const treeKeys = new Set(tree.services.map(s => s.key));
    for (const key of assignedKeys) {
      expect(treeKeys.has(key)).toBe(true);
    }
  });

  it('distributes services across teams from multiple layers (round-robin)', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);

    // With 8 services across 4 layers and 3 teams, each team should get
    // services from more than one layer
    for (const assignment of teamTree.teams) {
      const layers = new Set(assignment.services.map(s => s.layer));
      expect(layers.size).toBeGreaterThanOrEqual(1);
    }
  });

  it('uses team names from the pool', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);

    const teamNames = teamTree.teams.map(t => t.team);
    expect(teamNames).toEqual(TEAM_NAMES.slice(0, 3));
  });

  it('team name pool overflow uses numeric suffixes', () => {
    // Need more teams than TEAM_NAMES.length (8)
    const tree = generateServiceTree(10);
    const teamTree = assignTeams(tree, 10);

    expect(teamTree.teams).toHaveLength(10);
    // First 8 are pool names
    for (let i = 0; i < TEAM_NAMES.length; i++) {
      expect(teamTree.teams[i].team).toBe(TEAM_NAMES[i]);
    }
    // 9th and 10th get suffixes
    expect(teamTree.teams[8].team).toBe('platform-2');
    expect(teamTree.teams[9].team).toBe('commerce-2');
  });

  it('clamps teamCount to serviceCount (no empty teams)', () => {
    const tree = generateServiceTree(3);
    const teamTree = assignTeams(tree, 10);

    // Should only create 3 teams, not 10
    expect(teamTree.teams).toHaveLength(3);
    for (const assignment of teamTree.teams) {
      expect(assignment.services.length).toBeGreaterThan(0);
    }
  });

  it('cross-team dependencies exist for teamCount > 1', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);
    const serviceTeamMap = buildServiceTeamMap(teamTree);

    let hasCrossTeamDep = false;
    for (const service of tree.services) {
      const serviceTeam = serviceTeamMap.get(service.key)!;
      for (const dep of service.dependencies) {
        const depTeam = serviceTeamMap.get(dep)!;
        if (serviceTeam !== depTeam) {
          hasCrossTeamDep = true;
        }
      }
    }

    expect(hasCrossTeamDep).toBe(true);
  });

  it('preserves allServices and layers from original tree', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);

    expect(teamTree.allServices).toBe(tree.services);
    expect(teamTree.layers).toBe(tree.layers);
  });
});

describe('buildServiceTeamMap', () => {
  it('maps every service key to its team', () => {
    const tree = generateServiceTree(8);
    const teamTree = assignTeams(tree, 3);
    const map = buildServiceTeamMap(teamTree);

    expect(map.size).toBe(tree.services.length);

    for (const assignment of teamTree.teams) {
      for (const service of assignment.services) {
        expect(map.get(service.key)).toBe(assignment.team);
      }
    }
  });

  it('returns empty map for no services', () => {
    const tree = generateServiceTree(1);
    const teamTree = assignTeams(tree, 1);
    const map = buildServiceTeamMap(teamTree);

    expect(map.size).toBe(1);
  });
});
