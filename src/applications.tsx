import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BackLink, Empty, MoreLink, PageHeading, Panel, SelectControl } from './controls'
import { applicationOutcome, decisionLabels, reapplyTiming, sortedGates } from './career'
import { applicationSourceLabels, applicationSources, decisionKinds, formatDay, progressError } from './data'
import type { Application, Opportunity } from './data'
import type { Model } from './views'

const dateOptions: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
const guidanceUrl = 'https://support.greenhouse.io/hc/en-us/articles/24412757660443-Set-application-limits-for-job-posts'

function isClosed(model: Model, item: Opportunity) {
  return model.stages.get(item.stageId)?.group === 'closed'
}

function timing(model: Model, item: Opportunity) {
  return reapplyTiming(model.records, item, model.date, (opportunity) => isClosed(model, opportunity))
}

function DisplayDate({ date }: { date?: string }) {
  return date ? <time dateTime={date}>{formatDay(date, dateOptions)}</time> : <span className="unrecorded">Unrecorded</span>
}

function SourceSelect({ id, source }: { id: string; source?: Application['source'] }) {
  return (
    <SelectControl id={id} name="application-source" defaultValue={source ?? 'unrecorded'}>
      {applicationSources.map((value) => <option key={value} value={value}>{applicationSourceLabels[value]}</option>)}
    </SelectControl>
  )
}

function readSource(values: FormData) {
  return applicationSources.find((source) => source === values.get('application-source'))
}

