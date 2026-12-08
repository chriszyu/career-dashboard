import { applicationOpen, decisionKind, sortedGates } from './career'
import { applicationSourceLabels, applicationSources } from './data'
import type { Application, ApplicationSource, Gate } from './data'

const outcomes = {
  active: 'In progress',
  rejected: 'Declined',
  withdrew: 'Withdrew',
  paused: 'Role paused',
  offer: 'Offer',
  hired: 'Hired',
  unknown: 'Outcome unrecorded',
}

type Outcome = keyof typeof outcomes

type Node = {
  id: string
  label: string
  column: number
  applicationIds: string[]
  outcome?: Outcome
  source?: ApplicationSource
}

type Flow = {
  id: string
  from: string
  to: string
  applicationIds: string[]
}

export type FunnelSelection = { id: string; label: string; applicationIds: string[] }

export function buildFunnel(applications: Application[], gates: Gate[], isClosed: (item: Application) => boolean) {
  const nodes: Node[] = [
    ...applicationSources.map((source) => ({
      id: 'source:' + source, label: applicationSourceLabels[source], column: 0, applicationIds: [], source,
    })),
    { id: 'applied', label: 'Applied', column: 1, applicationIds: [] },
    ...gates.map((gate, index) => ({ id: 'gate:' + gate.id, label: gate.label, column: index + 2, applicationIds: [] })),
    ...(Object.keys(outcomes) as Outcome[]).map((outcome) => ({
      id: 'outcome:' + outcome, label: outcomes[outcome], column: gates.length + 2, applicationIds: [], outcome,
    })),
  ]
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const flows = new Map<string, Flow>()
  const metrics = gates.map((gate) => ({ gate, reached: 0, advanced: 0, rejected: 0, active: 0 }))
  const byGate = new Map(metrics.map((metric) => [metric.gate.id, metric]))
  let unknownRejectionGate = 0

  for (const application of applications) {
    const reached = sortedGates(application, gates)
    const outcome = decisionKind(application) ?? (applicationOpen(application, isClosed(application)) ? 'active' : 'unknown')
    const steps = ['source:' + (application.source ?? 'unrecorded'), 'applied', ...reached.map(({ id }) => 'gate:' + id), 'outcome:' + outcome]
    steps.forEach((step, index) => {
      byId.get(step)!.applicationIds.push(application.id)
      if (index === 0) return
      const from = steps[index - 1]
      const id = from + '>' + step
      const flow = flows.get(id) ?? { id, from, to: step, applicationIds: [] }
      flow.applicationIds.push(application.id)
      flows.set(id, flow)
    })

    if (outcome === 'rejected' && reached.length === 0) unknownRejectionGate++
    reached.forEach(({ id }, index) => {
      const metric = byGate.get(id)!
      metric.reached++
      if (index < reached.length - 1) metric.advanced++
      else if (outcome === 'rejected') metric.rejected++
      else if (outcome === 'active') metric.active++
    })
  }

  return { nodes: nodes.filter((node) => (!node.outcome && !node.source) || node.applicationIds.length), flows: [...flows.values()], metrics, unknownRejectionGate }
}

export function compareSources(funnel: ReturnType<typeof buildFunnel>, gateId: string) {
  const milestone = funnel.nodes.find((node) => node.id === 'gate:' + gateId)
  const reached = new Set(funnel.nodes.flatMap((node) => (
    milestone && !node.outcome && node.column >= milestone.column ? node.applicationIds : []
  )))
  const offers = new Set(funnel.nodes.flatMap((node) => (
    node.outcome === 'offer' || node.outcome === 'hired' ? node.applicationIds : []
  )))
  const active = new Set(funnel.nodes.find((node) => node.outcome === 'active')?.applicationIds)
  return funnel.nodes.filter((node) => node.source).map((node) => ({
    node,
    reached: node.applicationIds.filter((id) => reached.has(id)).length,
    offers: node.applicationIds.filter((id) => offers.has(id)).length,
    active: node.applicationIds.filter((id) => active.has(id)).length,
  }))
}

