import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'

interface AddServiceFormProps {
  team: string
}

export function AddServiceForm({ team }: AddServiceFormProps) {
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () =>
      api.addService(team, {
        key,
        name,
        description: description || `${name} service`,
        health_endpoint: '',
        metrics_endpoint: '',
        poll_interval_ms: 15000,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setKey('')
      setName('')
      setDescription('')
    },
  })

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-gray-400 uppercase">Add Service</h5>
      <input
        type="text"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="Service key"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Service name"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Description (optional)"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <button
        onClick={() => mutation.mutate()}
        disabled={!key || !name || mutation.isPending}
        className="w-full px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
      >
        Add Service
      </button>
      {mutation.error && <p className="text-xs text-red-400">{mutation.error.message}</p>}
    </div>
  )
}
