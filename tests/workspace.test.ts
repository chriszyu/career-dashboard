import { describe, expect, it } from 'vitest'
import context from '../fixtures/product-design/context.json'
import records from '../fixtures/product-design/records.json'
import { addMonths, applicationOpen, availableDeadlines, reapplyTiming } from '../src/career'
import { buildFunnel, compareSources, layoutFunnel } from '../src/funnel-model'
import { plannerWindow } from '../src/Planner'
import { hiringOutlook, marketComparison } from '../src/MarketPulse'
import { anchorRecords, applyEdits, editsSchema, emptyEdits, parseWorkspace } from '../src/data'
import {
  createStarterWorkspace,
  initializeFolderWorkspace,
  materializeRecords,
  parseWorkspacePayload,
  readFolderWorkspace,
  writeFolderRecords,
} from '../src/workspace-io'
import type { DirectoryHandleLike } from '../src/workspace-io'

describe('workspace data', () => {
  it('loads the fictional records with independent relationship activity', () => {
    const workspace = parseWorkspace(context, records)
    expect(workspace.records.interactions).toContainEqual(expect.objectContaining({ personId: 'mina' }))
    expect(workspace.records.opportunities.some((item) => item.contactId === 'mina')).toBe(false)
  })

  it('reports malformed fields, duplicate IDs, and dangling references', () => {
    expect(() => parseWorkspace({ ...context, stages: [] }, records)).toThrow('context.json · stages')
    expect(() => parseWorkspace(context, {
      ...records, people: [...records.people, records.people[0]],
    })).toThrow('people contains duplicate IDs')
    expect(() => parseWorkspace(context, {
      ...records, followUps: [{ ...records.followUps[0], personId: 'missing' }],
    })).toThrow('followUps.mina-revision.personId references an unknown ID: "missing"')
  })

  it('supports an empty workspace', () => {
    const empty = {
      ...records, companies: [], people: [], opportunities: [], applications: [],
      interviews: [], interactions: [], followUps: [],
    }
    expect(parseWorkspace(context, empty).records).toEqual(empty)
  })

  it('preserves date offsets when the demo starts or resets', () => {
    const workspace = parseWorkspace(context, records)
    const anchored = anchorRecords(workspace.records, '2028-02-28')
    expect(anchored.followUps[0].dueOn).toBe('2028-02-28')
    expect(anchored.interviews[0].date).toBe('2028-02-29')
    expect(anchored.opportunities.find((item) => item.id === 'staff-patch')?.deadline).toBe('2028-03-07')
    expect(anchored.applications[0].appliedOn).toBe('2028-02-15')
    expect(workspace.records.interviews[0].date).toBe('2026-05-15')
  })

  it('retains conversation and follow-up history when an opportunity closes', () => {
    const workspace = parseWorkspace(context, records)
    const changed = applyEdits(workspace, {
      ...emptyEdits(),
      stageByOpportunity: { 'staff-fieldline': 'closed' },
    }, false)
    expect(changed.opportunities[0].stageId).toBe('closed')
    expect(changed.interactions).toContainEqual(expect.objectContaining({ personId: 'rowan', opportunityId: 'staff-fieldline' }))
    expect(changed.followUps).toContainEqual(expect.objectContaining({ personId: 'rowan', completed: false }))
    expect(changed.interviews[0]).toEqual(workspace.records.interviews[0])
  })

  it('joins valid earlier edits to a reloaded workspace and skips stale targets', () => {
    const workspace = parseWorkspace(context, records)
    const edits = editsSchema.parse({
      ...emptyEdits(),
      stageByOpportunity: { 'staff-fieldline': 'removed-stage', 'lead-orbit': 'closed' },
      followUps: [
        { ...records.followUps[0], completed: true },
        { id: 'stale', personId: 'missing', title: 'Stale', dueOn: '2026-05-14', completed: false },
      ],
    })
    const merged = applyEdits(workspace, edits, false)
    expect(merged.opportunities.map((item) => item.stageId).slice(0, 2)).toEqual(['interview', 'closed'])
    expect(merged.followUps).toHaveLength(workspace.records.followUps.length)
    expect(merged.followUps[0].completed).toBe(true)
  })
})


