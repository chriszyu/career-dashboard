import { useEffect, useRef, useState } from 'react'
import { editsSchema, emptyEdits } from './data'
import type { Edits } from './data'

function loadEdits(key: string): Edits | undefined {
  try {
    const stored = localStorage.getItem(key)
    if (stored) {
      const parsed = editsSchema.safeParse(JSON.parse(stored))
      if (parsed.success) return parsed.data
    }
  } catch {
    return undefined
  }
}

function writeEdits(key: string, edits: Edits) {
  try {
    localStorage.setItem(key, JSON.stringify(edits))
    return true
  } catch {
    return false
  }
}

function serializeEdit(key: string, action: () => void) {
  if (navigator.locks) {
    void navigator.locks.request(key, action)
  } else {
    action()
  }
}

export function useWorkspaceEdits(key: string) {
  const [edits, setEdits] = useState(() => loadEdits(key) ?? emptyEdits())
  const [storageAvailable, setStorageAvailable] = useState(true)
  const latest = useRef(edits)

  function accept(next: Edits) {
    latest.current = next
    setEdits(next)
  }

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) accept(loadEdits(key) ?? emptyEdits())
    }

    window.addEventListener('storage', sync)
    serializeEdit(key, () => {
      const stored = loadEdits(key)
      if (stored) accept(stored)
      else setStorageAvailable(writeEdits(key, latest.current))
    })

    return () => window.removeEventListener('storage', sync)
  }, [key])

  function commit(update: (previous: Edits) => Edits) {
    serializeEdit(key, () => {
      const previous = loadEdits(key) ?? latest.current
      const next = update(previous)
      setStorageAvailable(writeEdits(key, next))
      accept(next)
    })
  }

  return { edits, storageAvailable, commit }
}