export function ApplicationList({ model, applications }: { model: Model; applications: Application[] }) {
  const timingByOpportunity = useMemo(() => {
    const cache = new Map<string, ReturnType<typeof timing>>()
    for (const application of applications) {
      if (cache.has(application.opportunityId)) continue
      const item = model.index.opportunities.get(application.opportunityId)!
      cache.set(application.opportunityId, timing(model, item))
    }
    return cache
  }, [model, applications])
  if (applications.length === 0) return <Empty>No applications match this view.</Empty>
  return (
    <>
    <p className="scroll-hint">Scroll for outcomes, decision dates, and reapplication timing.</p>
    <div className="history-scroll" role="region" aria-label="Scrollable application history" tabIndex={0}>
      <table className="history-table">
        <thead><tr><th scope="col">Role / company</th><th scope="col">Applied</th><th scope="col">Source</th><th scope="col">Last recorded gate</th><th scope="col">Outcome</th><th scope="col">Decision date</th><th scope="col">Reapply</th></tr></thead>
        <tbody>
          {applications.toSorted((a, b) => b.appliedOn.localeCompare(a.appliedOn)).map((application) => {
            const item = model.index.opportunities.get(application.opportunityId)!
            const company = model.index.companies.get(item.companyId)!
            const reached = sortedGates(application, model.context.interviewGates).at(-1)
            const reapply = timingByOpportunity.get(application.opportunityId)!
            const closed = isClosed(model, item)
            return (
              <tr key={application.id}>
                <th scope="row"><a href={'#pipeline/application/' + application.id}>{item.title}</a><span>{company.name}</span></th>
                <td><DisplayDate date={application.appliedOn} /></td>
                <td>{applicationSourceLabels[application.source ?? 'unrecorded']}</td>
                <td>{reached?.label ?? <span className="unrecorded">Unrecorded</span>}</td>
                <td>{applicationOutcome(application, closed)}</td>
                <td><DisplayDate date={application.decision?.date} /></td>
                <td>{reapply.label}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    </>
  )
}

export function ApplicationTiming({ item, model }: { item: Opportunity; model: Model }) {
  const { companyHistory, latest, policy, reviewOn, basis, label } = timing(model, item)
  return (
    <Panel title="Prior applications & reapplication">
      <div className="application-timing">
        <p className="timing-status">{label}</p>
        {latest && (
          <p>Latest matching attempt applied <DisplayDate date={latest.appliedOn} />{latest.decision?.date && <> · {decisionLabels[latest.decision.kind]} <DisplayDate date={latest.decision.date} /></>}.</p>
        )}
        {policy && (
          <p>
            Recorded policy · {policy.waitMonths} {policy.waitMonths === 1 ? 'month' : 'months'} after rejection · {policy.scope === 'same-role' ? 'same role' : 'company-wide'}.
            {' '}{policy.sourceUrl ? <a href={policy.sourceUrl}>{policy.source}</a> : policy.source}
          </p>
        )}
        {reviewOn && basis?.decision?.date && (
          <p>Wait based on rejection <DisplayDate date={basis.decision.date} />. Review from <DisplayDate date={reviewOn} />. Confirm the policy and current opening with the hiring team.</p>
        )}
        {companyHistory.length > 0 && <p>Some applicant tracking systems can merge repeat submissions or limit when you can apply again. Review what you submitted previously and confirm how the employer handles updates. <a href={guidanceUrl}>Example from Greenhouse</a></p>}
      </div>
      {companyHistory.length > 0 && (
        <ul className="row-list">
          {companyHistory.map((application) => {
            const opportunity = model.index.opportunities.get(application.opportunityId)!
            return <li key={application.id} className="prior-attempt">
              <div className="row-text">
                <MoreLink href={'#pipeline/application/' + application.id}>{opportunity.title}</MoreLink>
                <span>Applied <DisplayDate date={application.appliedOn} /> · {applicationOutcome(application, isClosed(model, opportunity))}</span>
              </div>
              {application.decision?.date && <DisplayDate date={application.decision.date} />}
            </li>
          })}
        </ul>
      )}
    </Panel>
  )
}

export function RecordApplication({ item, model, onSave }: {
  item: Opportunity
  model: Model
  onSave: (value: Application) => void
}) {
  const [editing, setEditing] = useState(false)
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const appliedOn = String(values.get('appliedOn'))
    const notes = String(values.get('notes') ?? '').trim() || undefined
    onSave({ id: crypto.randomUUID(), opportunityId: item.id, outcome: 'In progress', open: true, appliedOn, source: readSource(values), gateHistory: [], notes })
    setEditing(false)
  }
  return editing ? (
    <form className="record-application form-row" onSubmit={save}>
      <label htmlFor="new-applied-on">Application date</label>
      <input name="appliedOn" id="new-applied-on" type="date" min="0001-01-01" max={model.date} defaultValue={model.date} required />
      <label htmlFor="new-application-source">Application source</label>
      <SourceSelect id="new-application-source" />
      <div className="record-notes">
        <label htmlFor="new-application-notes">Submission notes (optional)</label>
        <textarea name="notes" id="new-application-notes" rows={2} maxLength={800} />
      </div>
      <button className="button primary" type="submit">Save application</button>
      <button className="button secondary" type="button" onClick={() => setEditing(false)}>Cancel</button>
    </form>
  ) : <button type="button" className="button primary" onClick={() => setEditing(true)}>Record application</button>
}

export function ApplicationDetail({ application, model, onSave }: {
  application: Application
  model: Model
  onSave: (value: Application, baseline?: Application) => void
}) {
  const [baseline, setBaseline] = useState<Application | null>(null)
  const [error, setError] = useState('')
  const item = model.index.opportunities.get(application.opportunityId)!
  const company = model.index.companies.get(item.companyId)!
  const closed = isClosed(model, item)
  const gates = model.context.interviewGates

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!baseline) return
    const input = new FormData(event.currentTarget)
    const kind = decisionKinds.find((value) => value === input.get('decision'))
    const date = String(input.get('decidedOn') ?? '') || undefined
    const updated: Application = {
      ...baseline,
      appliedOn: String(input.get('appliedOn')),
      source: readSource(input),
      gateHistory: gates.flatMap((gate) => {
        const day = String(input.get('gate-' + gate.id) ?? '')
        return day ? [{ gateId: gate.id, date: day }] : []
      }),
      decision: kind ? { kind, date } : undefined,
      open: kind ? undefined : baseline.decision ? true : baseline.open,
      notes: String(input.get('notes') ?? '').trim() || undefined,
      outcome: kind ? decisionLabels[kind] : baseline.decision ? 'In progress' : baseline.outcome,
    }
    const message = progressError(updated, gates)
    if (message || (date && !kind)) {
      setError(message ?? 'Select an outcome for the decision date.')
      return
    }
    onSave(updated, baseline)
    setBaseline(null)
    setError('')
  }

  const booked = model.records.interviews.filter((interview) => interview.applicationId === application.id)
  return (
    <>
      <BackLink href="#pipeline/applications">Application history</BackLink>
      <PageHeading title={item.title} action={<MoreLink href={'#pipeline/opportunity/' + item.id}>Open opportunity</MoreLink>}>
        {company.name} · Application
      </PageHeading>
      <div className="detail-grid">
        <Panel title="Application record" action={<button type="button" className="button secondary" onClick={() => { setBaseline(baseline ? null : application); setError('') }}>{baseline ? 'Cancel edit' : 'Edit application'}</button>}>
          {baseline ? (
            <form className="progress-form" onSubmit={save} onChange={() => setError('')}>
              <label htmlFor="applied-on">Applied on</label>
              <input name="appliedOn" id="applied-on" type="date" min="0001-01-01" max={model.date} defaultValue={baseline.appliedOn} required />
              <label htmlFor="edit-application-source">Application source</label>
              <SourceSelect id="edit-application-source" source={baseline.source} />
              {gates.length > 0 && (
                <fieldset>
                  <legend>Recorded interview gates</legend>
                  <p>Enter a date for each gate you reached.</p>
                  {gates.map((gate) => <div className="gate-field" key={gate.id}>
                    <label htmlFor={'gate-' + gate.id}>{gate.label}</label>
                    <input id={'gate-' + gate.id} name={'gate-' + gate.id} type="date" min="0001-01-01" max={model.date}
                      defaultValue={baseline.gateHistory.find((step) => step.gateId === gate.id)?.date ?? ''} />
                  </div>)}
                </fieldset>
              )}
              <label htmlFor="application-outcome">Decision</label>
              <SelectControl name="decision" id="application-outcome" defaultValue={baseline.decision?.kind ?? ''}>
                <option value="">No recorded decision</option>
                {decisionKinds.map((kind) => <option value={kind} key={kind}>{decisionLabels[kind]}</option>)}
              </SelectControl>
              <label htmlFor="application-decision-date">Decision date (if known)</label>
              <input name="decidedOn" id="application-decision-date" type="date" min="0001-01-01" max={model.date} defaultValue={baseline.decision?.date ?? ''} />
              <label htmlFor="application-notes">Submission and feedback notes (optional)</label>
              <textarea name="notes" id="application-notes" rows={3} maxLength={800} defaultValue={baseline.notes} />
              {error && <p className="field-error" role="alert">{error}</p>}
              <button type="submit" className="button primary">Save progress</button>
            </form>
          ) : (
            <dl className="facts">
              <div><dt>Applied</dt><dd><DisplayDate date={application.appliedOn} /></dd></div>
              <div><dt>Application source</dt><dd>{applicationSourceLabels[application.source ?? 'unrecorded']}</dd></div>
              <div><dt>Outcome</dt><dd>{applicationOutcome(application, closed)}</dd></div>
              <div><dt>Decision date</dt><dd><DisplayDate date={application.decision?.date} /></dd></div>
              {application.notes && <div><dt>Submission and feedback notes</dt><dd className="application-notes">{application.notes}</dd></div>}
              <div><dt>Last recorded gate</dt><dd>{sortedGates(application, gates).at(-1)?.label ?? 'Unrecorded'}</dd></div>
            </dl>
          )}
        </Panel>
        <Panel title="Process history">
          <ol className="process-history">
            <li><strong>Applied</strong><DisplayDate date={application.appliedOn} /></li>
            {sortedGates(application, gates).map((gate) => <li key={gate.id}><strong>{gate.label}</strong><DisplayDate date={gate.date} /></li>)}
            {application.decision && <li><strong>{decisionLabels[application.decision.kind]}</strong><DisplayDate date={application.decision.date} /></li>}
          </ol>
          {progressError(application, gates) && <p className="panel-copy">Some recorded gates or dates need review for the current workspace. Check this application and its gate configuration.</p>}
          {booked.length > 0 && <div className="application-interviews">
            <h3>Interview records</h3>
            {booked.map((interview) => <MoreLink href={'#pipeline/interview/' + interview.id} key={interview.id}>{interview.title}</MoreLink>)}
          </div>}
        </Panel>
        <ApplicationTiming item={item} model={model} />
      </div>
    </>
  )
}
