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

export interface ManifestOverlay {
  removedServices: string[];
  addedServices: ManifestService[];
  fieldOverrides: Record<string, Record<string, unknown>>;
  removedAssociations: string[];
  addedAssociations: ManifestAssociation[];
  removedAliases: string[];
  addedAliases: ManifestAlias[];
  removedCanonicalOverrides: string[];
  addedCanonicalOverrides: ManifestCanonicalOverride[];
}
