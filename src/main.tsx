import { createRoot } from 'react-dom/client'
import context from '../fixtures/product-design/context.json'
import records from '../fixtures/product-design/records.json'
import { App } from './App'
import { parseWorkspace } from './data'
import './style.css'

declare const __LOCAL_WORKSPACE__: boolean

const root = createRoot(document.getElementById('root')!)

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
    root.render(<App workspace={parseWorkspace(context, records)} />)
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
