import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'

interface EditableFieldProps {
  team: string
  serviceKey: string
  field: string
  value: string | number
  label: string
}

export function EditableField({ team, serviceKey, field, value, label }: EditableFieldProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(String(value))
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () => {
      const parsed = field === 'poll_interval_ms' ? Number(draft) : draft
      return api.overrideField(team, serviceKey, field, parsed)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setEditing(false)
    },
  })

  if (editing) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="text-gray-500 w-36 shrink-0">{label}</span>
        <input
          type={field === 'poll_interval_ms' ? 'number' : 'text'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="flex-1 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-sm text-gray-200 focus:border-blue-500 outline-none"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') mutation.mutate()
            if (e.key === 'Escape') { setEditing(false); setDraft(String(value)) }
          }}
        />
        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || draft === String(value)}
          className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
        >
          Save
        </button>
        <button
          onClick={() => { setEditing(false); setDraft(String(value)) }}
          className="px-2 py-1 text-xs text-gray-400 hover:text-gray-200 transition-colors"
        >
          Cancel
        </button>
        {mutation.error && <span className="text-xs text-red-400">{mutation.error.message}</span>}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 text-sm group">
      <span className="text-gray-500 w-36 shrink-0">{label}</span>
      <span className="text-gray-300 truncate">{String(value)}</span>
      <button
        onClick={() => { setDraft(String(value)); setEditing(true) }}
        className="px-2 py-0.5 text-xs text-gray-500 hover:text-blue-400 opacity-0 group-hover:opacity-100 transition-all"
      >
        Edit
      </button>
    </div>
  )
}
