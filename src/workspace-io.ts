import { applyEdits, defaultCompanyRubric, parseWorkspace, recordsSchema, today } from './data'
import type { CareerContext, Edits, Records, Workspace } from './data'

export interface DirectoryHandleLike {
  readonly name: string
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>
  queryPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>
}

interface FileHandleLike {
  getFile(): Promise<File>
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>
}

export interface FolderStamps {
  contextModified: number
  recordsModified: number
}

export type WorkspaceSource =
  | { kind: 'demo' }
  | { kind: 'dev-server'; workspaceId: string }
  | { kind: 'folder'; name: string; workspaceId: string; handle: DirectoryHandleLike; stamps: FolderStamps }
  | { kind: 'imported'; name: string; workspaceId: string }

export interface SavedFolderHandle {
  handle: DirectoryHandleLike
  name: string
  workspaceId: string
}

interface ImportedWorkspaceRecord {
  name: string
  workspaceId: string
  context: CareerContext
  records: Records
  updatedAt: string
}

interface WorkspaceBundle {
  context: unknown
  records: unknown
}

const DB_NAME = 'career-dashboard-workspaces'
const DB_VERSION = 1
const STORE_NAME = 'kv'
const KEY_FOLDER = 'folder-handle'
const KEY_IMPORTED = 'imported-workspace'

export function supportsFolderPicker(): boolean {
  return typeof window !== 'undefined'
    && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
}

export async function pickLocalDirectory(): Promise<DirectoryHandleLike> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>
  }).showDirectoryPicker
  if (!picker) throw new Error('This browser does not support direct folder access. Use Import JSON instead.')
  return picker({ id: 'career-dashboard-workspace', mode: 'readwrite' })
}

export function createStarterWorkspace(anchorDate = today()): { context: CareerContext; records: Records } {
  const context: CareerContext = {
    discipline: 'Your Field',
    profileName: 'Your Name',
    targetRoles: ['Target Role'],
    evaluationCriteria: [],
    companyRubric: defaultCompanyRubric,
    stages: [
      { id: 'lead', label: 'Lead', group: 'lead' },
      { id: 'applied', label: 'Applied', group: 'active' },
      { id: 'interview', label: 'Interviewing', group: 'active' },
      { id: 'offer', label: 'Offer', group: 'active' },
      { id: 'closed', label: 'Closed', group: 'closed' },
    ],
    interviewGates: [
      { id: 'review', label: 'Application review' },
      { id: 'recruiter', label: 'Recruiter screen' },
      { id: 'manager', label: 'Hiring manager' },
      { id: 'final', label: 'Final round' },
    ],
  }
  const records: Records = {
    anchorDate,
    companies: [],
    people: [],
    opportunities: [],
    applications: [],
    interviews: [],
    interactions: [],
    followUps: [],
    planWindows: [],
  }
  return { context, records }
}

export function materializeRecords(workspace: Workspace, edits: Edits): Records {
  return recordsSchema.parse(applyEdits(workspace, edits, false))
}

