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
  const liveRecordsRef = useRef<Records>(demoWorkspace.records)
  const sourceRef = useRef(source)
  const syncRef = useRef(syncState)
  sourceRef.current = source
  syncRef.current = syncState

  function activate(nextWorkspace: Workspace, nextSource: WorkspaceSource) {
    if (nextSource.kind === 'folder') stampsRef.current = nextSource.stamps
    liveRecordsRef.current = nextWorkspace.records
    setWorkspace(nextWorkspace)
    setSource(nextSource)
    setSyncState({ kind: 'idle' })
    setPendingReconnect(null)
    setLoadVersion((version) => version + 1)
  }

  useEffect(() => {
    let active = true
    async function restore() {
      const activeKind = await workspaceStore.getActiveKind()
      if (!active || !activeKind || activeKind === 'demo') return

      if (activeKind === 'imported') {
        const saved = await workspaceStore.getImported()
        if (!active || !saved) return
        try {
          const parsed = parseWorkspace(saved.context, saved.records)
          activate(parsed, { kind: 'imported', name: saved.name, workspaceId: saved.workspaceId })
        } catch {
          await workspaceStore.setActiveKind('demo')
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
        } catch {
          if (active) setPendingReconnect(saved)
        }
      }
    }
    void restore()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (source.kind !== 'folder') return
    const handle = source.handle
    const folderName = source.name
    const folderId = source.workspaceId

    async function checkExternalChange() {
      if (document.visibilityState === 'hidden') return
      if (syncRef.current.kind === 'saving' || syncRef.current.kind === 'conflict') return
      try {
        const current = await readFolderStamps(handle)
        if (current === 'missing') return
        if (
          current.recordsModified > stampsRef.current.recordsModified
          || current.contextModified > stampsRef.current.contextModified
        ) {
          const loaded = await readFolderWorkspace(handle)
          if (loaded.status === 'ok') {
            activate(loaded.workspace, {
              kind: 'folder',
              name: folderName,
              workspaceId: folderId,
              handle,
              stamps: loaded.stamps,
            })
          }
        }
      } catch (error) {
        setSyncState({
          kind: 'error',
          message: error instanceof Error ? 'Could not reload folder: ' + error.message : 'Could not reload folder.',
        })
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
      setSyncState({ kind: 'saving' })
      const ok = await workspaceStore.setImported({
        name: current.name,
        workspaceId: current.workspaceId,
        context: workspace.context,
        records: nextRecords,
        updatedAt: new Date().toISOString(),
      })
      setSyncState(ok
        ? { kind: 'saved' }
        : { kind: 'error', message: 'Could not save changes to browser storage. Export JSON to keep your edits.' })
      return ok ? 'saved' : 'error'
    }

    if (current.kind === 'folder') {
      setSyncState({ kind: 'saving' })
      try {
        const result = await writeFolderRecords(current.handle, nextRecords, stampsRef.current.recordsModified, false)
        if (result.status === 'conflict') {
          setSyncState({
            kind: 'conflict',
            message: 'records.json changed on disk. Reload from disk or keep your browser edits.',
          })
          return 'conflict'
        }
        stampsRef.current = { ...stampsRef.current, recordsModified: result.recordsModified }
        setSyncState({ kind: 'saved' })
        return 'saved'
      } catch {
        setSyncState({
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
          await workspaceStore.setActiveKind('folder')
          activate(loaded.workspace, {
            kind: 'folder',
            name: pendingReconnect.name,
            workspaceId: pendingReconnect.workspaceId,
            handle: pendingReconnect.handle,
            stamps: loaded.stamps,
          })
        } else {
          setSyncState({ kind: 'error', message: 'Could not find context.json and records.json in that folder.' })
          setPendingReconnect(null)
        }
      } catch (error) {
        setSyncState({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Could not reconnect local folder.',
        })
      }
    },

    onDismissReconnect() {
      setPendingReconnect(null)
      void workspaceStore.setActiveKind('demo')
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
        if (loaded.status === 'missing') return { needsInit: handle }
        const workspaceId = makeWorkspaceId('folder', handle.name)
        await workspaceStore.setFolder({ handle, name: handle.name, workspaceId })
        await workspaceStore.setActiveKind('folder')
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
        await workspaceStore.setActiveKind('folder')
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
        const saved = await workspaceStore.setImported({
          name: label,
          workspaceId,
          context: parsed.context,
          records: parsed.records,
          updatedAt: new Date().toISOString(),
        })
        if (saved) await workspaceStore.setActiveKind('imported')
        activate(parsed, { kind: 'imported', name: label, workspaceId })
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
      if (source.kind !== 'folder') return undefined
      try {
        const loaded = await readFolderWorkspace(source.handle)
        if (loaded.status === 'missing') return 'context.json or records.json is missing from this folder.'
        activate(loaded.workspace, { ...source, stamps: loaded.stamps })
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not reload folder.'
      }
    },

    async onOverwriteFolder() {
      if (source.kind !== 'folder') return undefined
      try {
        const result = await writeFolderRecords(source.handle, liveRecordsRef.current, stampsRef.current.recordsModified, true)
        if (result.status === 'saved') {
          stampsRef.current = { ...stampsRef.current, recordsModified: result.recordsModified }
          setSyncState({ kind: 'saved' })
        }
        return undefined
      } catch (error) {
        return error instanceof Error ? error.message : 'Could not save to records.json.'
      }
    },

    async onSwitchToDemo() {
      await workspaceStore.setActiveKind('demo')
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
