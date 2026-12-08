import { createHash } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createServer } from 'vite'

async function start() {
  const { values } = parseArgs({
    options: { workspace: { type: 'string' }, port: { type: 'string' } },
  })
  if (!values.workspace) {
    throw new Error('Use npm run dev:local -- --workspace /path/to/your/workspace')
  }

  const root = await realpath(fileURLToPath(new URL('..', import.meta.url)))
  const workspace = await realpath(resolve(values.workspace))
  const location = relative(root, workspace)
  if (!isAbsolute(location) && location !== '..' && !location.startsWith('..' + sep)) {
    throw new Error('Choose a workspace folder outside the repository.')
  }

  const port = values.port ? Number(values.port) : 5174
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Choose a valid port.')

  const workspaceId = createHash('sha256').update(workspace).digest('hex').slice(0, 24)
  const server = await createServer({
    root,
    define: { __LOCAL_WORKSPACE__: 'true' },
    server: { host: '127.0.0.1', port, strictPort: true, cors: false },
    plugins: [{
      name: 'career-dashboard-local-workspace',
      configureServer(vite) {
        vite.middlewares.use('/__career_workspace', async (request, response) => {
          if (request.method !== 'GET') {
            response.writeHead(405, { allow: 'GET' }).end()
            return
          }
          response.setHeader('Cache-Control', 'no-store')
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          try {
            const [context, records] = await Promise.all(
              ['context.json', 'records.json'].map(async (filename) => {
                try {
                  return JSON.parse(await readFile(resolve(workspace, filename), 'utf8'))
                } catch {
                  throw new Error('Could not read ' + filename + '. Check that it exists and contains valid JSON.')
                }
              }),
            )
            response.end(JSON.stringify({ workspaceId, context, records }))
          } catch (error) {
            response.statusCode = 422
            response.end(JSON.stringify({ error: error.message }))
          }
        })
      },
    }],
  })

  await server.listen()
  server.printUrls()
}

start().catch((error) => {
  process.stderr.write(error.message + '\n')
  process.exitCode = 1
})