export function parseWorkspacePayload(files: { name: string; text: string }[]): {
  workspace: Workspace
  label: string
} {
  if (files.length === 0) throw new Error('Select a workspace JSON bundle, or both context.json and records.json.')

  if (files.length === 1) {
    let parsed: unknown
    try {
      parsed = JSON.parse(files[0].text)
    } catch {
      throw new Error('Could not parse ' + files[0].name + '. Check that it contains valid JSON.')
    }
    if (isWorkspaceBundle(parsed)) {
      return {
        workspace: parseWorkspace(parsed.context, parsed.records),
        label: files[0].name.replace(/\.json$/i, ''),
      }
    }
    throw new Error('Select a single bundle containing both "context" and "records", or select context.json and records.json together.')
  }

  let rawContext: unknown
  let rawRecords: unknown
  for (const file of files) {
    let parsed: unknown
    try {
      parsed = JSON.parse(file.text)
    } catch {
      throw new Error('Could not parse ' + file.name + '. Check that it contains valid JSON.')
    }
    const lower = file.name.toLowerCase()
    if (lower === 'context.json' || (isPlainObject(parsed) && 'discipline' in parsed && 'stages' in parsed)) {
      rawContext = parsed
    } else if (lower === 'records.json' || (isPlainObject(parsed) && 'anchorDate' in parsed && 'companies' in parsed)) {
      rawRecords = parsed
    }
  }
  if (!rawContext || !rawRecords) {
    throw new Error('Select both context.json and records.json, or a single exported workspace bundle.')
  }
  return {
    workspace: parseWorkspace(rawContext, rawRecords),
    label: 'Imported workspace',
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWorkspaceBundle(value: unknown): value is WorkspaceBundle {
  return isPlainObject(value) && 'context' in value && 'records' in value
}

async function getFileIfExists(handle: DirectoryHandleLike, name: string): Promise<File | undefined> {
  try {
    const fileHandle = await handle.getFileHandle(name)
    return await fileHandle.getFile()
  } catch (error) {
    if (isNotFoundError(error)) return undefined
    throw error
  }
}

export async function readFolderStamps(handle: DirectoryHandleLike): Promise<FolderStamps | 'missing'> {
  const [contextFile, recordsFile] = await Promise.all([
    getFileIfExists(handle, 'context.json'),
    getFileIfExists(handle, 'records.json'),
  ])
  if (!contextFile || !recordsFile) return 'missing'
  return { contextModified: contextFile.lastModified, recordsModified: recordsFile.lastModified }
}

export async function readFolderWorkspace(handle: DirectoryHandleLike): Promise<
  | { status: 'ok'; workspace: Workspace; stamps: FolderStamps }
  | { status: 'empty' }
> {
  const [contextFile, recordsFile] = await Promise.all([
    getFileIfExists(handle, 'context.json'),
    getFileIfExists(handle, 'records.json'),
  ])
  if (!contextFile && !recordsFile) return { status: 'empty' }
  if (!contextFile) {
    throw new Error('context.json is missing from this folder. Add context.json so existing records.json is not overwritten.')
  }
  if (!recordsFile) {
    throw new Error('records.json is missing from this folder. Add records.json so existing context.json is not overwritten.')
  }

  let rawContext: unknown
  let rawRecords: unknown
  try {
    rawContext = JSON.parse(await contextFile.text())
  } catch {
    throw new Error('Could not parse context.json. Check that it contains valid JSON.')
  }
  try {
    rawRecords = JSON.parse(await recordsFile.text())
  } catch {
    throw new Error('Could not parse records.json. Check that it contains valid JSON.')
  }

  return {
    status: 'ok',
    workspace: parseWorkspace(rawContext, rawRecords),
    stamps: { contextModified: contextFile.lastModified, recordsModified: recordsFile.lastModified },
  }
}

export async function initializeFolderWorkspace(handle: DirectoryHandleLike): Promise<{
  workspace: Workspace
  stamps: FolderStamps
}> {
  const [existingContext, existingRecords] = await Promise.all([
    getFileIfExists(handle, 'context.json'),
    getFileIfExists(handle, 'records.json'),
  ])
  if (existingContext || existingRecords) {
    throw new Error('This folder already contains context.json or records.json. Refusing to overwrite existing workspace files.')
  }

  const starter = createStarterWorkspace()
  const [contextHandle, recordsHandle] = await Promise.all([
    handle.getFileHandle('context.json', { create: true }),
    handle.getFileHandle('records.json', { create: true }),
  ])
  await Promise.all([
    writeJsonFile(contextHandle, starter.context),
    writeJsonFile(recordsHandle, starter.records),
  ])
  const [contextFile, recordsFile] = await Promise.all([contextHandle.getFile(), recordsHandle.getFile()])
  return {
    workspace: parseWorkspace(starter.context, starter.records),
    stamps: { contextModified: contextFile.lastModified, recordsModified: recordsFile.lastModified },
  }
}

export async function writeFolderRecords(
  handle: DirectoryHandleLike,
  records: Records,
  expectedRecordsModified: number,
  force = false,
): Promise<{ status: 'saved'; recordsModified: number } | { status: 'conflict' }> {
  const validated = recordsSchema.parse(records)
  const recordsHandle = await handle.getFileHandle('records.json', { create: true })
  if (!force) {
    const current = await recordsHandle.getFile()
    // Avoid clobbering edits made externally on disk (e.g. by a data-refresh agent).
    if (current.lastModified > expectedRecordsModified) {
      return { status: 'conflict' }
    }
  }
  await writeJsonFile(recordsHandle, validated)
  const updated = await recordsHandle.getFile()
  return { status: 'saved', recordsModified: updated.lastModified }
}

async function writeJsonFile(handle: FileHandleLike, data: unknown) {
  const writable = await handle.createWritable()
  await writable.write(JSON.stringify(data, null, 2) + '\n')
  await writable.close()
}

export async function ensureDirectoryPermission(
  handle: DirectoryHandleLike,
  interactive: boolean,
): Promise<boolean> {
  if (!handle.queryPermission) return true
  const current = await handle.queryPermission({ mode: 'readwrite' })
  if (current === 'granted') return true
  if (!interactive || !handle.requestPermission) return false
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'
}

export function triggerJsonDownload(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function makeWorkspaceId(prefix: string, name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'local'
  return prefix + '-' + slug.slice(0, 28)
}

function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && (error as { name: string }).name === 'NotFoundError'
}

function openWorkspaceDb(): Promise<IDBDatabase | undefined> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(undefined)
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openWorkspaceDb()
  if (!db) return undefined
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(key)
      req.onsuccess = () => resolve(req.result as T | undefined)
      req.onerror = () => resolve(undefined)
      tx.oncomplete = () => db.close()
    } catch {
      db.close()
      resolve(undefined)
    }
  })
}

