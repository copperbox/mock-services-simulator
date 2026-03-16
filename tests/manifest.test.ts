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
  otlpPushIntervalMs: 30000,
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

  it('does not have a team field on the manifest root', () => {
    expect(manifest).not.toHaveProperty('team');
  });

  it('only includes services belonging to this team', () => {
    expect(manifest.services).toHaveLength(firstTeam.services.length);
    const manifestKeys = new Set(manifest.services.map(s => s.key));
    for (const svc of firstTeam.services) {
      expect(manifestKeys.has(svc.key)).toBe(true);
    }
  });

  it('each service has schema-required fields without extra team field', () => {
    for (const svc of manifest.services) {
      expect(svc).toHaveProperty('key');
      expect(svc).toHaveProperty('name');
      expect(svc).toHaveProperty('health_endpoint');
      expect(svc).toHaveProperty('description');
      expect(svc).toHaveProperty('metrics_endpoint');
      expect(svc).toHaveProperty('poll_interval_ms');
      expect(svc).not.toHaveProperty('team');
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

  it('each association has schema-required fields', () => {
    for (const assoc of manifest.associations) {
      expect(assoc).toHaveProperty('service_key');
      expect(assoc).toHaveProperty('dependency_name');
      expect(assoc).toHaveProperty('linked_service_key');
      expect(assoc).toHaveProperty('association_type');
    }
  });

  it('association_type is a valid enum value', () => {
    const validTypes = ['api_call', 'database', 'message_queue', 'cache', 'other'];
    for (const assoc of manifest.associations) {
      expect(validTypes).toContain(assoc.association_type);
    }
  });

  it('linked_service_key uses team_key/service_key format', () => {
    for (const assoc of manifest.associations) {
      expect(assoc.linked_service_key).toMatch(/^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/);
    }
  });

  it('linked_service_key contains correct team and service key', () => {
    for (const assoc of manifest.associations) {
      const depKey = assoc.dependency_name;
      const expectedTeam = serviceTeamMap.get(depKey)!;
      expect(assoc.linked_service_key).toBe(`${expectedTeam}/${depKey}`);
    }
  });

  it('intra-team linked_service_key uses own team name', () => {
    const teamServiceKeys = new Set(firstTeam.services.map(s => s.key));
    const intraTeamAssocs = manifest.associations.filter(a => teamServiceKeys.has(a.dependency_name));
    for (const assoc of intraTeamAssocs) {
      expect(assoc.linked_service_key).toMatch(new RegExp(`^${firstTeam.team}/`));
    }
  });

  it('cross-team linked_service_key uses the dependency owning teams name', () => {
    const teamServiceKeys = new Set(firstTeam.services.map(s => s.key));
    const crossTeamAssocs = manifest.associations.filter(a => !teamServiceKeys.has(a.dependency_name));
    for (const assoc of crossTeamAssocs) {
      const depTeam = serviceTeamMap.get(assoc.dependency_name)!;
      expect(depTeam).not.toBe(firstTeam.team);
      expect(assoc.linked_service_key).toBe(`${depTeam}/${assoc.dependency_name}`);
    }
  });

  it('associations do not have deprecated dependency_team field', () => {
    for (const assoc of manifest.associations) {
      expect(assoc).not.toHaveProperty('dependency_team');
    }
  });

  it('associations correctly represent each service dependencies', () => {
    for (const node of firstTeam.services) {
      const nodeAssocs = manifest.associations.filter(a => a.service_key === node.key);
      const assocDeps = nodeAssocs.map(a => a.dependency_name).sort();
      expect(assocDeps).toEqual([...node.dependencies].sort());
    }
  });

  it('infers database association_type for db/store/index deps', () => {
    const tree12 = generateServiceTree(12);
    const teamTree12 = assignTeams(tree12, 2);
    const stm12 = buildServiceTeamMap(teamTree12);

    for (const team of teamTree12.teams) {
      const m = buildManifest(team, testConfig, stm12);
      for (const assoc of m.associations) {
        const depKey = assoc.dependency_name;
        if (depKey.includes('-db') || depKey.includes('-store') || depKey.includes('-index')) {
          expect(assoc.association_type).toBe('database');
        }
      }
    }
  });

  it('infers cache association_type for cache deps', () => {
    const tree12 = generateServiceTree(12);
    const teamTree12 = assignTeams(tree12, 2);
    const stm12 = buildServiceTeamMap(teamTree12);

    for (const team of teamTree12.teams) {
      const m = buildManifest(team, testConfig, stm12);
      for (const assoc of m.associations) {
        if (assoc.dependency_name.includes('-cache')) {
          expect(assoc.association_type).toBe('cache');
        }
      }
    }
  });

  it('infers message_queue association_type for queue deps', () => {
    const tree12 = generateServiceTree(12);
    const teamTree12 = assignTeams(tree12, 2);
    const stm12 = buildServiceTeamMap(teamTree12);

    for (const team of teamTree12.teams) {
      const m = buildManifest(team, testConfig, stm12);
      for (const assoc of m.associations) {
        if (assoc.dependency_name.includes('-queue')) {
          expect(assoc.association_type).toBe('message_queue');
        }
      }
    }
  });

  it('manifest includes aliases array', () => {
    expect(Array.isArray(manifest.aliases)).toBe(true);
  });

  it('manifest includes canonical_overrides array', () => {
    expect(Array.isArray(manifest.canonical_overrides)).toBe(true);
  });

  it('aliases have required fields', () => {
    for (const alias of manifest.aliases) {
      expect(alias).toHaveProperty('alias');
      expect(alias).toHaveProperty('canonical_name');
      expect(typeof alias.alias).toBe('string');
      expect(typeof alias.canonical_name).toBe('string');
    }
  });

  it('alias canonical_name references an existing service key', () => {
    const serviceKeys = new Set(manifest.services.map(s => s.key));
    for (const alias of manifest.aliases) {
      expect(serviceKeys.has(alias.canonical_name)).toBe(true);
    }
  });

  it('aliases are generated from services with category suffixes', () => {
    const suffixes = ['-svc', '-api', '-db', '-cache', '-store', '-index', '-queue', '-gateway'];
    const keysWithSuffix = manifest.services
      .filter(s => suffixes.some(sfx => s.key.endsWith(sfx)))
      .map(s => s.key);
    // Every service with a suffix should have a corresponding alias
    for (const key of keysWithSuffix) {
      const matchedSuffix = suffixes.find(sfx => key.endsWith(sfx))!;
      const prefix = key.slice(0, -matchedSuffix.length);
      expect(manifest.aliases.some(a => a.alias === prefix && a.canonical_name === key)).toBe(true);
    }
  });

  it('canonical_overrides have required fields', () => {
    for (const override of manifest.canonical_overrides) {
      expect(override).toHaveProperty('canonical_name');
      expect(override).toHaveProperty('contact');
      expect(override).toHaveProperty('impact');
      expect(typeof override.canonical_name).toBe('string');
      expect(typeof override.contact).toBe('object');
      expect(typeof override.impact).toBe('string');
    }
  });

  it('canonical_overrides include at least one entry for the highest-layer service', () => {
    if (firstTeam.services.length === 0) return;
    const sorted = [...firstTeam.services].sort((a, b) => b.layer - a.layer);
    const topKey = sorted[0].key;
    expect(manifest.canonical_overrides.some(o => o.canonical_name === topKey)).toBe(true);
  });

  it('teams with 4+ services have a second canonical override for domain-layer service', () => {
    // Use a larger tree to guarantee 4+ services per team
    const tree16 = generateServiceTree(16);
    const teamTree16 = assignTeams(tree16, 2);
    const stm16 = buildServiceTeamMap(teamTree16);

    for (const team of teamTree16.teams) {
      if (team.services.length < 4) continue;
      const m = buildManifest(team, testConfig, stm16);
      const domainSvc = team.services.find(s => s.layer === 1);
      if (domainSvc) {
        const sorted = [...team.services].sort((a, b) => b.layer - a.layer);
        const topKey = sorted[0].key;
        if (domainSvc.key !== topKey) {
          expect(m.canonical_overrides.some(o => o.canonical_name === domainSvc.key)).toBe(true);
        }
      }
    }
  });
});
