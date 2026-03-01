import type { Manifest } from '../../types/manifest'
import { computeManifestDiff, type ManifestDiffResult, type ItemDiff, type FieldChange } from '../../lib/diff'

interface ManifestDiffProps {
  baseline: Manifest
  current: Manifest
}

function DiffSection<T>({ label, diff, keyFn }: { label: string; diff: ItemDiff<T>; keyFn: (item: T) => string }) {
  const hasChanges = diff.added.length > 0 || diff.removed.length > 0 || diff.changed.length > 0
  if (!hasChanges) return null

  return (
    <div className="mb-4">
      <h4 className="text-sm font-medium text-gray-300 mb-2">{label}</h4>
      {diff.removed.map((item) => (
        <div key={keyFn(item)} className="text-xs bg-red-500/10 border border-red-500/20 rounded px-3 py-1.5 mb-1 text-red-400">
          - {keyFn(item)}
        </div>
      ))}
      {diff.added.map((item) => (
        <div key={keyFn(item)} className="text-xs bg-green-500/10 border border-green-500/20 rounded px-3 py-1.5 mb-1 text-green-400">
          + {keyFn(item)}
        </div>
      ))}
      {diff.changed.map(({ item, changes }) => (
        <div key={keyFn(item)} className="text-xs bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-1.5 mb-1">
          <span className="text-yellow-400">{keyFn(item)}</span>
          {changes.map((c: FieldChange) => (
            <div key={c.field} className="ml-3 text-gray-500">
              {c.field}: <span className="text-red-400 line-through">{JSON.stringify(c.baseline)}</span>{' '}
              <span className="text-green-400">{JSON.stringify(c.current)}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function ManifestDiff({ baseline, current }: ManifestDiffProps) {
  const diff: ManifestDiffResult = computeManifestDiff(baseline, current)

  if (!diff.hasDrift) {
    return <p className="text-sm text-gray-500">No drift detected. Manifest matches baseline.</p>
  }

  return (
    <div>
      <DiffSection label="Services" diff={diff.services} keyFn={(s) => String(s.key)} />
      <DiffSection label="Associations" diff={diff.associations} keyFn={(a) => `${a.service_key}::${a.linked_service_key}`} />
      <DiffSection label="Aliases" diff={diff.aliases} keyFn={(a) => String(a.alias)} />
      <DiffSection label="Canonical Overrides" diff={diff.canonical_overrides} keyFn={(o) => String(o.canonical_name)} />
    </div>
  )
}
