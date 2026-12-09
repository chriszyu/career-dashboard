import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
