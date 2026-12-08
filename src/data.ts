import { z } from 'zod'

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)
const text = z.string().trim().min(1)
const day = z.iso.date()
const record = z.object({ id })

const stage = record.extend({
  label: text,
  group: z.enum(['lead', 'active', 'closed']),
})
const person = record.extend({
  name: text,
  role: text,
  companyId: id.optional(),
  connection: text,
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

export const contextSchema = z.object({
  discipline: text,
  profileName: text,
  targetRoles: z.array(text).min(1),
  evaluationCriteria: z.array(text),
  stages: z.array(stage).min(1),
})
export const recordsSchema = z.object({
  anchorDate: day,
  companies: z.array(record.extend({ name: text, industry: text, summary: text })),
  people: z.array(person),
  opportunities: z.array(record.extend({
    companyId: id,
    title: text,
    stageId: id,
    contactId: id.optional(),
    deadline: day.optional(),
    source: text,
    summary: text,
  })),
  applications: z.array(record.extend({
    opportunityId: id,
    appliedOn: day,
    outcome: text,
  })),
  interviews: z.array(record.extend({
    applicationId: id,
    title: text,
    date: day,
    time: text,
    summary: text,
  })),
  interactions: z.array(interaction),
  followUps: z.array(followUp),
})

export const editsSchema = z.object({
  anchorDate: day,
  stageByOpportunity: z.record(id, id),
  interactions: z.array(interaction),
  followUps: z.array(followUp),
})

export type CareerContext = z.infer<typeof contextSchema>
export type Records = z.infer<typeof recordsSchema>
export type Edits = z.infer<typeof editsSchema>
export type Person = z.infer<typeof person>
export type Opportunity = Records['opportunities'][number]
export type Interview = Records['interviews'][number]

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

  checkUnique(context.stages, 'context.json stages')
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
  }
  for (const item of records.interviews) {
    expectReference(indexes.applications, item.applicationId, 'interviews.' + item.id + '.applicationId')
  }
  for (const item of records.interactions) {
    expectReference(indexes.people, item.personId, 'interactions.' + item.id + '.personId')
    expectReference(indexes.opportunities, item.opportunityId, 'interactions.' + item.id + '.opportunityId')
  }
  for (const item of records.followUps) {
    expectReference(indexes.people, item.personId, 'followUps.' + item.id + '.personId')
  }

  return { context, records, stages }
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
    opportunities: records.opportunities.map((item) => item.deadline
      ? { ...item, deadline: shiftDay(item.deadline, delta) }
      : item),
    applications: records.applications.map((item) => ({ ...item, appliedOn: shiftDay(item.appliedOn, delta) })),
    interviews: records.interviews.map((item) => ({ ...item, date: shiftDay(item.date, delta) })),
    interactions: records.interactions.map((item) => ({ ...item, date: shiftDay(item.date, delta) })),
    followUps: records.followUps.map((item) => ({ ...item, dueOn: shiftDay(item.dueOn, delta) })),
  }
}

export function emptyEdits(): Edits {
  return { anchorDate: today(), stageByOpportunity: {}, interactions: [], followUps: [] }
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

  return {
    ...records,
    opportunities: records.opportunities.map((item) => {
      const stageId = edits.stageByOpportunity[item.id]
      return workspace.stages.has(stageId) ? { ...item, stageId } : item
    }),
    interactions: [...records.interactions, ...interactions],
    followUps: [...followUps.values()],
  }
}
