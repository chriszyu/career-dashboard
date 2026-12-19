import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('loads a Customer Success workspace from outside the repository', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The workspace loader is independent of viewport.')
  const context = JSON.parse(await readFile('fixtures/product-design/context.json', 'utf8')) as typeof import('../fixtures/product-design/context.json')
  const records = JSON.parse(await readFile('fixtures/product-design/records.json', 'utf8')) as typeof import('../fixtures/product-design/records.json')
  const workspace = await mkdtemp(join(tmpdir(), 'career-dashboard-workspace-'))
  const origin = 'http://127.0.0.1:4184'
  const contextPath = join(workspace, 'context.json')
  const recordsPath = join(workspace, 'records.json')
  const { companyRubric, ...legacyContext } = context
  const localContext = {
    ...legacyContext,
    profileName: 'Emery Spencer',
    discipline: 'Customer Success',
    targetRoles: ['Customer Success Lead'],
    evaluationCriteria: ['Renewal ownership', 'Portfolio size'],
    stages: context.stages.map((item) => item.id === 'interview' ? { ...item, label: 'Panel conversation and stakeholder interview' } : item),
  }
  await writeFile(contextPath, JSON.stringify(localContext))
  const { marketPulse, ...legacyRecords } = records
  const replacement = {
    ...legacyRecords,
    opportunities: records.opportunities.map((item) => item.id === 'staff-fieldline'
      ? { ...item, title: 'Customer Success Lead' }
      : item.id === 'staff-patch' ? { ...item, deadline: '2020-01-01' } : item),
  }
  await writeFile(recordsPath, JSON.stringify(replacement))
  const server = spawn(process.execPath, ['scripts/dev-local.mjs', '--workspace', workspace, '--port', '4184'], {
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let log = ''
  server.stderr.on('data', (chunk) => { log += String(chunk) })
  const exited = new Promise((resolve) => server.on('close', resolve))

  try {
    await expect.poll(async () => {
      if (server.exitCode !== null) throw new Error(log || 'Workspace server stopped early.')
      return fetch(origin).then((result) => result.ok, () => false)
    }).toBe(true)
    await page.clock.setFixedTime(new Date('2026-12-08T20:00:00Z'))
    await page.goto(origin)
    await expect(page.getByText('Local workspace', { exact: true })).toBeVisible()
    await expect(page.getByText('Emery Spencer · Customer Success', { exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Upcoming interviews' }).getByText('Application deadlines')).toHaveCount(0)
    await page.getByText('Market evidence and method', { exact: true }).click()
    await expect(page.getByRole('region', { name: 'Market pulse' }).getByText('No market observations in this workspace.')).toBeVisible()
    await expect(page.getByRole('link', { name: /Customer Success Lead.*Panel conversation/ })).toBeVisible()
    await page.goto(origin + '/#companies/company/fieldline')
    await expect(page.getByText('Renewal ownership · Portfolio size')).toBeVisible()
    await expect(page.getByRole('link', { name: /Customer Success Lead/ })).toBeVisible()
    await writeFile(contextPath, JSON.stringify({
      ...localContext,
      companyRubric: [{ ...companyRubric[0], label: 'Working hours' }, ...companyRubric.slice(1)],
    }))
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Working hours' })).toBeVisible()
    await expect(page.getByText(/core collaboration hours/)).toBeVisible()

    await writeFile(recordsPath, JSON.stringify({
      ...replacement,
      marketPulse: { ...marketPulse, observations: marketPulse.observations.filter((item) => item.month === '2026-09' || item.month === '2026-11') },
    }))
    await page.goto(origin + '/#home')
    await page.reload()
    await page.getByText('Market evidence and method', { exact: true }).click()
    await expect(page.getByRole('region', { name: 'Market pulse' }).getByText(/two consecutive complete months/)).toBeVisible()

    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(origin + '/#pipeline/opportunity/staff-fieldline')
    await expect(page.getByLabel('Stage', { exact: true })).toHaveValue('interview')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)

    await writeFile(recordsPath, JSON.stringify({ ...replacement, people: [] }))
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('opportunities.staff-fieldline.contactId references an unknown ID: "rowan"')
    await page.goto('./')
    await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: /Staff Product Designer.*Fieldline Studio/ })).toBeVisible()
  } finally {
    server.kill()
    await exited
    await rm(workspace, { recursive: true })
  }
})

test('imports a self-serve JSON workspace in the browser, persists edits across reload, and returns to demo', async ({ page }, testInfo) => {
  const context = JSON.parse(await readFile('fixtures/product-design/context.json', 'utf8')) as typeof import('../fixtures/product-design/context.json')
  const records = JSON.parse(await readFile('fixtures/product-design/records.json', 'utf8')) as typeof import('../fixtures/product-design/records.json')
  const bundle = {
    context: { ...context, profileName: 'Taylor Brooks', discipline: 'Design Leadership' },
    records,
  }

  await page.goto('./')
  const trigger = page.getByRole('button', { name: /Fictional demo/ })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Workspace' })
  await expect(dialog).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('workspace-dialog.png'), fullPage: true })
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])

  // Reject malformed JSON without leaving the dialog.
  await dialog.getByLabel('Import workspace JSON files').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{bad'),
  })
  await expect(dialog.getByRole('alert')).toContainText('Could not parse broken.json')

  // Import a valid bundle and verify it renders and survives edits + reload.
  await dialog.getByLabel('Import workspace JSON files').setInputFiles({
    name: 'taylor-career.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(bundle)),
  })
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Taylor Brooks · Design Leadership', { exact: true })).toBeVisible()
  await expect(page.getByText('taylor-career', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Share the revised case study' }).click()
  await page.getByRole('button', { name: 'Log conversation' }).click()
  await page.getByLabel('Conversation note').fill('Verified local IndexedDB save.')
  await page.getByRole('button', { name: 'Save conversation' }).click()
  await expect(page.getByText('Verified local IndexedDB save.')).toBeVisible()
  await expect(page.getByRole('button', { name: /taylor-career/ })).toHaveAttribute('data-sync', 'saved')

  await page.reload()
  await expect(page.getByText('taylor-career', { exact: true })).toBeVisible()
  await expect(page.getByText('Verified local IndexedDB save.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  )

  // Return to Fictional demo cleanly and verify private browser copy is removed.
  await page.getByRole('button', { name: /taylor-career/ }).click()
  await page.getByRole('button', { name: 'Return to demo' }).click()
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
  await expect(page.getByText('Verified local IndexedDB save.')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
  const importedAfterSwitch = await page.evaluate(async () => new Promise<unknown>((resolve) => {
    const req = indexedDB.open('career-dashboard-workspaces', 1)
    req.onsuccess = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('kv')) { db.close(); resolve(undefined); return }
      const tx = db.transaction('kv', 'readonly')
      const get = tx.objectStore('kv').get('imported-workspace')
      get.onsuccess = () => { resolve(get.result) }
      get.onerror = () => { resolve(undefined) }
      tx.oncomplete = () => db.close()
    }
    req.onerror = () => resolve(undefined)
  }))
  expect(importedAfterSwitch).toBeUndefined()
})
