import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { contextSchema, recordsSchema } from '../src/data.ts'

const directory = new URL('../docs/schemas/', import.meta.url)
const check = process.argv.includes('--check')
const schemas = [
  ['context', 'Career Dashboard context.json', contextSchema],
  ['records', 'Career Dashboard records.json', recordsSchema],
]
if (!check) await mkdir(directory, { recursive: true })
for (const [name, title, schema] of schemas) {
  const target = new URL(name + '.schema.json', directory)
  const data = z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'input' })
  const content = JSON.stringify({
    ...data,
    title,
    description: 'Generated structural input contract. The workspace validator also checks refinements and cross-file relationships.',
  }, null, 2) + '\n'
  if (check) {
    if (await readFile(target, 'utf8') !== content) {
      throw new Error(fileURLToPath(target) + ' is stale. Run npm run schema:generate.')
    }
  } else {
    await writeFile(target, content)
  }
}