describe('career planning and application evidence', () => {
  const workspace = parseWorkspace(context, records)
  const isClosed = (item: typeof workspace.records.opportunities[number]) => workspace.stages.get(item.stageId)?.group === 'closed'

  it('rolls six calendar months from today and clamps month-end dates', () => {
    expect(plannerWindow('2026-12-31')).toMatchObject({ first: '2026-12-31', last: '2027-06-29' })
    expect(plannerWindow('2026-12-08')).toMatchObject({ first: '2026-12-08', last: '2027-06-07' })
    expect(plannerWindow('2026-12-01').months).toHaveLength(6)
    expect(plannerWindow('2026-12-08').months).toHaveLength(7)
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
    expect(addMonths('2028-08-31', 6)).toBe('2029-02-28')
  })

  it('uses the rejection date and exact scope for a recorded wait', () => {
    const reopened = workspace.records.opportunities.find((item) => item.id === 'staff-harbor-reopened')!
    const timing = reapplyTiming(workspace.records, reopened, '2026-05-14', isClosed)
    expect(timing.latest?.id).toBe('app-harbor')
    expect(timing.reviewOn).toBe('2026-10-06')
    expect(reapplyTiming(workspace.records, reopened, '2026-10-06', isClosed).label).toBe('Wait ended · verify opening')
    const other = { ...reopened, id: 'unrelated', roleKey: 'another-role' }
    expect(reapplyTiming(workspace.records, other, '2026-05-14', isClosed).reviewOn).toBeUndefined()

    const latest = {
      id: 'recent', opportunityId: reopened.id, appliedOn: '2026-10-10', outcome: 'In progress', gateHistory: [],
    }
    const next = { ...workspace.records, applications: [...workspace.records.applications, latest] }
    expect(reapplyTiming(next, reopened, '2026-10-30', isClosed).label).toBe('Application already in progress')
  })

  it('keeps booked and unobserved gates outside the flow and aligns actual stage bars', () => {
    const graph = buildFunnel(workspace.records.applications, workspace.context.interviewGates, () => false)
    expect(graph.unknownRejectionGate).toBe(1)
    expect(graph.nodes.find((item) => item.id === 'gate:portfolio')?.applicationIds).not.toContain('app-fieldline')
    expect(graph.flows.find((item) => item.from === 'applied' && item.to === 'outcome:rejected')?.applicationIds).toEqual(['app-design-kinship'])
    const layout = layoutFunnel(graph, workspace.records.applications.length)
    expect(new Set(layout.nodes.filter((item) => !item.outcome && !item.source).map((item) => item.y)).size).toBe(1)
    const lead = layout.ribbons.find((item) => item.from.id === 'applied' && item.to.id === 'gate:review')!
    expect(lead.sourceY).toBe(lead.targetY)
    const bypass = layout.ribbons.find((item) => item.from.id === 'applied' && item.to.id === 'outcome:rejected')!
    expect(bypass.lane).toBeGreaterThan(layout.nodes.find((item) => item.id === 'gate:review')!.y + layout.nodes.find((item) => item.id === 'gate:review')!.height)
    const end = layout.nodes.filter((item) => item.outcome)
    expect(end.slice(1).every((node, index) => node.y - end[index].y - end[index].height >= 19)).toBe(true)
  })

  it('rejects impossible dates and accepts existing storage without application edits', () => {
    const application = { ...records.applications[0], decision: { kind: 'rejected', date: '2026-01-01' } }
    expect(() => parseWorkspace(context, { ...records, applications: [application, ...records.applications.slice(1)] })).toThrow('decision date')
    const { applications: omitted, ...legacy } = emptyEdits()
    expect(omitted).toEqual([])
    expect(editsSchema.parse(legacy).applications).toEqual([])
  })
})


it('bases a company-wide wait on the latest rejection across overlapping attempts', () => {
  const workspace = parseWorkspace(context, records)
  const reopened = workspace.records.opportunities.find((item) => item.id === 'staff-harbor-reopened')!
  const company = workspace.records.companies.find((item) => item.id === 'harbor')!
  const scoped = {
    ...workspace.records,
    companies: workspace.records.companies.map((item) => (
      item.id === company.id ? { ...company, reapplyPolicy: { ...company.reapplyPolicy!, scope: 'company' as const } } : item
    )),
    applications: workspace.records.applications.map((item) => (
      item.id === 'app-senior-harbor' ? { ...item, decision: { kind: 'rejected' as const, date: '2026-05-02' } } : item
    )),
  }
  const result = reapplyTiming(scoped, reopened, '2026-05-14', () => true)
  expect(result.latest?.id).toBe('app-harbor')
  expect(result.basis?.id).toBe('app-senior-harbor')
  expect(result.reviewOn).toBe('2026-11-02')
  const undated = { ...scoped, applications: scoped.applications.map((item) => (
    item.id === 'app-senior-harbor' ? { ...item, decision: { kind: 'rejected' as const } } : item
  )) }
  expect(reapplyTiming(undated, reopened, '2026-05-14', () => true).reviewOn).toBeUndefined()
})

