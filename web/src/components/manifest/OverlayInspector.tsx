import { useState } from 'react'
import type { ManifestOverlay } from '../../types/manifest'

interface OverlayInspectorProps {
  overlay: ManifestOverlay | undefined
  isLoading: boolean
}

export function OverlayInspector({ overlay, isLoading }: OverlayInspectorProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-3 text-left text-sm font-medium text-gray-300 hover:text-white flex items-center justify-between transition-colors"
      >
        Overlay Inspector
        <span className="text-xs text-gray-500">{open ? 'collapse' : 'expand'}</span>
      </button>
      {open && (
        <div className="p-4 border-t border-gray-800">
          {isLoading && <p className="text-sm text-gray-500">Loading...</p>}
          {overlay && (
            <pre className="text-xs text-gray-400 overflow-x-auto whitespace-pre-wrap font-mono bg-gray-950 rounded p-3">
              {JSON.stringify(overlay, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
