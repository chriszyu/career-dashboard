import { z } from 'zod'

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)
const text = z.string().trim().min(1)
const day = z.iso.date()
const record = z.object({ id })

const stage = record.extend({
  label: text,
  group: z.enum(['lead', 'active', 'closed']),
})
const gate = record.extend({ label: text, focus: text.optional() })
const reapplyPolicy = z.object({
  scope: z.enum(['same-role', 'company']),
  waitMonths: z.number().int().min(0).max(36),
  source: text,
  sourceUrl: z.url({ protocol: /^https?$/ }).optional(),
})
export const applicationSources = ['cold', 'referral', 'recruiter-outreach', 'hiring-team-outreach', 'recruiter', 'other', 'unrecorded'] as const
export type ApplicationSource = typeof applicationSources[number]
export const applicationSourceLabels: Record<ApplicationSource, string> = {
  cold: 'Cold application',
  referral: 'Referral',
  'recruiter-outreach': 'Recruiter reached out',
  'hiring-team-outreach': 'Hiring team reached out',
  recruiter: 'Recruiter submission',
  other: 'Other',
  unrecorded: 'Unrecorded source',
}

export const decisionKinds = ['rejected', 'withdrew', 'paused', 'offer', 'hired'] as const
export const applicationSchema = record.extend({
  opportunityId: id,
  appliedOn: day,
  source: z.enum(applicationSources).optional(),
  outcome: text,
  open: z.boolean().optional(),
  notes: text.max(800).optional(),
  gateHistory: z.array(z.object({ gateId: id, date: day })).default([]),
  decision: z.object({ kind: z.enum(decisionKinds), date: day.optional() }).optional(),
})

export const warmthSchema = z.number().int().min(1).max(5)
const person = record.extend({
  name: text,
  role: text,
  companyId: id.optional(),
  connection: text,
  warmth: warmthSchema.optional(),
  channel: text,
  notes: text.optional(),
})
const interaction = record.extend({
  personId: id,
  opportunityId: id.optional(),
  date: day,
  note: text.max(1200),
})
const followUp = record.extend({
  personId: id,
  title: text.max(120),
  dueOn: day,
  completed: z.boolean(),
})

const companyDimension = record.extend({ label: text.max(48), description: text.max(240) })
const companyRubric = z.tuple([companyDimension, companyDimension, companyDimension])

export const defaultCompanyRubric: z.infer<typeof companyRubric> = [
  { id: 'family', label: 'Family & flexibility', description: 'Schedule, location, travel, and flexibility for commitments outside work.' },
  { id: 'compensation', label: 'Compensation', description: 'Base pay, equity, benefits, and how the package fits your needs.' },
  { id: 'career', label: 'Career', description: 'Role scope, growth, mentorship, and influence on decisions.' },
]
export const companyFitLevels = ['supported', 'partial', 'concern', 'blocked', 'unknown'] as const
export const companyAssessmentSchema = z.object({
  level: z.enum(companyFitLevels),
  reason: text.max(800).optional(),
  reviewedOn: day.optional(),
  source: text.max(160).optional(),
}).refine((item) => item.level === 'unknown' || Boolean(item.reason && item.reviewedOn), {
  message: 'Add a reason and evidence date for an assessment other than Unknown.',
})
const companyAssessments = z.record(id, companyAssessmentSchema)

export const interviewDimensions = ['answer-fit', 'ownership', 'follow-up'] as const
export const interviewDebriefSchema = z.object({
  ratings: z.partialRecord(z.enum(interviewDimensions), z.number().int().min(1).max(3)),
  observedMoment: text.max(800),
  practiceAction: text.max(400),
  excerpt: text.max(800).optional(),
  feedback: z.object({ source: text.max(160), note: text.max(800) }).optional(),
})
const reviewFields = {
  status: z.enum(['scheduled', 'held', 'canceled']).optional(),
  debrief: interviewDebriefSchema.optional(),
}
function hasConfirmedDebrief(item: { status?: string; debrief?: unknown }) {
  return !item.debrief || item.status === 'held'
}
const confirmDebrief = { message: 'A debrief requires a confirmed interview.' }
const interviewReview = z.object(reviewFields).refine(hasConfirmedDebrief, confirmDebrief)
const marketPulse = z.object({
  metric: text.max(100),
  scope: text.max(160),
  source: text.max(160),
  sourceUrl: z.url({ protocol: /^https?$/ }).optional(),
  observations: z.array(z.object({
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    observedOn: day,
    value: z.number().int().nonnegative(),
    coverage: z.enum(['complete', 'partial']),
  })).default([]),
  budgetSignals: z.array(z.object({
    month: z.number().int().min(1).max(12),
    direction: z.enum(['higher', 'typical', 'lower']),
    reason: text.max(240),
  })).max(12).default([]),
  outlook: z.object({ summary: text.max(240), basis: text.max(400), asOf: day, through: day }).optional(),
})