async function idbSet(key: string, value: unknown): Promise<boolean> {
  const db = await openWorkspaceDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(value, key)
      tx.oncomplete = () => {
        db.close()
        resolve(true)
      }
      tx.onerror = () => {
        db.close()
        resolve(false)
      }
    } catch {
      db.close()
      resolve(false)
    }
  })
}

async function idbDelete(key: string): Promise<void> {
  const db = await openWorkspaceDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(key)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

const MODE_STORAGE_KEY = 'career-dashboard:workspace-mode'

function readModeHint(): 'demo' | 'folder' | 'imported' | undefined {
  try {
    const value = localStorage.getItem(MODE_STORAGE_KEY)
    if (value === 'demo' || value === 'folder' || value === 'imported') return value
  } catch {
    return undefined
  }
  return undefined
}

function writeModeHint(kind: 'demo' | 'folder' | 'imported') {
  try {
    localStorage.setItem(MODE_STORAGE_KEY, kind)
  } catch {
    // Ignore storage quota or private-mode restrictions; IndexedDB remains the fallback.
  }
}

export const workspaceStore = {
  getActiveKind: (): 'demo' | 'folder' | 'imported' => readModeHint() ?? 'demo',
  setActiveKind: (kind: 'demo' | 'folder' | 'imported') => {
    writeModeHint(kind)
  },
  getFolder: () => idbGet<SavedFolderHandle>(KEY_FOLDER),
  setFolder: (entry: SavedFolderHandle) => idbSet(KEY_FOLDER, entry),
  clearFolder: () => idbDelete(KEY_FOLDER),
  getImported: () => idbGet<ImportedWorkspaceRecord>(KEY_IMPORTED),
  setImported: (entry: ImportedWorkspaceRecord) => idbSet(KEY_IMPORTED, entry),
  clearImported: () => idbDelete(KEY_IMPORTED),
}