it('retains an active submitted application and excludes its deadline after gate customization', () => {
  const workspace = parseWorkspace(context, records)
  const item = {
    id: 'new-attempt', opportunityId: 'staff-patch', appliedOn: '2026-05-14', outcome: 'In progress',
    open: true, gateHistory: [{ gateId: 'removed', date: '2026-05-14' }],
  }
  const merged = applyEdits(workspace, { ...emptyEdits(), applications: [item] }, false)
  expect(merged.applications).toContainEqual(item)
  expect(applicationOpen(item, true)).toBe(true)
  expect(availableDeadlines(merged, () => true).map((record) => record.id)).not.toContain('staff-patch')
})


it('gives every application one source and compares rates with the same milestone', () => {
  const workspace = parseWorkspace(context, records)
  const funnel = buildFunnel(workspace.records.applications, workspace.context.interviewGates, () => false)
  const compared = compareSources(funnel, 'recruiter')
  const bySource = new Map(compared.map((item) => [item.node.source, item]))
  expect(compared.flatMap((item) => item.node.applicationIds).sort()).toEqual(workspace.records.applications.map(({ id }) => id).sort())
  expect(bySource.get('referral')).toMatchObject({ reached: 5, offers: 1, active: 2 })
  expect(bySource.get('cold')).toMatchObject({ reached: 4, offers: 0, active: 2 })
  expect(bySource.get('recruiter-outreach')?.node.applicationIds).toEqual(['app-lead-patch'])
  expect(bySource.get('recruiter')?.node.applicationIds).toEqual(['app-senior-harbor'])
  expect(bySource.get('hiring-team-outreach')?.node.applicationIds).toEqual(['app-lead-editorial'])
  expect(workspace.records.applications.some((item) => item.opportunityId === 'lead-paper')).toBe(false)
  expect(bySource.get('unrecorded')?.node.applicationIds).toEqual(['app-paper'])
  expect(funnel.flows.filter((flow) => flow.to === 'applied').flatMap((flow) => flow.applicationIds)).toHaveLength(workspace.records.applications.length)
  const later = compareSources(funnel, 'portfolio').find((item) => item.node.source === 'referral')
  expect(later?.reached).toBe(3)
})

it('validates exactly three distinct company dimensions and preserves evidence across a rename', () => {
  expect(() => parseWorkspace({ ...context, companyRubric: context.companyRubric.slice(1) }, records)).toThrow('companyRubric')
  expect(() => parseWorkspace({ ...context, companyRubric: Array(3).fill(context.companyRubric[0]) }, records)).toThrow('duplicate IDs')
  const renamed = parseWorkspace({
    ...context, companyRubric: [{ ...context.companyRubric[0], label: 'Working hours' }, ...context.companyRubric.slice(1)],
  }, records)
  const assessment = { level: 'concern' as const, reason: 'Confirm evening coverage.', reviewedOn: '2026-05-14' }
  const updated = applyEdits(renamed, {
    ...emptyEdits(), companyAssessments: { fieldline: { family: assessment } },
  }, false)
  expect(renamed.context.companyRubric?.[0].label).toBe('Working hours')
  expect(updated.companies[0].assessments?.family).toEqual(assessment)
  expect(updated.companies[0].assessments?.compensation).toEqual(renamed.records.companies[0].assessments?.compensation)
})

it('accepts legacy edits and keeps debrief persistence independent of gate history', () => {
  const { interviewReviews, companyAssessments, ...legacy } = emptyEdits()
  const edits = editsSchema.parse(legacy)
  expect(edits.interviewReviews).toEqual(interviewReviews)
  expect(edits.companyAssessments).toEqual(companyAssessments)
  const workspace = parseWorkspace(context, records)
  const debrief = { ratings: { 'answer-fit': 2 }, observedMoment: 'I needed a prompt.', practiceAction: 'Practice a shorter opening.' }
  const updated = applyEdits(workspace, editsSchema.parse({
    ...edits, interviewReviews: { 'screen-orbit': { status: 'held', debrief } },
  }), false)
  expect(updated.interviews.find((item) => item.id === 'screen-orbit')?.debrief).toEqual(debrief)
  expect(updated.applications).toEqual(workspace.records.applications)
  const canceled = applyEdits(workspace, editsSchema.parse({
    ...edits, interviewReviews: { 'manager-fieldline': { status: 'canceled' } },
  }), false).interviews.find((item) => item.id === 'manager-fieldline')!
  expect(canceled.status).toBe('canceled')
  expect(canceled.debrief).toBeUndefined()
  expect(editsSchema.safeParse({ ...edits, interviewReviews: { 'screen-orbit': { debrief } } }).success).toBe(false)
})

