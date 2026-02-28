import { buildManifest } from '../src/manifest';
import { generateServiceTree } from '../src/tree-generator';
import { assignTeams, buildServiceTeamMap } from '../src/team-assigner';
import { Config } from '../src/config';

const testConfig: Config = {
  port: 5000,
  serviceCount: 8,
  teamCount: 3,
  checkIntervalMs: 15000,
  cacheDurationMs: 60000,
  refreshThresholdMs: 5000,
  baseUrl: 'http://localhost:5000',
};

describe('buildManifest', () => {
  const tree = generateServiceTree(8);
  const teamTree = assignTeams(tree, 3);
  const serviceTeamMap = buildServiceTeamMap(teamTree);
  const firstTeam = teamTree.teams[0];
  const manifest = buildManifest(firstTeam, testConfig, serviceTeamMap);

  it('has version 1', () => {
    expect(manifest.version).toBe(1);
  });

  it('has team field matching the team assignment', () => {
    expect(manifest.team).toBe(firstTeam.team);
  });

  it('only includes services belonging to this team', () => {
    expect(manifest.services).toHaveLength(firstTeam.services.length);
    const manifestKeys = new Set(manifest.services.map(s => s.key));
    for (const svc of firstTeam.services) {
      expect(manifestKeys.has(svc.key)).toBe(true);
    }
  });

  it('each service has required fields including team', () => {
    for (const svc of manifest.services) {
      expect(svc).toHaveProperty('key');
      expect(svc).toHaveProperty('name');
      expect(svc).toHaveProperty('team');
      expect(svc).toHaveProperty('health_endpoint');
      expect(svc).toHaveProperty('description');
      expect(svc).toHaveProperty('metrics_endpoint');
      expect(svc).toHaveProperty('poll_interval_ms');
      expect(svc.team).toBe(firstTeam.team);
    }
  });

  it('health_endpoint includes team prefix', () => {
    for (const svc of manifest.services) {
      expect(svc.health_endpoint).toBe(
        `http://localhost:5000/${firstTeam.team}/${svc.key}/health`,
      );
    }
  });

  it('metrics_endpoint includes team prefix', () => {
    for (const svc of manifest.services) {
      expect(svc.metrics_endpoint).toBe(
        `http://localhost:5000/${firstTeam.team}/${svc.key}/metrics`,
      );
    }
  });

  it('poll_interval_ms matches config', () => {
    for (const svc of manifest.services) {
      expect(svc.poll_interval_ms).toBe(15000);
    }
  });

  it('associations only include deps from this teams services', () => {
    const teamServiceKeys = new Set(firstTeam.services.map(s => s.key));
    for (const assoc of manifest.associations) {
      expect(teamServiceKeys.has(assoc.service_key)).toBe(true);
    }
  });

  it('each association has required fields', () => {
    for (const assoc of manifest.associations) {
      expect(assoc).toHaveProperty('service_key');
      expect(assoc).toHaveProperty('dependency_name');
      expect(assoc).toHaveProperty('association_type');
      expect(assoc.association_type).toBe('api_call');
    }
  });

  it('cross-team associations have dependency_team', () => {
    for (const assoc of manifest.associations) {
      const depTeam = serviceTeamMap.get(assoc.dependency_name)!;
      if (depTeam !== firstTeam.team) {
        expect(assoc.dependency_team).toBe(depTeam);
      }
    }
  });

  it('same-team associations omit dependency_team', () => {
    for (const assoc of manifest.associations) {
      const depTeam = serviceTeamMap.get(assoc.dependency_name)!;
      if (depTeam === firstTeam.team) {
        expect(assoc.dependency_team).toBeUndefined();
      }
    }
  });

  it('associations correctly represent each service dependencies', () => {
    for (const node of firstTeam.services) {
      const nodeAssocs = manifest.associations.filter(a => a.service_key === node.key);
      const assocDeps = nodeAssocs.map(a => a.dependency_name).sort();
      expect(assocDeps).toEqual([...node.dependencies].sort());
    }
  });
});
