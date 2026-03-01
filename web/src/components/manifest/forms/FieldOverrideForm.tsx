import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'

const OVERRIDABLE_FIELDS = ['name', 'health_endpoint', 'description', 'metrics_endpoint', 'poll_interval_ms']

interface FieldOverrideFormProps {
  team: string
  serviceKeys: string[]
}

export function FieldOverrideForm({ team, serviceKeys }: FieldOverrideFormProps) {
  const [key, setKey] = useState('')
  const [field, setField] = useState(OVERRIDABLE_FIELDS[0])
  const [value, setValue] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () => {
      const parsed = field === 'poll_interval_ms' ? Number(value) : value
      return api.overrideField(team, key, field, parsed)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setValue('')
    },
  })

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-gray-400 uppercase">Field Override</h5>
      <select value={key} onChange={(e) => setKey(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200">
        <option value="">Select service...</option>
        {serviceKeys.map((k) => <option key={k} value={k}>{k}</option>)}
      </select>
      <select value={field} onChange={(e) => setField(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200">
        {OVERRIDABLE_FIELDS.map((f) => <option key={f} value={f}>{f}</option>)}
      </select>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="New value"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <button
        onClick={() => mutation.mutate()}
        disabled={!key || !value || mutation.isPending}
        className="w-full px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
      >
        Apply Override
      </button>
      {mutation.error && <p className="text-xs text-red-400">{mutation.error.message}</p>}
    </div>
  )
}