export type CompanyAssessment = z.infer<typeof companyAssessmentSchema>
export type InterviewReview = z.infer<typeof interviewReview>
export type InterviewDebrief = z.infer<typeof interviewDebriefSchema>
export type MarketSeries = z.infer<typeof marketPulse>

export const contextSchema = z.object({
  discipline: text,
  profileName: text,
  targetRoles: z.array(text).min(1),
  evaluationCriteria: z.array(text).default([]),
  companyRubric: companyRubric.optional(),
  stages: z.array(stage).min(1),
  interviewGates: z.array(gate).max(10).default([]),
})
export const recordsSchema = z.object({
  anchorDate: day,
  companies: z.array(record.extend({
    name: text,
    industry: text,
    summary: text,
    reapplyPolicy: reapplyPolicy.optional(),
    assessments: companyAssessments.optional(),
    priority: z.object({
      horizon: z.enum(['current', 'future']),
      rank: z.number().int().positive(),
      reason: text.max(240),
    }).optional(),
    benchmark: z.boolean().optional(),
  })),
  people: z.array(person),
  opportunities: z.array(record.extend({
    companyId: id,
    title: text,
    stageId: id,
    contactId: id.optional(),
    deadline: day.optional(),
    roleKey: id.optional(),
    source: text,
    summary: text,
  })),
  applications: z.array(applicationSchema),
  interviews: z.array(record.extend({
    applicationId: id,
    gateId: id.optional(),
    title: text,
    date: day,
    time: text,
    summary: text,
    ...reviewFields,
  }).refine(hasConfirmedDebrief, confirmDebrief)),
  marketPulse: marketPulse.optional(),
  interactions: z.array(interaction),
  followUps: z.array(followUp),
  planWindows: z.array(record.extend({
    title: text,
    kind: z.enum(['outreach', 'preparation', 'research']),
    startsOn: day,
    endsOn: day,
    reason: text,
  })).default([]),
})

export const editsSchema = z.object({
  anchorDate: day,
  stageByOpportunity: z.record(id, id),
  interactions: z.array(interaction),
  followUps: z.array(followUp),
  applications: z.array(applicationSchema).default([]),
  interviewReviews: z.record(id, interviewReview).default({}),
  companyAssessments: z.record(id, companyAssessments).default({}),
  warmthByPerson: z.record(id, warmthSchema.nullable()).default({}),
})

export type CareerContext = z.infer<typeof contextSchema>
export type Records = z.infer<typeof recordsSchema>
export type Edits = z.infer<typeof editsSchema>
export type Person = z.infer<typeof person>
export type Opportunity = Records['opportunities'][number]
export type Interview = Records['interviews'][number]
export function upcomingInterview(item: Interview, date: string) {
  return item.date >= date && item.status !== 'held' && item.status !== 'canceled'
}

export type Application = Records['applications'][number]
export type Gate = CareerContext['interviewGates'][number]

type Indexed = Pick<Records, 'people' | 'companies' | 'opportunities' | 'applications'>

function indexById<T extends { id: string }>(items: T[]) {
  return new Map(items.map((item) => [item.id, item]))
}

export function indexRecords(records: Indexed) {
  return {
    people: indexById(records.people),
    companies: indexById(records.companies),
    opportunities: indexById(records.opportunities),
    applications: indexById(records.applications),
  }
}

function checkUnique(items: { id: string }[], collection: string) {
  if (indexById(items).size !== items.length) {
    throw new Error(collection + ' contains duplicate IDs.')
  }
}

