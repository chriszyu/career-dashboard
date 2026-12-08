import { formatDay } from './data'
import type { Application, Gate, Opportunity, Records } from './data'

export const decisionLabels = {
  rejected: 'Declined by company',
  withdrew: 'Withdrew',
  paused: 'Role paused',
  offer: 'Offer',
  hired: 'Hired',
}

export function decisionKind(application: Application) {
  return application.decision?.kind ?? Object.keys(decisionLabels).find((key) => (
    decisionLabels[key as keyof typeof decisionLabels] === application.outcome
  )) as keyof typeof decisionLabels | undefined
}

export function applicationOpen(application: Application, opportunityClosed: boolean) {
  return !decisionKind(application) && (application.open ?? (application.outcome === 'In progress' && !opportunityClosed))
}

export function applicationOutcome(application: Application, closed: boolean) {
  const decision = decisionKind(application)
  if (decision) return decisionLabels[decision]
  return (closed || application.open === false) && !applicationOpen(application, closed) && application.outcome === 'In progress' ? 'Closed' : application.outcome
}

export function availableDeadlines(records: Records, isLead: (item: Opportunity) => boolean) {
  const submitted = new Set(records.applications.map((application) => application.opportunityId))
  return records.opportunities.filter((item): item is Opportunity & { deadline: string } => (
    !!item.deadline && isLead(item) && !submitted.has(item.id)
  ))
}

export function sortedGates(application: Application, gates: Gate[]) {
  let lastDate = application.appliedOn
  return gates.flatMap((gate) => {
    const entry = application.gateHistory.find((item) => item.gateId === gate.id)
    if (!entry || entry.date < lastDate || application.decision?.date && entry.date > application.decision.date) return []
    lastDate = entry.date
    return [{ ...gate, date: entry.date }]
  })
}

export function addMonths(value: string, months: number) {
  const date = new Date(value)
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + months, 1)
  const last = new Date(date)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  date.setUTCDate(Math.min(day, last.getUTCDate()))
  return date.toISOString().slice(0, 10)
}

export function reapplyTiming(records: Records, opportunity: Opportunity, date: string, isClosed: (item: Opportunity) => boolean) {
  const employer = records.companies.find((company) => company.id === opportunity.companyId)
  const companyRoles = new Map(records.opportunities.filter((item) => item.companyId === opportunity.companyId).map((item) => [item.id, item]))
  const policy = employer?.reapplyPolicy
  const companyHistory = records.applications.toReversed().filter((item) => companyRoles.has(item.opportunityId))
    .toSorted((a, b) => b.appliedOn.localeCompare(a.appliedOn))
  const sameRole = (application: Application) => {
    const role = companyRoles.get(application.opportunityId)
    return role?.id === opportunity.id || !!opportunity.roleKey && role?.roleKey === opportunity.roleKey
  }
  const applicable = policy?.scope === 'company' ? companyHistory : companyHistory.filter(sameRole)
  const latest = applicable[0]
  const detail = { policy, companyHistory, latest, reviewOn: undefined as string | undefined, basis: undefined as Application | undefined }
  if (!latest) {
    return { ...detail, label: companyHistory.length ? 'Prior employer history' : 'No prior applications logged' }
  }
  const active = applicable.find((item) => applicationOpen(item, isClosed(companyRoles.get(item.opportunityId)!)))
  if (active) return { ...detail, label: 'Application already in progress' }

  const declines = applicable.filter((item) => decisionKind(item) === 'rejected')
  const basis = declines.toSorted((a, b) => (b.decision?.date ?? '').localeCompare(a.decision?.date ?? ''))[0]
  const rejectedOn = basis?.decision?.date
  const missingLaterDecision = basis && applicable.some((item) => item.appliedOn >= basis.appliedOn && !decisionKind(item))
  if (!policy || !rejectedOn || missingLaterDecision || declines.some((item) => !item.decision?.date || item.decision.date > date)) {
    return { ...detail, label: 'Confirm reapplication timing' }
  }
  const reviewOn = addMonths(rejectedOn, policy.waitMonths)
  if (reviewOn > date) {
    return { ...detail, reviewOn, basis, label: 'Wait until ' + formatDay(reviewOn, { month: 'short', day: 'numeric', year: 'numeric' }) }
  }
  return { ...detail, reviewOn, basis, label: 'Wait ended · verify opening' }
}
