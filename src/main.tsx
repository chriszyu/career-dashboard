import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import context from '../fixtures/product-design/context.json'
import records from '../fixtures/product-design/records.json'
import { App } from './App'
import { parseWorkspace } from './data'
import type { Records, Workspace } from './data'
import type { SyncState, WorkspaceActions } from './WorkspaceDialog'
import {
  createStarterWorkspace,
  ensureDirectoryPermission,
  initializeFolderWorkspace,
  makeWorkspaceId,
  parseWorkspacePayload,
  pickLocalDirectory,
  readFolderStamps,
  readFolderWorkspace,
  triggerJsonDownload,
  workspaceStore,
  writeFolderRecords,
} from './workspace-io'
import type { DirectoryHandleLike, FolderStamps, SavedFolderHandle, WorkspaceSource } from './workspace-io'
import './style.css'

declare const __LOCAL_WORKSPACE__: boolean

const root = createRoot(document.getElementById('root')!)

function WorkspaceHost({ demoWorkspace }: { demoWorkspace: Workspace }) {
  const [workspace, setWorkspace] = useState<Workspace>(demoWorkspace)
  const [source, setSource] = useState<WorkspaceSource>({ kind: 'demo' })
  const [loadVersion, setLoadVersion] = useState(0)
  const [syncState, setSyncState] = useState<SyncState>({ kind: 'idle' })
  const [pendingReconnect, setPendingReconnect] = useState<SavedFolderHandle | null>(null)
  const stampsRef = useRef<FolderStamps>({ contextModified: 0, recordsModified: 0 })
  const importedUpdatedAtRef = useRef('')
  const liveRecordsRef = useRef<Records>(demoWorkspace.records)
  const sourceRef = useRef(source)
  const syncRef = useRef(syncState)
  sourceRef.current = source

  function updateSync(next: SyncState) {
    syncRef.current = next
    setSyncState(next)
  }

  function activate(nextWorkspace: Workspace, nextSource: WorkspaceSource, importedUpdatedAt?: string) {
    if (nextSource.kind === 'folder') stampsRef.current = nextSource.stamps
    if (nextSource.kind === 'imported' && importedUpdatedAt !== undefined) {
      importedUpdatedAtRef.current = importedUpdatedAt
    } else if (nextSource.kind !== 'imported') {
      importedUpdatedAtRef.current = ''
    }
    liveRecordsRef.current = nextWorkspace.records
    setWorkspace(nextWorkspace)
    setSource(nextSource)
    updateSync({ kind: 'idle' })
    setPendingReconnect(null)
    setLoadVersion((version) => version + 1)
  }

  useEffect(() => {
    let active = true
    async function restore() {
      const activeKind = workspaceStore.getActiveKind()
      if (!active || activeKind === 'demo') return

      if (activeKind === 'imported') {
        const saved = await workspaceStore.getImported()
        if (!active || !saved) return
        try {
          const parsed = parseWorkspace(saved.context, saved.records)
          activate(parsed, { kind: 'imported', name: saved.name, workspaceId: saved.workspaceId }, saved.updatedAt)
        } catch {
          workspaceStore.setActiveKind('demo')
        }
        return
      }

      if (activeKind === 'folder') {
        const saved = await workspaceStore.getFolder()
        if (!active || !saved) return
        try {
          const granted = await ensureDirectoryPermission(saved.handle, false)
          if (!active) return
          if (!granted) {
            setPendingReconnect(saved)
            return
          }
          const loaded = await readFolderWorkspace(saved.handle)
          if (!active) return
          if (loaded.status === 'ok') {
            activate(loaded.workspace, {
              kind: 'folder',
              name: saved.name,
              workspaceId: saved.workspaceId,
              handle: saved.handle,
              stamps: loaded.stamps,
            })
          }
        } catch (error) {
          if (active) {
            setPendingReconnect(saved)
            if (error instanceof Error) updateSync({ kind: 'error', message: error.message })
          }
        }
      }
    }
    void restore()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (source.kind !== 'folder' && source.kind !== 'imported') return

    async function checkExternalChange() {
      if (document.visibilityState === 'hidden') return
      if (syncRef.current.kind === 'saving' || syncRef.current.kind === 'conflict' || syncRef.current.kind === 'error') return

      if (source.kind === 'folder') {
        try {
          const current = await readFolderStamps(source.handle)
          if (current === 'missing') return
          if (
            current.recordsModified > stampsRef.current.recordsModified
            || current.contextModified > stampsRef.current.contextModified
          ) {
            const loaded = await readFolderWorkspace(source.handle)
            if (loaded.status === 'ok') {
              activate(loaded.workspace, {
                kind: 'folder',
                name: source.name,
                workspaceId: source.workspaceId,
                handle: source.handle,
                stamps: loaded.stamps,
              })
            }
          }
        } catch (error) {
          updateSync({
            kind: 'error',
            message: error instanceof Error ? 'Could not reload folder: ' + error.message : 'Could not reload folder.',
          })
        }
        return
      }

      if (source.kind === 'imported') {
        const saved = await workspaceStore.getImported()
        if (!saved || saved.workspaceId !== source.workspaceId) return
        if (saved.updatedAt > importedUpdatedAtRef.current) {
          try {
            const parsed = parseWorkspace(saved.context, saved.records)
            activate(parsed, source, saved.updatedAt)
          } catch (error) {
            updateSync({
              kind: 'error',
              message: error instanceof Error ? 'Could not reload saved workspace: ' + error.message : 'Could not reload saved workspace.',
            })
          }
        }
      }
    }

    window.addEventListener('focus', checkExternalChange)
    document.addEventListener('visibilitychange', checkExternalChange)
    return () => {
      window.removeEventListener('focus', checkExternalChange)
      document.removeEventListener('visibilitychange', checkExternalChange)
    }
  }, [source])

  useEffect(() => {
    if (syncState.kind !== 'saving') return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [syncState.kind])

  async function persistRecords(nextRecords: Records): Promise<'saved' | 'conflict' | 'error'> {
    const current = sourceRef.current
    if (current.kind === 'imported') {
      updateSync({ kind: 'saving' })
      const existing = await workspaceStore.getImported()
      if (
        existing
        && existing.workspaceId === current.workspaceId
        && existing.updatedAt > importedUpdatedAtRef.current
      ) {
        updateSync({
          kind: 'conflict',
          message: 'This workspace was updated in another tab. Reload saved data or keep this tab’s edits.',
        })
        return 'conflict'
      }
      const nextUpdatedAt = new Date().toISOString()
      const ok = await workspaceStore.setImported({
        name: current.name,
        workspaceId: current.workspaceId,
        context: workspace.context,
        records: nextRecords,
        updatedAt: nextUpdatedAt,
      })
      if (ok) importedUpdatedAtRef.current = nextUpdatedAt
      updateSync(ok
        ? { kind: 'saved' }
        : { kind: 'error', message: 'Could not save changes to browser storage. Export JSON to keep your edits.' })
      return ok ? 'saved' : 'error'
    }

    if (current.kind === 'folder') {
      updateSync({ kind: 'saving' })
      try {
        const result = await writeFolderRecords(current.handle, nextRecords, stampsRef.current.recordsModified, false)
        if (result.status === 'conflict') {
          updateSync({
            kind: 'conflict',
            message: 'records.json changed on disk. Reload from disk or keep your browser edits.',
          })
          return 'conflict'
        }
        stampsRef.current = { ...stampsRef.current, recordsModified: result.recordsModified }
        updateSync({ kind: 'saved' })
        return 'saved'
      } catch {
        updateSync({
          kind: 'error',
          message: 'Could not write records.json. Reconnect the folder or export JSON to keep your edits.',
        })
        return 'error'
      }
    }

    return 'saved'
  }

  const actions = useMemo<WorkspaceActions>(() => ({
    source,
    syncState,
    pendingReconnectName: pendingReconnect?.name,

    async onReconnectFolder() {
      if (!pendingReconnect) return
      try {
        const granted = await ensureDirectoryPermission(pendingReconnect.handle, true)
        if (!granted) return
        const loaded = await readFolderWorkspace(pendingReconnect.handle)
        if (loaded.status === 'ok') {
          workspaceStore.setActiveKind('folder')
          activate(loaded.workspace, {
            kind: 'folder',
            name: pendingReconnect.name,
            workspaceId: pendingReconnect.workspaceId,
            handle: pendingReconnect.handle,
            stamps: loaded.stamps,
          })
        } else {
          updateSync({ kind: 'error', message: 'Could not find context.json and records.json in that folder.' })
          setPendingReconnect(null)
        }
      } catch (error) {
        updateSync({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Could not reconnect local folder.',
        })
      }
    },

    onDismissReconnect() {
      setPendingReconnect(null)
      workspaceStore.setActiveKind('demo')
      void workspaceStore.clearFolder()
    },

    async onOpenFolder() {
      let handle: DirectoryHandleLike
      try {
        handle = await pickLocalDirectory()
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'name' in error && (error as { name: string }).name === 'AbortError') {
          return { cancelled: true }
        }
        return { error: error instanceof Error ? error.message : 'Could not open local folder.' }
      }

      try {
        const loaded = await readFolderWorkspace(handle)
        if (loaded.status === 'empty') return { needsInit: handle }
        const workspaceId = makeWorkspaceId('folder', handle.name)
        await workspaceStore.setFolder({ handle, name: handle.name, workspaceId })
        workspaceStore.setActiveKind('folder')
        activate(loaded.workspace, {
          kind: 'folder',
          name: handle.name,
          workspaceId,
          handle,
          stamps: loaded.stamps,
        })
        return {}
      } catch (error) {
        return { error: error instanceof Error ? error.message : 'Could not read local folder.' }
      }
    },

    async onInitializeFolder(handle: DirectoryHandleLike) {
      try {
        const initialized = await initializeFolderWorkspace(handle)
        const workspaceId = makeWorkspaceId('folder', handle.name)
        await workspaceStore.setFolder({ handle, name: handle.name, workspaceId })
        workspaceStore.setActiveKind('folder')
        activate(initialized.workspace, {
          kind: 'folder',
          name: handle.name,
          workspaceId,
          handle,
          stamps: initialized.stamps,
        })
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not initialize folder.'
      }
    },

    async onImportFiles(fileList: FileList | File[]) {
      try {
        const files = await Promise.all(
          Array.from(fileList).map(async (file) => ({ name: file.name, text: await file.text() })),
        )
        const { workspace: parsed, label } = parseWorkspacePayload(files)
        const workspaceId = makeWorkspaceId('imported', label)
        const updatedAt = new Date().toISOString()
        const saved = await workspaceStore.setImported({
          name: label,
          workspaceId,
          context: parsed.context,
          records: parsed.records,
          updatedAt,
        })
        if (saved) workspaceStore.setActiveKind('imported')
        activate(parsed, { kind: 'imported', name: label, workspaceId }, updatedAt)
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not import workspace files.'
      }
    },

    onExportBundle() {
      const slug = source.kind === 'demo' ? 'career-dashboard-demo' : makeWorkspaceId('career', source.kind === 'dev-server' ? 'local' : source.name)
      triggerJsonDownload(slug + '.json', { context: workspace.context, records: liveRecordsRef.current })
    },

    onExportRecords() {
      triggerJsonDownload('records.json', liveRecordsRef.current)
    },

    onDownloadTemplates() {
      triggerJsonDownload('career-workspace-starter.json', createStarterWorkspace())
    },

    async onReloadFolder() {
      if (source.kind === 'imported') {
        const saved = await workspaceStore.getImported()
        if (!saved) return 'No saved workspace found in this browser.'
        try {
          activate(parseWorkspace(saved.context, saved.records), source, saved.updatedAt)
          return undefined
        } catch (error) {
          return error instanceof Error ? error.message : 'Could not reload saved workspace.'
        }
      }
      if (source.kind !== 'folder') return undefined
      try {
        const loaded = await readFolderWorkspace(source.handle)
        if (loaded.status === 'empty') return 'context.json and records.json are missing from this folder.'
        activate(loaded.workspace, { ...source, stamps: loaded.stamps })
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not reload folder.'
      }
    },

    async onOverwriteFolder() {
      if (source.kind === 'imported') {
        const nextUpdatedAt = new Date().toISOString()
        const ok = await workspaceStore.setImported({
          name: source.name,
          workspaceId: source.workspaceId,
          context: workspace.context,
          records: liveRecordsRef.current,
          updatedAt: nextUpdatedAt,
        })
        if (!ok) return 'Could not save changes to browser storage.'
        importedUpdatedAtRef.current = nextUpdatedAt
        updateSync({ kind: 'saved' })
        return undefined
      }
      if (source.kind !== 'folder') return undefined
      try {
        const result = await writeFolderRecords(source.handle, liveRecordsRef.current, stampsRef.current.recordsModified, true)
        if (result.status === 'saved') {
          stampsRef.current = { ...stampsRef.current, recordsModified: result.recordsModified }
          updateSync({ kind: 'saved' })
        }
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not save to records.json.'
      }
    },

    async onSwitchToDemo() {
      workspaceStore.setActiveKind('demo')
      await Promise.all([workspaceStore.clearImported(), workspaceStore.clearFolder()])
      activate(demoWorkspace, { kind: 'demo' })
    },
  }), [demoWorkspace, pendingReconnect, source, syncState, workspace])

  const workspaceId = source.kind === 'demo' ? undefined : source.workspaceId
  const directPersist = source.kind === 'folder' || source.kind === 'imported'

  return (
    <App
      key={(workspaceId ?? 'demo') + ':' + loadVersion}
      workspace={workspace}
      workspaceId={workspaceId}
      workspaceActions={actions}
      onPersistRecords={directPersist ? persistRecords : undefined}
      liveRecordsRef={liveRecordsRef}
    />
  )
}

async function start() {
  try {
    if (__LOCAL_WORKSPACE__) {
      root.render(<main className="loading"><p role="status">Loading local workspace…</p></main>)
      const response = await fetch('/__career_workspace')
      const input = await response.json()
      if (!response.ok) throw new Error(input.error)
      root.render(<App workspace={parseWorkspace(input.context, input.records)} workspaceId={input.workspaceId} />)
      return
    }
    root.render(<WorkspaceHost demoWorkspace={parseWorkspace(context, records)} />)
  } catch (error) {
    root.render(
      <main className="loading">
        <h1>Workspace could not open</h1>
        <p role="alert">{error instanceof Error ? error.message : 'The workspace is unavailable.'}</p>
        <button type="button" className="button secondary" onClick={() => location.reload()}>Try again</button>
      </main>,
    )
  }
}

void start()
