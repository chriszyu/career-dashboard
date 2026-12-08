import { describe, expect, it } from 'vitest'
import context from '../fixtures/product-design/context.json'
import records from '../fixtures/product-design/records.json'
import { anchorRecords, applyEdits, editsSchema, emptyEdits, parseWorkspace } from '../src/data'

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