function expectReference(targets: ReadonlyMap<string, unknown>, value: string | undefined, path: string) {
  if (value !== undefined && !targets.has(value)) {
    throw new Error(path + ' references an unknown ID: "' + value + '".')
  }
}

export function parseWorkspace(rawContext: unknown, rawRecords: unknown) {
  const context = parseInput(contextSchema, rawContext, 'context.json')
  const records = parseInput(recordsSchema, rawRecords, 'records.json')
  const stages = indexById(context.stages)
  const indexes = indexRecords(records)
  const gates = indexById(context.interviewGates)

  checkUnique(context.interviewGates, 'context.json interviewGates')
  checkUnique(context.stages, 'context.json stages')
  checkUnique(records.companies.flatMap(({ priority }) => priority ? [{ id: priority.horizon + '-' + priority.rank }] : []), 'company priority ranks by horizon')
  if (records.companies.filter((company) => company.benchmark).length > 1) {
    throw new Error('Use one company as the benchmark.')
  }
  if (context.companyRubric) checkUnique(context.companyRubric, 'context.json companyRubric')
  const market = records.marketPulse
  if (market) {
    checkUnique(market.budgetSignals.map(({ month }) => ({ id: String(month) })), 'records.json marketPulse budget months')
    checkUnique(market.observations.map(({ month }) => ({ id: month })), 'records.json marketPulse months')
    for (const observation of market.observations) {
      const observedMonth = observation.observedOn.slice(0, 7)
      if (observedMonth < observation.month || (observation.coverage === 'complete' && observedMonth === observation.month)) {
        throw new Error('A complete market observation must be recorded after its month ends. A partial observation can be recorded during the month.')
      }
    }
    if (market.outlook && market.outlook.through < market.outlook.asOf) {
      throw new Error('A market outlook must end on or after its as-of date.')
    }
  }
  for (const [name, collection] of Object.entries(records)) {
    if (Array.isArray(collection)) checkUnique(collection, 'records.json ' + name)
  }

  for (const item of records.people) {
    expectReference(indexes.companies, item.companyId, 'people.' + item.id + '.companyId')
  }
  for (const item of records.opportunities) {
    expectReference(indexes.companies, item.companyId, 'opportunities.' + item.id + '.companyId')
    expectReference(indexes.people, item.contactId, 'opportunities.' + item.id + '.contactId')
    expectReference(stages, item.stageId, 'opportunities.' + item.id + '.stageId')
  }
  for (const item of records.applications) {
    expectReference(indexes.opportunities, item.opportunityId, 'applications.' + item.id + '.opportunityId')
    const error = progressError(item, context.interviewGates)
    if (error) throw new Error('applications.' + item.id + ' · ' + error)
  }
  for (const item of records.interviews) {
    expectReference(indexes.applications, item.applicationId, 'interviews.' + item.id + '.applicationId')
    expectReference(gates, item.gateId, 'interviews.' + item.id + '.gateId')
  }
  for (const item of records.interactions) {
    expectReference(indexes.people, item.personId, 'interactions.' + item.id + '.personId')
    expectReference(indexes.opportunities, item.opportunityId, 'interactions.' + item.id + '.opportunityId')
  }
  for (const item of records.followUps) {
    expectReference(indexes.people, item.personId, 'followUps.' + item.id + '.personId')
  }

  for (const item of records.planWindows) {
    if (item.startsOn > item.endsOn) throw new Error('planWindows.' + item.id + ' ends before it starts.')
  }
  return { context, records, stages }
}

export function progressError(item: Application, gates: Gate[]) {
  const order = new Map(gates.map(({ id }, index) => [id, index]))
  const visited = new Set<string>()
  const history = item.gateHistory.toSorted((left, right) => (
    (order.get(left.gateId) ?? -1) - (order.get(right.gateId) ?? -1)
  ))
  let lastDate = item.appliedOn
  for (const entry of history) {
    if (!order.has(entry.gateId)) return 'Unknown interview gate "' + entry.gateId + '".'
    if (visited.has(entry.gateId)) return 'Record each interview gate once.'
    if (entry.date < lastDate) return 'Interview dates must follow the application date and gate order.'
    visited.add(entry.gateId)
    lastDate = entry.date
  }
  if (item.decision?.date && item.decision.date < lastDate) return 'The decision date must follow the recorded activity.'
}

