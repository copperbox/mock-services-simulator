import { ManifestState } from '../src/manifest-state';
import { Manifest } from '../src/manifest';

function makeBaseline(): Manifest {
  return {
    version: 1,
    services: [
      {
        key: 'auth-svc',
        name: 'Auth Service',
        health_endpoint: 'http://localhost:5000/platform/auth-svc/health',
        description: 'Handles authentication',
        metrics_endpoint: 'http://localhost:5000/platform/auth-svc/metrics',
        poll_interval_ms: 15000,
      },
      {
        key: 'user-db',
        name: 'User Database',
        health_endpoint: 'http://localhost:5000/platform/user-db/health',
        description: 'Stores users',
        metrics_endpoint: 'http://localhost:5000/platform/user-db/metrics',
        poll_interval_ms: 15000,
      },
    ],
    associations: [
      {
        service_key: 'auth-svc',
        dependency_name: 'user-db',
        linked_service_key: 'platform/user-db',
        association_type: 'database',
      },
    ],
    aliases: [
      { alias: 'auth', canonical_name: 'auth-svc' },
      { alias: 'user', canonical_name: 'user-db' },
    ],
    canonical_overrides: [
      {
        canonical_name: 'auth-svc',
        contact: { team: 'platform', email: 'platform@example.com' },
        impact: 'Auth Service is critical',
      },
    ],
  };
}

