import express from 'express';
import { loadConfig } from './config';
import { generateServiceTree } from './tree-generator';
import { assignTeams, buildServiceTeamMap } from './team-assigner';
import { createVirtualService, VirtualService } from './virtual-service';
import { buildManifest } from './manifest';
import { ManifestState } from './manifest-state';
import { createManifestRouter } from './manifest-router';
import { startOtlpPusher } from './otlp-pusher';

const config = loadConfig();
const tree = generateServiceTree(config.serviceCount);
const teamTree = assignTeams(tree, config.teamCount);
const serviceTeamMap = buildServiceTeamMap(teamTree);

const app = express();
app.use(express.json());
const allVirtualServices: VirtualService[] = [];

// Create and mount virtual services per team
const serviceRegistry = new Map<string, VirtualService>();

for (const assignment of teamTree.teams) {
  const baseline = buildManifest(assignment, config, serviceTeamMap);
  const manifestState = new ManifestState(baseline);
  const manifestRouter = createManifestRouter(manifestState, {
    team: assignment.team,
    baseUrl: config.baseUrl,
    pollIntervalMs: config.checkIntervalMs,
  });
  app.use(`/${assignment.team}/manifest`, manifestRouter);

  for (const node of assignment.services) {
    const vs = createVirtualService(node, config, assignment.team, serviceTeamMap);
    allVirtualServices.push(vs);
    serviceRegistry.set(node.key, vs);
    app.use(`/${assignment.team}/${node.key}`, vs.router);
  }
}

// Wire up dependants for cascade failure support.
// For each service, register it as a dependant of each of its upstream dependencies.
for (const assignment of teamTree.teams) {
  for (const node of assignment.services) {
    const vs = serviceRegistry.get(node.key)!;
    for (const depKey of node.dependencies) {
      const upstream = serviceRegistry.get(depKey);
      if (upstream) {
        upstream.addDependant(vs);
      }
    }
  }
}

// GET / — root index listing all teams and services
app.get('/', (_req, res) => {
  const teams = teamTree.teams.map(assignment => ({
    team: assignment.team,
    manifest: `/${assignment.team}/manifest`,
    manifest_drift: {
      baseline: `/${assignment.team}/manifest/baseline`,
      overlay: `/${assignment.team}/manifest/overlay`,
      reset: `POST /${assignment.team}/manifest/reset`,
    },
    services: assignment.services.map(node => ({
      key: node.key,
      name: node.name,
      layer: node.layer,
      category: node.category,
      dependencies: node.dependencies,
      routes: {
        check: `/${assignment.team}/${node.key}/check`,
        health: `/${assignment.team}/${node.key}/health`,
        insert_failure: `/${assignment.team}/${node.key}/insert-failure`,
        metrics: `/${assignment.team}/${node.key}/metrics`,
      },
    })),
  }));

  res.json({
    service: 'multi-api',
    serviceCount: config.serviceCount,
    teamCount: teamTree.teams.length,
    layers: teamTree.layers,
    teams,
  });
});

// Start server, then start monitors
app.listen(config.port, () => {
  console.log(
    `multi-api running on port ${config.port} with ${config.serviceCount} virtual services across ${teamTree.teams.length} team(s)`,
  );
  console.log(`Layers: ${teamTree.layers}`);
  for (const assignment of teamTree.teams) {
    console.log(`  Team: ${assignment.team}`);
    for (const node of assignment.services) {
      const deps = node.dependencies.length > 0 ? ` -> [${node.dependencies.join(', ')}]` : '';
      console.log(`    [${node.category}] ${node.key}${deps}`);
    }
  }

  // Start monitors after Express is listening so /check endpoints are reachable
  for (const vs of allVirtualServices) {
    vs.startMonitor();
  }

  // Start OTLP pusher if configured (no-op when env vars are unset)
  startOtlpPusher({ services: allVirtualServices, config });
});

export { app };