function parseInput<T>(schema: z.ZodType<T>, input: unknown, filename: string) {
  const result = schema.safeParse(input)
  if (result.success) return result.data

  const issues = result.error.issues.map(({ path, message }) => {
    return (path.length ? path.join('.') + ': ' : '') + message
  })
  throw new Error(filename + ' · ' + issues.join(' · '))
}

export type Workspace = ReturnType<typeof parseWorkspace>

const millisecondsPerDay = 86_400_000

export function today() {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

export function shiftDay(value: string, days: number) {
  return new Date(Date.parse(value) + days * millisecondsPerDay).toISOString().slice(0, 10)
}

export function formatDay(value: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(new Date(value))
}

export function anchorRecords(records: Records, anchorDate: string): Records {
  const delta = (Date.parse(anchorDate) - Date.parse(records.anchorDate)) / millisecondsPerDay
  return {
    ...records,
    anchorDate,
    companies: records.companies.map((company) => company.assessments ? {
      ...company,
      assessments: Object.fromEntries(Object.entries(company.assessments).map(([key, assessment]) => [
        key, assessment.reviewedOn ? { ...assessment, reviewedOn: shiftDay(assessment.reviewedOn, delta) } : assessment,
      ])),
    } : company),
    opportunities: records.opportunities.map((item) => item.deadline
      ? { ...item, deadline: shiftDay(item.deadline, delta) }
      : item),
    applications: records.applications.map((item) => ({
      ...item,
      appliedOn: shiftDay(item.appliedOn, delta),
      gateHistory: item.gateHistory.map((entry) => ({ ...entry, date: shiftDay(entry.date, delta) })),
      decision: item.decision?.date ? { ...item.decision, date: shiftDay(item.decision.date, delta) } : item.decision,
    })),
    interviews: records.interviews.map((item) => ({ ...item, date: shiftDay(item.date, delta) })),
    interactions: records.interactions.map((item) => ({ ...item, date: shiftDay(item.date, delta) })),
    followUps: records.followUps.map((item) => ({ ...item, dueOn: shiftDay(item.dueOn, delta) })),
    planWindows: records.planWindows.map((item) => ({
      ...item,
      startsOn: shiftDay(item.startsOn, delta),
      endsOn: shiftDay(item.endsOn, delta),
    })),
  }
}

export function emptyEdits(): Edits {
  return { anchorDate: today(), stageByOpportunity: {}, interactions: [], followUps: [], applications: [], interviewReviews: {}, companyAssessments: {}, warmthByPerson: {} }
}

export function applyEdits(workspace: Workspace, edits: Edits, demo: boolean): Records {
  const records = demo ? anchorRecords(workspace.records, edits.anchorDate) : workspace.records
  const indexes = indexRecords(records)
  const interactions = edits.interactions.filter((item) => (
    indexes.people.has(item.personId) &&
    (item.opportunityId === undefined || indexes.opportunities.has(item.opportunityId))
  ))
  const followUps = new Map(records.followUps.map((item) => [item.id, item]))
  for (const item of edits.followUps) {
    if (indexes.people.has(item.personId)) followUps.set(item.id, item)
  }

  const applications = new Map(records.applications.map((item) => [item.id, item]))
  for (const item of edits.applications) {
    if (indexes.opportunities.has(item.opportunityId)) {
      applications.set(item.id, item)
    }
  }

  return {
    ...records,
    opportunities: records.opportunities.map((item) => {
      const stageId = edits.stageByOpportunity[item.id]
      return workspace.stages.has(stageId) ? { ...item, stageId } : item
    }),
    applications: [...applications.values()],
    interviews: records.interviews.map((item) => {
      const review = edits.interviewReviews[item.id]
      return review ? { ...item, status: review.status, debrief: review.debrief } : item
    }),
    companies: records.companies.map((item) => ({
      ...item,
      assessments: { ...item.assessments, ...edits.companyAssessments[item.id] },
    })),
    people: records.people.map((person) => Object.hasOwn(edits.warmthByPerson, person.id)
      ? { ...person, warmth: edits.warmthByPerson[person.id] ?? undefined }
      : person),
    interactions: [...records.interactions, ...interactions],
    followUps: [...followUps.values()],
  }
}