it('compares only consecutive complete market observations available on the given date', () => {
  const workspace = parseWorkspace(context, records)
  const series = workspace.records.marketPulse!
  expect(marketComparison(series, '2026-12-08').change).toContain('8.5%')
  const observations = series.observations.filter((item) => item.month.startsWith('2026'))
  expect(marketComparison({ ...series, observations: [observations[0], observations[2]] }, '2026-12-08').change).toBeUndefined()
  expect(marketComparison({ ...series, observations: [...observations.slice(0, 2), { ...observations[2], coverage: 'partial' }] }, '2026-12-08').change).toBeUndefined()
  expect(marketComparison({ ...series, observations }, '2026-09-30').observations).toHaveLength(0)
  expect(() => parseWorkspace(context, { ...records, marketPulse: { ...series, observations: [...observations, observations[0]] } })).toThrow('duplicate IDs')
})

it('compares seasonal posting volumes to each complete year and shows disagreement with budgets', () => {
  const series = parseWorkspace(context, records).records.marketPulse!
  const january = hiringOutlook(series, '2027-01-01', '2026-12-08')
  expect(january.direction).toBe('higher')
  expect(january.comparisons.map(({ year }) => year)).toEqual(['2025', '2024'])
  const withOppositeBudget = { ...series, budgetSignals: [{ month: 1, direction: 'lower' as const, reason: 'No approvals.' }] }
  expect(hiringOutlook(withOppositeBudget, '2027-01-01', '2026-12-08').direction).toBe('mixed')
  const shortHistory = { ...series, observations: series.observations.filter((item) => item.month >= '2025-01') }
  expect(hiringOutlook(shortHistory, '2027-01-01', '2026-12-08').median).toBeUndefined()
  expect(hiringOutlook(undefined, '2027-01-01', '2026-12-08').direction).toBe('unknown')
})

it('preserves manual warmth and explicit unknown across legacy and updated workspaces', () => {
  const workspace = parseWorkspace(context, records)
  const { warmthByPerson, ...legacy } = emptyEdits()
  expect(editsSchema.parse(legacy).warmthByPerson).toEqual(warmthByPerson)
  const changes = editsSchema.parse({ ...legacy, warmthByPerson: { rowan: null, ada: 2 } })
  const people = applyEdits(workspace, changes, false).people
  expect(people.find(({ id }) => id === 'rowan')?.warmth).toBeUndefined()
  expect(people.find(({ id }) => id === 'ada')?.warmth).toBe(2)
  expect(editsSchema.safeParse({ ...legacy, warmthByPerson: { ada: 6 } }).success).toBe(false)
})

it('allows ranks to repeat across horizons and rejects ambiguous benchmarks and ranks within a horizon', () => {
  const companies = parseWorkspace(context, records).records.companies
  expect(companies.filter((company) => company.priority?.rank === 1)).toHaveLength(2)
  const fieldline = companies[0]
  const duplicate = (change: Partial<typeof fieldline>) => [{ ...fieldline }, { ...companies[1], ...change }, ...companies.slice(2)]
  expect(() => parseWorkspace(context, { ...records, companies: duplicate({ benchmark: true }) })).toThrow('one company')
  expect(() => parseWorkspace(context, { ...records, companies: duplicate({ priority: fieldline.priority }) })).toThrow('priority ranks')
})

it('classifies the exact 10% seasonal thresholds in both directions', () => {
  const series = parseWorkspace(context, records).records.marketPulse!
  const observations = series.observations.filter(({ month }) => month < '2026').map((item) => ({
    ...item,
    value: item.month.endsWith('-01') ? 90 : item.month.endsWith('-02') ? 110 : 100,
  }))
  expect(hiringOutlook({ ...series, budgetSignals: [], observations }, '2027-01-01', '2026-12-08').direction).toBe('lower')
  expect(hiringOutlook({ ...series, budgetSignals: [], observations }, '2027-02-01', '2026-12-08').direction).toBe('higher')
})

