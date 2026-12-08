import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('a relationship without a job stays visible and survives reload', async ({ page }, testInfo) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Career overview' })).toBeVisible()
  await expect(page.getByText('Fictional demo', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Application deadlines' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('overview.png'), fullPage: true })
  await page.getByRole('link', { name: 'Share the revised case study' }).click()
  await expect(page.getByRole('heading', { name: 'Mina Patel' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Related opportunities' })).toHaveCount(0)

  const log = page.getByRole('button', { name: 'Log conversation' })
  await log.click()
  await expect(page.getByRole('dialog', { name: 'Log a conversation' })).toBeVisible()
  await expect(page.getByLabel('Conversation note')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(log).toBeFocused()

  await log.click()
  await page.getByLabel('Conversation note').fill('Sent the revised portfolio case study.')
  await page.getByRole('button', { name: 'Save conversation' }).click()
  await expect(page.getByText('Sent the revised portfolio case study.')).toBeVisible()
  await page.getByRole('button', { name: 'Complete Share the revised case study' }).click()
  await page.getByRole('button', { name: 'Schedule follow-up' }).click()
  await page.getByLabel('Follow-up title').fill('Ask Mina about the revised case study')
  await page.getByRole('button', { name: 'Save follow-up' }).click()
  await expect(page.getByRole('region', { name: 'Follow-ups' })
    .getByText('Ask Mina about the revised case study', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Overview', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Ask Mina about the revised case study' })).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'Ask Mina about the revised case study' }).click()
  await expect(page.getByText('Sent the revised portfolio case study.')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('relationship.png'), fullPage: true })

  await page.getByRole('button', { name: 'Reset demo' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo' }).click()
  await expect(page.getByText('Sent the revised portfolio case study.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Complete Share the revised case study' })).toBeVisible()
})

test('an introduction, interview, and closed application stay connected', async ({ page }, testInfo) => {
  await page.goto('./#network')
  await page.getByRole('searchbox', { name: 'Search people' }).fill('Rowan')
  await page.getByRole('link', { name: /Rowan Ellis/ }).click()
  await expect(page.getByText('LinkedIn (simulated)', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Fieldline Studio', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Fieldline Studio' })).toBeVisible()
  await page.getByRole('link', { name: /^Staff Product Designer.*Fieldline Studio/ }).click()
  await page.getByRole('link', { name: /Portfolio review/ }).click()
  await expect(page.getByRole('heading', { name: 'Portfolio review' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Portfolio review' })).toBeVisible()
  await page.getByRole('link', { name: 'Staff Product Designer', exact: true }).click()
  await page.getByLabel('Stage', { exact: true }).selectOption('closed')
  await expect(page.getByLabel('Stage', { exact: true })).toHaveValue('closed')
  await page.getByRole('link', { name: /Rowan Ellis/ }).click()
  await expect(page.getByRole('region', { name: 'Conversation history' })
    .getByText(/^Rowan introduced me to Devon/)).toBeVisible()
  await expect(page.getByText('Thank Rowan for the introduction')).toBeVisible()
  await page.getByRole('link', { name: 'Pipeline', exact: true }).click()
  await page.getByRole('link', { name: 'Application history' }).click()
  await expect(page.getByRole('row', { name: /Staff Product Designer Fieldline Studio.*Closed/ })).toBeVisible()
  const history = page.getByRole('region', { name: 'Application history' }).getByRole('table')
  await expect(history.getByRole('row', { name: /Staff Product Designer Harbor Theory.*Declined by company/ })).toBeVisible()
  await expect(history.getByRole('row', { name: /Senior Product Designer Paper Current.*Withdrew/ })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('history.png'), fullPage: true })
})

test('primary views reflow and expose accessible controls', async ({ page }) => {
  await page.goto('./')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()

  for (const route of ['#home', '#network', '#network/person/mina', '#pipeline', '#companies']) {
    await page.goto('./' + route)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    )
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  }

  await page.goto('./#network/person/mina')
  await page.getByRole('button', { name: 'Log conversation' }).click()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
})


test('two tabs keep independent changes and reset in sync', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Same-origin storage is independent of viewport.')
  const second = await context.newPage()
  await page.goto('./#network/person/mina')
  await second.goto('./#pipeline/opportunity/staff-fieldline')

  await page.getByRole('button', { name: 'Log conversation' }).click()
  await page.getByLabel('Conversation note').fill('Sent Mina a portfolio update.')
  await page.getByRole('button', { name: 'Save conversation' }).click()
  await expect(page.getByText('Sent Mina a portfolio update.')).toBeVisible()
  await second.getByLabel('Stage', { exact: true }).selectOption('offer')
  await expect(second.getByLabel('Stage', { exact: true })).toHaveValue('offer')

  await second.goto('./#network/person/mina')
  await expect(second.getByText('Sent Mina a portfolio update.')).toBeVisible()
  await page.getByRole('button', { name: 'Reset demo' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset demo' }).click()
  await expect(second.getByText('Sent Mina a portfolio update.')).toHaveCount(0)
  await second.goto('./#pipeline/opportunity/staff-fieldline')
  await expect(second.getByLabel('Stage', { exact: true })).toHaveValue('interview')
})
