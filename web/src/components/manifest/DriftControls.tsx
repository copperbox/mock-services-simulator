import { useState } from 'react'
import type { Manifest } from '../../types/manifest'
import { FieldOverrideForm } from './forms/FieldOverrideForm'
import { AddServiceForm } from './forms/AddServiceForm'
import { AddAssociationForm } from './forms/AddAssociationForm'
import { AddAliasForm } from './forms/AddAliasForm'
import { AddCanonicalOverrideForm } from './forms/AddCanonicalOverrideForm'

interface DriftControlsProps {
  team: string
  manifest: Manifest
}

export function DriftControls({ team, manifest }: DriftControlsProps) {
  const [open, setOpen] = useState(false)
  const serviceKeys = manifest.services.map((s) => s.key)

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-3 text-left text-sm font-medium text-gray-300 hover:text-white flex items-center justify-between transition-colors"
      >
        Drift Mutations
        <span className="text-xs text-gray-500">{open ? 'collapse' : 'expand'}</span>
      </button>
      {open && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4 border-t border-gray-800">
          <FieldOverrideForm team={team} serviceKeys={serviceKeys} />
          <AddServiceForm team={team} />
          <AddAssociationForm team={team} />
          <AddAliasForm team={team} />
          <AddCanonicalOverrideForm team={team} />
        </div>
      )}
    </div>
  )
}