describe('browser-native local workspace I/O', () => {
  it('builds a valid blank starter workspace and materializes edits cleanly', () => {
    const starter = createStarterWorkspace('2026-12-18')
    expect(parseWorkspace(starter.context, starter.records).records.companies).toEqual([])

    const workspace = parseWorkspace(context, records)
    const materialized = materializeRecords(workspace, {
      ...emptyEdits(),
      warmthByPerson: { ada: 4 },
      stageByOpportunity: { 'lead-orbit': 'closed' },
    })
    const reparsed = parseWorkspace(workspace.context, materialized)
    expect(reparsed.records.people.find((person) => person.id === 'ada')?.warmth).toBe(4)
    expect(reparsed.records.opportunities.find((item) => item.id === 'lead-orbit')?.stageId).toBe('closed')
  })

  it('imports single-bundle or two-file JSON payloads and rejects malformed inputs', () => {
    const bundle = JSON.stringify({ context, records })
    const fromBundle = parseWorkspacePayload([{ name: 'my-search.json', text: bundle }])
    expect(fromBundle.label).toBe('my-search')
    expect(fromBundle.workspace.context.discipline).toBe('Product Design')

    const fromPair = parseWorkspacePayload([
      { name: 'records.json', text: JSON.stringify(records) },
      { name: 'context.json', text: JSON.stringify(context) },
    ])
    expect(fromPair.workspace.records.companies.length).toBe(records.companies.length)

    expect(() => parseWorkspacePayload([{ name: 'broken.json', text: '{not-json' }])).toThrow('Could not parse broken.json')
    expect(() => parseWorkspacePayload([{ name: 'only-records.json', text: JSON.stringify(records) }])).toThrow('both "context" and "records"')
  })

  it('writes validated records to a folder handle and flags external disk conflicts', async () => {
    const workspace = parseWorkspace(context, records)
    let storedText = JSON.stringify(workspace.records)
    let modifiedAt = 1000
    const mockHandle: DirectoryHandleLike = {
      name: 'career-data',
      async getFileHandle() {
        return {
          async getFile() {
            return {
              lastModified: modifiedAt,
              async text() { return storedText },
            } as unknown as File
          },
          async createWritable() {
            let next = ''
            return {
              async write(chunk: string) { next += chunk },
              async close() {
                storedText = next
                modifiedAt += 100
              },
            }
          },
        }
      },
    }

    const saved = await writeFolderRecords(mockHandle, workspace.records, 1000)
    expect(saved).toEqual({ status: 'saved', recordsModified: 1100 })

    // Simulate an external refresh agent modifying records.json on disk.
    modifiedAt = 2000
    const conflict = await writeFolderRecords(mockHandle, workspace.records, 1100)
    expect(conflict).toEqual({ status: 'conflict' })

    const forced = await writeFolderRecords(mockHandle, workspace.records, 1100, true)
    expect(forced).toEqual({ status: 'saved', recordsModified: 2100 })
  })

  it('distinguishes empty vs. partial folders and refuses to overwrite existing files on init', async () => {
    function makeMockFolder(initial: Record<string, string>) {
      const files = new Map<string, string>(Object.entries(initial))
      const handle: DirectoryHandleLike = {
        name: 'test-folder',
        async getFileHandle(name, options) {
          if (!files.has(name) && !options?.create) {
            const error = new Error('Missing ' + name)
            error.name = 'NotFoundError'
            throw error
          }
          return {
            async getFile() {
              return { lastModified: 1000, async text() { return files.get(name) ?? '' } } as unknown as File
            },
            async createWritable() {
              let next = ''
              return {
                async write(chunk: string) { next += chunk },
                async close() { files.set(name, next) },
              }
            },
          }
        },
      }
      return { handle, files }
    }

    const empty = makeMockFolder({})
    expect(await readFolderWorkspace(empty.handle)).toEqual({ status: 'empty' })
    const initialized = await initializeFolderWorkspace(empty.handle)
    expect(initialized.workspace.records.companies).toEqual([])
    expect(empty.files.has('context.json')).toBe(true)
    expect(empty.files.has('records.json')).toBe(true)

    const onlyRecords = makeMockFolder({ 'records.json': JSON.stringify(records) })
    await expect(readFolderWorkspace(onlyRecords.handle)).rejects.toThrow('context.json is missing')
    await expect(initializeFolderWorkspace(onlyRecords.handle)).rejects.toThrow('Refusing to overwrite')
    expect(onlyRecords.files.get('records.json')).toBe(JSON.stringify(records))

    const onlyContext = makeMockFolder({ 'context.json': JSON.stringify(context) })
    await expect(readFolderWorkspace(onlyContext.handle)).rejects.toThrow('records.json is missing')
    await expect(initializeFolderWorkspace(onlyContext.handle)).rejects.toThrow('Refusing to overwrite')
    expect(onlyContext.files.get('context.json')).toBe(JSON.stringify(context))
  })
})