export function layoutFunnel(funnel: ReturnType<typeof buildFunnel>, applicationCount: number) {
  const endColumn = Math.max(...funnel.nodes.map((item) => item.column))
  const appliedX = 252
  const width = Math.max(1080, (endColumn - 1) * 132 + appliedX + 148)
  const unit = Math.min(18, 200 / Math.max(1, applicationCount))
  const outcomeGap = 20
  const top = 78
  const barWidth = 9
  let nextOutcome = top
  let nextSource = top

  const nodes = funnel.nodes.map((node) => {
    const height = node.applicationIds.length * unit
    const x = node.source ? 165 : appliedX + (node.column - 1) / Math.max(1, endColumn - 1) * (width - 148 - appliedX)
    const y = node.source ? nextSource : node.outcome ? nextOutcome : top
    if (node.source) nextSource += height + 16
    if (node.outcome) nextOutcome += height + outcomeGap
    return { ...node, x, y, height, incomingY: y, outgoingY: y }
  })
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const flows = funnel.flows.map((flow) => ({ ...flow, sourceY: 0, targetY: 0, thickness: flow.applicationIds.length * unit }))
  const column = (id: string) => byId.get(id)!.column

  // Reserve the top of each stage bar for the continuous route through its nearest neighbour.
  for (const flow of flows.toSorted((a, b) => column(a.to) - column(b.to) || byId.get(a.to)!.y - byId.get(b.to)!.y)) {
    const node = byId.get(flow.from)!
    flow.sourceY = node.outgoingY
    node.outgoingY += flow.thickness
  }
  for (const flow of flows.toSorted((a, b) => column(b.from) - column(a.from) || a.sourceY - b.sourceY)) {
    const node = byId.get(flow.to)!
    flow.targetY = node.incomingY
    node.incomingY += flow.thickness
  }

  const exitLanes: { start: number; end: number; top: number; bottom: number }[] = []
  const routeOrder = flows.toSorted((a, b) => column(b.from) - column(a.from) || a.sourceY - b.sourceY)
  const ribbons = routeOrder.map((flow) => {
    const from = byId.get(flow.from)!
    const to = byId.get(flow.to)!
    const x1 = from.x + barWidth
    const x2 = to.x
    const mid = (x1 + x2) / 2
    const y1 = flow.sourceY
    const y2 = flow.targetY
    const bottom1 = y1 + flow.thickness
    const bottom2 = y2 + flow.thickness
    const bypassed = to.outcome ? nodes.filter((node) => node.column > from.column && node.column < to.column) : []
    const depart = x1 + 74
    const approach = x2 - 65
    let lane: number | undefined
    if (bypassed.length > 0) {
      lane = Math.max(y1, y2, ...bypassed.map((node) => node.y + node.height + 12))
      for (const previous of exitLanes.toSorted((a, b) => a.top - b.top)) {
        const sharesSpan = depart < previous.end && approach > previous.start
        if (sharesSpan && lane < previous.bottom + 5 && lane + flow.thickness + 5 > previous.top) lane = previous.bottom + 5
      }
      exitLanes.push({ start: depart, end: approach, top: lane, bottom: lane + flow.thickness })
    }
    const upper = lane === undefined
      ? ' C ' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2
      : ' C ' + (x1 + 32) + ' ' + y1 + ' ' + (depart - 30) + ' ' + lane + ' ' + depart + ' ' + lane
        + ' L ' + approach + ' ' + lane + ' C ' + (approach + 27) + ' ' + lane + ' ' + (x2 - 27) + ' ' + y2 + ' ' + x2 + ' ' + y2
    // Trace the lower edge back from the outcome so each ribbon keeps a constant width.
    const bottom = lane === undefined
      ? ' C ' + mid + ' ' + bottom2 + ' ' + mid + ' ' + bottom1 + ' ' + x1 + ' ' + bottom1
      : ' C ' + (x2 - 27) + ' ' + bottom2 + ' ' + (approach + 27) + ' ' + (lane + flow.thickness) + ' ' + approach + ' ' + (lane + flow.thickness)
        + ' L ' + depart + ' ' + (lane + flow.thickness) + ' C ' + (depart - 30) + ' ' + (lane + flow.thickness) + ' ' + (x1 + 32) + ' ' + bottom1 + ' ' + x1 + ' ' + bottom1
    const path = 'M ' + x1 + ' ' + y1 + upper + ' L ' + x2 + ' ' + bottom2 + bottom + ' Z'
    return { ...flow, from, to, path, lane }
  })
  const floor = Math.max(top + applicationCount * unit, nextOutcome, nextSource, ...exitLanes.map((lane) => lane.bottom))
  return { nodes, ribbons, width, height: floor + 24, barWidth }
}