describe('ManifestState', () => {
  let state: ManifestState;

  beforeEach(() => {
    state = new ManifestState(makeBaseline());
  });

  describe('getBaseline', () => {
    it('returns the original manifest unchanged', () => {
      const baseline = state.getBaseline();
      expect(baseline).toEqual(makeBaseline());
    });

    it('returns a copy (mutation-safe)', () => {
      const a = state.getBaseline();
      a.services.pop();
      const b = state.getBaseline();
      expect(b.services).toHaveLength(2);
    });
  });

  describe('getManifest with no overlay', () => {
    it('returns content identical to baseline', () => {
      expect(state.getManifest()).toEqual(makeBaseline());
    });
  });

  describe('removeService', () => {
    it('removes a service from the effective manifest', () => {
      state.removeService('auth-svc');
      const m = state.getManifest();
      expect(m.services.map(s => s.key)).toEqual(['user-db']);
    });

    it('returns false for unknown key', () => {
      expect(state.removeService('nope')).toBe(false);
    });

    it('returns true for known key', () => {
      expect(state.removeService('auth-svc')).toBe(true);
    });

    it('does not affect baseline', () => {
      state.removeService('auth-svc');
      expect(state.getBaseline().services).toHaveLength(2);
    });
  });

  describe('addService', () => {
    it('adds a service to the effective manifest', () => {
      state.addService({
        key: 'new-svc',
        name: 'New Service',
        health_endpoint: 'http://localhost:5000/platform/new-svc/health',
        description: 'A new service',
        metrics_endpoint: 'http://localhost:5000/platform/new-svc/metrics',
        poll_interval_ms: 15000,
      });
      const m = state.getManifest();
      expect(m.services).toHaveLength(3);
      expect(m.services[2].key).toBe('new-svc');
    });
  });

  describe('overrideField', () => {
    it('overrides a field on an existing service', () => {
      state.overrideField('auth-svc', 'name', 'Changed Name');
      const m = state.getManifest();
      const svc = m.services.find(s => s.key === 'auth-svc')!;
      expect(svc.name).toBe('Changed Name');
    });

    it('returns false for unknown service', () => {
      expect(state.overrideField('nope', 'name', 'x')).toBe(false);
    });

    it('returns true for known service', () => {
      expect(state.overrideField('auth-svc', 'name', 'x')).toBe(true);
    });

    it('does not affect other fields', () => {
      state.overrideField('auth-svc', 'name', 'Changed');
      const svc = state.getManifest().services.find(s => s.key === 'auth-svc')!;
      expect(svc.description).toBe('Handles authentication');
    });

    it('allows multiple overrides on same service', () => {
      state.overrideField('auth-svc', 'name', 'A');
      state.overrideField('auth-svc', 'description', 'B');
      const svc = state.getManifest().services.find(s => s.key === 'auth-svc')!;
      expect(svc.name).toBe('A');
      expect(svc.description).toBe('B');
    });
  });

  describe('removeAssociation', () => {
    it('removes an association from the effective manifest', () => {
      state.removeAssociation('auth-svc', 'platform', 'user-db');
      expect(state.getManifest().associations).toHaveLength(0);
    });

    it('returns false for non-existent association', () => {
      expect(state.removeAssociation('auth-svc', 'nope', 'user-db')).toBe(false);
    });

    it('returns true for existing association', () => {
      expect(state.removeAssociation('auth-svc', 'platform', 'user-db')).toBe(true);
    });
  });

  describe('addAssociation', () => {
    it('adds an association to the effective manifest', () => {
      state.addAssociation({
        service_key: 'user-db',
        dependency_name: 'config-store',
        linked_service_key: 'infra/config-store',
        association_type: 'database',
      });
      expect(state.getManifest().associations).toHaveLength(2);
    });
  });

  describe('removeAlias', () => {
    it('removes an alias from the effective manifest', () => {
      state.removeAlias('auth');
      const aliases = state.getManifest().aliases;
      expect(aliases.map(a => a.alias)).toEqual(['user']);
    });

    it('returns false for non-existent alias', () => {
      expect(state.removeAlias('nope')).toBe(false);
    });
  });

  describe('addAlias', () => {
    it('adds an alias to the effective manifest', () => {
      expect(state.addAlias({ alias: 'users', canonical_name: 'user-db' })).toBe(true);
      expect(state.getManifest().aliases).toHaveLength(3);
    });

    it('rejects duplicate of baseline alias', () => {
      expect(state.addAlias({ alias: 'auth', canonical_name: 'some-other' })).toBe(false);
      expect(state.getManifest().aliases).toHaveLength(2);
    });

    it('rejects duplicate of previously added alias', () => {
      expect(state.addAlias({ alias: 'new-alias', canonical_name: 'auth-svc' })).toBe(true);
      expect(state.addAlias({ alias: 'new-alias', canonical_name: 'user-db' })).toBe(false);
      expect(state.getManifest().aliases).toHaveLength(3);
    });

    it('allows alias that was removed from baseline', () => {
      state.removeAlias('auth');
      expect(state.addAlias({ alias: 'auth', canonical_name: 'user-db' })).toBe(true);
      const aliases = state.getManifest().aliases;
      const authAlias = aliases.find(a => a.alias === 'auth')!;
      expect(authAlias.canonical_name).toBe('user-db');
    });
  });

  describe('removeCanonicalOverride', () => {
    it('removes a canonical override from the effective manifest', () => {
      state.removeCanonicalOverride('auth-svc');
      expect(state.getManifest().canonical_overrides).toHaveLength(0);
    });

    it('returns false for non-existent override', () => {
      expect(state.removeCanonicalOverride('nope')).toBe(false);
    });
  });

  describe('addCanonicalOverride', () => {
    it('adds a canonical override to the effective manifest', () => {
      state.addCanonicalOverride({
        canonical_name: 'user-db',
        contact: { team: 'platform' },
        impact: 'Critical storage',
      });
      expect(state.getManifest().canonical_overrides).toHaveLength(2);
    });
  });

  describe('reset', () => {
    it('clears all mutations', () => {
      state.removeService('auth-svc');
      state.removeAlias('auth');
      state.removeCanonicalOverride('auth-svc');
      state.removeAssociation('auth-svc', 'platform', 'user-db');
      state.addService({
        key: 'extra',
        name: 'Extra',
        health_endpoint: '',
        description: '',
        metrics_endpoint: '',
        poll_interval_ms: 0,
      });

      // Verify mutations took effect
      expect(state.getManifest().services.map(s => s.key)).toContain('extra');
      expect(state.getManifest().services.map(s => s.key)).not.toContain('auth-svc');

      // Reset
      state.reset();
      expect(state.getManifest()).toEqual(makeBaseline());
    });
  });
});
