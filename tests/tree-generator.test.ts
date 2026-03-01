import { generateServiceTree, computeLayerCount, ServiceTree } from '../src/tree-generator';

describe('computeLayerCount', () => {
  it('returns 1 for count=1', () => {
    expect(computeLayerCount(1)).toBe(1);
  });

  it('returns 2 for count=2', () => {
    expect(computeLayerCount(2)).toBe(2);
  });

  it('returns 2 for count=3', () => {
    expect(computeLayerCount(3)).toBe(2);
  });

  it('returns 3 for count=5', () => {
    expect(computeLayerCount(5)).toBe(3);
  });

  it('returns 4 for count=8', () => {
    expect(computeLayerCount(8)).toBe(4);
  });

  it('caps at 4 for count=20', () => {
    expect(computeLayerCount(20)).toBe(4);
  });
});

describe('generateServiceTree', () => {
  it('throws for count < 1', () => {
    expect(() => generateServiceTree(0)).toThrow('SERVICE_COUNT must be at least 1');
  });

  it('generates a valid tree for count=1', () => {
    const tree = generateServiceTree(1);
    expect(tree.services).toHaveLength(1);
    expect(tree.services[0].layer).toBe(0);
    expect(tree.services[0].dependencies).toEqual([]);
  });

  it('generates a valid tree for count=2', () => {
    const tree = generateServiceTree(2);
    expect(tree.services).toHaveLength(2);
    expect(tree.layers).toBe(2);
  });

  it('generates a valid tree for count=3', () => {
    const tree = generateServiceTree(3);
    expect(tree.services).toHaveLength(3);
  });

  it('generates a valid tree for count=8', () => {
    const tree = generateServiceTree(8);
    expect(tree.services).toHaveLength(8);
    expect(tree.layers).toBe(4);
  });

  it('generates a valid tree for count=20', () => {
    const tree = generateServiceTree(20);
    expect(tree.services).toHaveLength(20);
    expect(tree.layers).toBe(4);
  });

  it('produces deterministic output', () => {
    const tree1 = generateServiceTree(8);
    const tree2 = generateServiceTree(8);
    expect(tree1).toEqual(tree2);
  });

  it('layer 0 services have no dependencies', () => {
    const tree = generateServiceTree(8);
    const layer0 = tree.services.filter(s => s.layer === 0);
    expect(layer0.length).toBeGreaterThan(0);
    for (const s of layer0) {
      expect(s.dependencies).toEqual([]);
    }
  });

  it('no service depends on itself', () => {
    const tree = generateServiceTree(8);
    for (const s of tree.services) {
      expect(s.dependencies).not.toContain(s.key);
    }
  });

  it('no cycles exist in the dependency graph', () => {
    const tree = generateServiceTree(8);
    const depMap = new Map(tree.services.map(s => [s.key, s.dependencies]));

    function hasCycle(key: string, visited: Set<string>, path: Set<string>): boolean {
      if (path.has(key)) return true;
      if (visited.has(key)) return false;
      visited.add(key);
      path.add(key);
      for (const dep of depMap.get(key) || []) {
        if (hasCycle(dep, visited, path)) return true;
      }
      path.delete(key);
      return false;
    }

    const visited = new Set<string>();
    for (const s of tree.services) {
      expect(hasCycle(s.key, visited, new Set())).toBe(false);
    }
  });

  it('dependencies only reference services from lower layers', () => {
    const tree = generateServiceTree(8);
    const layerMap = new Map(tree.services.map(s => [s.key, s.layer]));

    for (const s of tree.services) {
      for (const dep of s.dependencies) {
        const depLayer = layerMap.get(dep);
        expect(depLayer).toBeDefined();
        expect(depLayer!).toBeLessThan(s.layer);
      }
    }
  });

  it('non-layer-0 services have at least one dependency from layer N-1', () => {
    const tree = generateServiceTree(8);
    const layerMap = new Map(tree.services.map(s => [s.key, s.layer]));

    for (const s of tree.services) {
      if (s.layer === 0) continue;
      const depLayers = s.dependencies.map(d => layerMap.get(d)!);
      expect(depLayers).toContain(s.layer - 1);
    }
  });

  it('all keys are valid kebab-case', () => {
    const tree = generateServiceTree(20);
    for (const s of tree.services) {
      expect(s.key).toMatch(/^[a-z][a-z0-9-]*[a-z0-9]$/);
    }
  });

  it('all keys are unique', () => {
    const tree = generateServiceTree(20);
    const keys = tree.services.map(s => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('each service has a non-empty name and description', () => {
    const tree = generateServiceTree(8);
    for (const s of tree.services) {
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
    }
  });

  it('services have valid category matching their layer', () => {
    const categories = ['data', 'domain', 'api', 'gateway'];
    const tree = generateServiceTree(8);
    for (const s of tree.services) {
      expect(s.category).toBe(categories[s.layer]);
    }
  });

  it('every non-top-layer service is depended on by at least one higher-layer service', () => {
    for (const count of [4, 8, 12, 16, 20]) {
      const tree = generateServiceTree(count);
      const depTargets = new Set<string>();
      for (const s of tree.services) {
        for (const d of s.dependencies) depTargets.add(d);
      }
      for (const s of tree.services) {
        if (s.layer < tree.layers - 1) {
          expect(depTargets.has(s.key)).toBe(true);
        }
      }
    }
  });

  it('handles count needing numeric suffixes', () => {
    const tree = generateServiceTree(80);
    // With 80 services across 4 layers, some layers exceed the name pool (12-18) and need suffixes
    const keys = tree.services.map(s => s.key);
    const hasSuffix = keys.some(k => /-\d+$/.test(k));
    expect(hasSuffix).toBe(true);
    // All keys should still be unique
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('all services have unique names and descriptions up to pool size', () => {
    // With expanded pools (12-18 per layer), 40 services should have no duplicates
    const tree = generateServiceTree(40);
    const names = tree.services.map(s => s.name);
    const descriptions = tree.services.map(s => s.description);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });
});
