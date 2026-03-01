import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'

interface FailureControlsProps {
  team: string
  serviceKey: string
}

export function FailureControls({ team, serviceKey }: FailureControlsProps) {
  const [cascade, setCascade] = useState(false)
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () => api.insertFailure(team, serviceKey, cascade),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['health'] })
      if (data.affected.length > 0) {
        for (const key of data.affected) {
          qc.invalidateQueries({ queryKey: ['health', team, key] })
        }
      }
    },
  })

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
      <h4 className="text-sm font-medium text-white mb-3">Failure Simulation</h4>
      <div className="flex items-center gap-4">
        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="px-4 py-2 text-sm bg-red-600 hover:bg-red-500 text-white rounded-md transition-colors disabled:opacity-50"
        >
          {mutation.isPending ? 'Toggling...' : 'Toggle Failure'}
        </button>
        <label className="flex items-center gap-2 text-sm text-gray-400">
          <input
            type="checkbox"
            checked={cascade}
            onChange={(e) => setCascade(e.target.checked)}
            className="rounded border-gray-700 bg-gray-800"
          />
          Cascade to dependants
        </label>
      </div>
      {mutation.data && (
        <div className="mt-3 text-xs text-gray-500">
          <p>
            Failure: <span className={mutation.data.failureInserted ? 'text-red-400' : 'text-green-400'}>
              {mutation.data.failureInserted ? 'inserted' : 'cleared'}
            </span>
          </p>
          {mutation.data.affected.length > 1 && (
            <p>Affected: {mutation.data.affected.join(', ')}</p>
          )}
        </div>
      )}
    </div>
  )
}
