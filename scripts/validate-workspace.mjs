import { readFile, realpath } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { parseWorkspace } from '../src/data.ts'

async function main() {
  const { values, positionals } = parseArgs({
    options: { workspace: { type: 'string' } },
    allowPositionals: true,
  })
  const dir = values.workspace ?? positionals[0]
  if (!dir) {
    throw new Error('Use npm run validate:workspace -- /path/to/your/workspace')
  }

  const workspaceDir = await realpath(resolve(dir))
  const [rawContext, rawRecords] = await Promise.all(
    ['context.json', 'records.json'].map(async (filename) => {
      try {
        return JSON.parse(await readFile(resolve(workspaceDir, filename), 'utf8'))
      } catch {
        throw new Error('Could not read ' + filename + '. Check that it exists and contains valid JSON.')
      }
    }),
  )

  const parsed = parseWorkspace(rawContext, rawRecords)
  process.stdout.write(JSON.stringify({
    valid: true,
    workspace: workspaceDir,
    profileName: parsed.context.profileName,
    discipline: parsed.context.discipline,
    counts: {
      companies: parsed.records.companies.length,
      people: parsed.records.people.length,
      opportunities: parsed.records.opportunities.length,
      applications: parsed.records.applications.length,
      interviews: parsed.records.interviews.length,
      interactions: parsed.records.interactions.length,
      followUps: parsed.records.followUps.length,
      planWindows: parsed.records.planWindows.length,
    },
  }, null, 2) + '\n')
}

main().catch((error) => {
  process.stderr.write(error.message + '\n')
  process.exitCode = 1
})
