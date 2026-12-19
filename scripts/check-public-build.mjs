import { readdir, readFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

const distDir = resolve('dist')

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await walk(full))
    else files.push(full)
  }
  return files
}

async function verify() {
  const files = await walk(distDir)
  if (!files.some((file) => basename(file) === 'index.html')) {
    throw new Error('dist/index.html is missing. Run npm run build first.')
  }

  const strayJson = files.filter((file) => file.endsWith('.json'))
  if (strayJson.length > 0) {
    throw new Error('Unexpected JSON files in dist/: ' + strayJson.join(', '))
  }

  let combinedJs = ''
  for (const file of files) {
    if (!/\.(html|js|css)$/.test(file)) continue
    const content = await readFile(file, 'utf8')
    if (content.includes('/__career_workspace')) {
      throw new Error('Local workspace dev endpoint leaked into public build: ' + file)
    }
    if (file.endsWith('.js')) combinedJs += content
  }

  for (const marker of ['Jules Moreno', 'Fieldline Studio']) {
    if (!combinedJs.includes(marker)) {
      throw new Error('Expected fictional fixture marker missing from public build: ' + marker)
    }
  }

  process.stdout.write('Public build verified: ' + files.length + ' files, fictional fixtures only, no local dev endpoint.\n')
}

verify().catch((error) => {
  process.stderr.write(error.message + '\n')
  process.exitCode = 1
})
