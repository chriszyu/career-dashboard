import { useEffect, useRef, useState } from 'react'
import { Download, FolderOpen, RefreshCw, RotateCcw, Upload, X } from 'lucide-react'
import { supportsFolderPicker } from './workspace-io'
import type { DirectoryHandleLike, WorkspaceSource } from './workspace-io'

export type SyncState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'conflict'; message: string }
  | { kind: 'error'; message: string }

export interface WorkspaceActions {
  source: WorkspaceSource
  syncState: SyncState
  pendingReconnectName?: string
  onReconnectFolder: () => Promise<void>
  onDismissReconnect: () => void
  onOpenFolder: () => Promise<{ needsInit?: DirectoryHandleLike; cancelled?: boolean; error?: string }>
  onInitializeFolder: (handle: DirectoryHandleLike) => Promise<string | undefined>
  onImportFiles: (files: FileList | File[]) => Promise<string | undefined>
  onExportBundle: () => void
  onExportRecords: () => void
  onDownloadTemplates: () => void
  onReloadFolder: () => Promise<string | undefined>
  onOverwriteFolder: () => Promise<string | undefined>
  onSwitchToDemo: () => Promise<void>
}

export function WorkspaceDialog({ actions, onClose }: {
  actions: WorkspaceActions
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [emptyFolder, setEmptyFolder] = useState<DirectoryHandleLike | null>(null)
  const folderSupported = supportsFolderPicker()
  const { source, syncState } = actions

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  function close() {
    dialog.current?.close()
    onClose()
  }

  async function openFolder() {
    setBusy(true)
    setError('')
    setEmptyFolder(null)
    try {
      const result = await actions.onOpenFolder()
      if (result.cancelled) return
      if (result.needsInit) {
        setEmptyFolder(result.needsInit)
      } else if (result.error) {
        setError(result.error)
      } else {
        close()
      }
    } finally {
      setBusy(false)
    }
  }

  async function initFolder() {
    if (!emptyFolder) return
    setBusy(true)
    setError('')
    try {
      const err = await actions.onInitializeFolder(emptyFolder)
      if (err) setError(err)
      else close()
    } finally {
      setBusy(false)
    }
  }

  async function handleFileChange(files: FileList | null) {
    if (!files || files.length === 0) return
    setBusy(true)
    setError('')
    setEmptyFolder(null)
    try {
      const err = await actions.onImportFiles(files)
      if (err) setError(err)
      else close()
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function reloadFolder() {
    setBusy(true)
    setError('')
    try {
      const err = await actions.onReloadFolder()
      if (err) setError(err)
      else close()
    } finally {
      setBusy(false)
    }
  }

  async function overwriteFolder() {
    setBusy(true)
    setError('')
    try {
      const err = await actions.onOverwriteFolder()
      if (err) setError(err)
      else close()
    } finally {
      setBusy(false)
    }
  }

  async function switchToDemo() {
    setBusy(true)
    setError('')
    try {
      await actions.onSwitchToDemo()
      close()
    } finally {
      setBusy(false)
    }
  }

  const activeTitle = source.kind === 'demo'
    ? 'Fictional demo'
    : source.kind === 'folder'
      ? 'Local folder · ' + source.name
      : source.kind === 'imported'
        ? 'Imported · ' + source.name
        : 'Local dev server'

  const activeDescription = source.kind === 'demo'
    ? 'Sample Product Design data bundled with the app. Connect a local folder or import JSON to use your own private records—data never leaves your device.'
    : source.kind === 'folder'
      ? 'Reading context.json and records.json directly from your computer. Edits save back to records.json automatically.'
      : source.kind === 'imported'
        ? 'Stored privately in this browser’s IndexedDB. Export JSON anytime to back up or sync with a local folder.'
        : 'Serving files from the local development server.'

  return (
    <dialog
      ref={dialog}
      className="editor workspace-dialog"
      aria-labelledby="workspace-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <div className="editor-header">
        <div>
          <h2 id="workspace-dialog-title">Workspace</h2>
          <p>{activeTitle}</p>
        </div>
        <button className="icon-button" aria-label="Close dialog" type="button" onClick={close}>
          <X size={20} />
        </button>
      </div>

      <p className="workspace-summary">{activeDescription}</p>

      {syncState.kind === 'conflict' && (
        <div className="workspace-alert" role="alert">
          <p>{syncState.message}</p>
          <div className="workspace-action-row">
            <button className="button primary" type="button" disabled={busy} onClick={reloadFolder}>
              <RefreshCw size={15} aria-hidden="true" />{source.kind === 'folder' ? 'Reload from disk' : 'Reload saved data'}
            </button>
            <button className="button secondary" type="button" disabled={busy} onClick={overwriteFolder}>
              Keep browser edits
            </button>
          </div>
        </div>
      )}

      {syncState.kind === 'error' && (
        <div className="workspace-alert" role="alert">
          <p>{syncState.message}</p>
        </div>
      )}

      {emptyFolder && (
        <div className="workspace-callout" role="status">
          <p><strong>{emptyFolder.name}</strong> does not contain <code>context.json</code> and <code>records.json</code> yet.</p>
          <div className="workspace-action-row">
            <button className="button primary" type="button" disabled={busy} onClick={initFolder}>
              Initialize blank workspace
            </button>
            <button className="button secondary" type="button" disabled={busy} onClick={() => setEmptyFolder(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p className="field-error" role="alert">{error}</p>}

      <div className="workspace-section">
        <h3>Use your own local data</h3>
        <div className="workspace-action-grid">
          {folderSupported && (
            <button className="button primary" type="button" disabled={busy} onClick={openFolder} autoFocus>
              <FolderOpen size={16} aria-hidden="true" />Open local folder
            </button>
          )}
          <button
            className={folderSupported ? 'button secondary' : 'button primary'}
            type="button"
            disabled={busy}
            autoFocus={!folderSupported}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />Import JSON
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            multiple
            className="sr-only"
            aria-label="Import workspace JSON files"
            onChange={(event) => void handleFileChange(event.target.files)}
          />
        </div>
        <p className="workspace-hint">
          {folderSupported
            ? 'Pick a folder containing context.json and records.json (or an empty folder to start fresh), or import a single workspace JSON bundle.'
            : 'Select an exported workspace bundle (.json) or choose both context.json and records.json together.'}
        </p>
      </div>

      <div className="workspace-section">
        <h3>Export &amp; templates</h3>
        <div className="workspace-action-row">
          <button className="button secondary" type="button" disabled={busy} onClick={actions.onExportBundle}>
            <Download size={15} aria-hidden="true" />Export workspace
          </button>
          <button className="button secondary" type="button" disabled={busy} onClick={actions.onExportRecords}>
            <Download size={15} aria-hidden="true" />Export records.json
          </button>
          <button className="button secondary" type="button" disabled={busy} onClick={actions.onDownloadTemplates}>
            <Download size={15} aria-hidden="true" />Blank template
          </button>
        </div>
      </div>

      <footer>
        {source.kind === 'folder' && (
          <button className="button secondary" type="button" disabled={busy} onClick={reloadFolder}>
            <RefreshCw size={15} aria-hidden="true" />Reload folder
          </button>
        )}
        {source.kind !== 'demo' && source.kind !== 'dev-server' && (
          <button className="button secondary" type="button" disabled={busy} onClick={switchToDemo}>
            <RotateCcw size={15} aria-hidden="true" />Return to demo
          </button>
        )}
        <button className="button secondary" type="button" onClick={close}>Done</button>
      </footer>
    </dialog>
  )
}
