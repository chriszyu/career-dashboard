import { useState } from 'react'
import {
  ArrowUpRight, BriefcaseBusiness, Building2, CalendarDays, ChevronRight,
  ClipboardList, Clock3, MessageCircle, Plus, Search, UsersRound,
} from 'lucide-react'
import {
  Avatar, BackLink, CompleteButton, Empty, MoreLink, PageHeading, Panel, PersonEditor, RatingDots, SelectControl,
} from './controls'
import { applicationOutcome, availableDeadlines, sortedGates } from './career'
import { ApplicationList, ApplicationTiming, RecordApplication } from './applications'
import { Funnel } from './Funnel'
import { Planner } from './Planner'
import { InterviewReviewPanel, comparableDebrief } from './Interviews'
import type { SaveInterviewReview } from './Interviews'
import { CompanyComparison, CompanyFit } from './CompanyFit'
import type { SaveCompanyAssessment } from './CompanyFit'
import { buildFunnel } from './funnel-model'
import type { FunnelSelection } from './funnel-model'
import { applicationSourceLabels, formatDay, indexRecords, shiftDay, upcomingInterview } from './data'
import type { Application, Interview, Opportunity, Person, Records, Workspace } from './data'

export type Model = {
  context: Workspace['context']
  stages: Workspace['stages']
  records: Records
  index: ReturnType<typeof indexRecords>
  date: string
}

type FollowUp = Records['followUps'][number]

const personUrl = (id: string) => '#network/person/' + id
const companyUrl = (id: string) => '#companies/company/' + id
const opportunityUrl = (id: string) => '#pipeline/opportunity/' + id
const warmthLabels = ['New contact', 'Acquainted', 'Two-way connection', 'Warm relationship', 'Trusted relationship']
const interviewUrl = (id: string) => '#pipeline/interview/' + id

function matches(search: string, ...values: (string | undefined)[]) {
  const terms = search.trim().toLowerCase().split(/\s+/)
  const content = values.filter(Boolean).join(' ').toLowerCase()
  return terms.every((term) => content.includes(term))
}

function SearchField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="search">
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

function CompanyMark() {
  return <span className="company-mark"><Building2 size={18} aria-hidden="true" /></span>
}

function StageBadge({ model, opportunity }: { model: Model; opportunity: Opportunity }) {
  const stage = model.stages.get(opportunity.stageId)!
  return <span className={'badge stage-' + stage.group}>{stage.label}</span>
}

function DateTile({ date }: { date: string }) {
  return (
    <time dateTime={date} className="date-tile" aria-label={formatDay(date, { month: 'long', day: 'numeric', year: 'numeric' })}>
      <span>{formatDay(date, { month: 'short' })}</span>
      <strong>{formatDay(date, { day: 'numeric' })}</strong>
    </time>
  )
}

function OpportunityList({ opportunities, model }: { opportunities: Opportunity[]; model: Model }) {
  if (opportunities.length === 0) return <Empty>No opportunities to show.</Empty>
  return (
    <ul className="row-list">
      {opportunities.map((item) => (
        <li key={item.id}>
          <a className="record-row opportunity-row" href={opportunityUrl(item.id)}>
            <CompanyMark />
            <span className="row-text"><strong>{item.title}</strong><span>{model.index.companies.get(item.companyId)!.name}</span></span>
            <span className="row-source">{item.source}</span>
            <StageBadge model={model} opportunity={item} />
            <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  )
}

function InterviewList({ interviews, model, reviews = false, empty = 'No interviews scheduled.' }: {
  interviews: Interview[]; model: Model; reviews?: boolean; empty?: string
}) {
  if (interviews.length === 0) return <Empty>{empty}</Empty>
  return (
    <ul className="row-list">
      {interviews.map((item) => {
        const application = model.index.applications.get(item.applicationId)!
        const opportunity = model.index.opportunities.get(application.opportunityId)!
        const upcoming = reviews && upcomingInterview(item, model.date)
        const comparable = upcoming && comparableDebrief(item, model.records.interviews, model.date)
        const ratings = Object.values(item.debrief?.ratings ?? {})
        const score = ratings.length ? Math.round(2 * ratings.reduce((sum, value) => sum + value, 0) / ratings.length - 1) : undefined
        return (
          <li key={item.id}>
            <a className={'record-row interview-row' + (reviews && item.debrief ? ' reviewed-row' : '')} href={interviewUrl(item.id)}>
              <DateTile date={item.date} />
              <span className="row-text">
                <strong>{item.title}</strong>
                <span>{model.index.companies.get(opportunity.companyId)!.name} · {item.time}</span>
                {comparable && <span className="review-row-note">Practice step from a past round</span>}
                {reviews && !upcoming && item.status !== 'canceled' && (
                  <span className="review-row-note">{item.debrief ? 'Practice next · ' + item.debrief.practiceAction : item.status === 'held' ? 'Ready to debrief' : 'Attendance unconfirmed'}</span>
                )}
              </span>
              {reviews && item.debrief && <RatingDots value={score}
                label={score ? 'Self-review ' + score + ' of 5 · ' + ratings.length + ' of 3 dimensions rated' : 'No dimensions rated'}
                caption={score ? 'Self-review ' + score + '/5' + (ratings.length < 3 ? ' · ' + ratings.length + ' rated' : '') : 'Unrated'} />}
              <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function FollowUpList({ items, model, withPerson, onToggle }: {
  items: FollowUp[]
  model: Model
  withPerson?: boolean
  onToggle: (item: FollowUp) => void
}) {
  if (items.length === 0) return <Empty>No follow-ups to show.</Empty>
  return (
    <ul className="row-list">
      {items.map((item) => {
        const person = model.index.people.get(item.personId)!
        const due = item.dueOn === model.date ? 'Today' : formatDay(item.dueOn)
        const overdue = item.dueOn < model.date && !item.completed
        const dueClass = item.dueOn <= model.date && !item.completed ? ' is-due' : ''
        return (
          <li className="follow-up-row" key={item.id}>
            {withPerson && <Avatar id={person.id} name={person.name} />}
            <div className="row-text">
              {withPerson
                ? <a href={personUrl(person.id)}><strong>{item.title}</strong></a>
                : <strong>{item.title}</strong>}
              {withPerson && <span>{person.name} · {person.connection}</span>}
              {item.completed && <span>Completed</span>}
            </div>
            <span className={'due-date' + dueClass}>
              {overdue && <span>Overdue</span>}
              <time dateTime={item.dueOn}>{due}</time>
            </span>
            <CompleteButton title={item.title} completed={item.completed} onClick={() => onToggle(item)} />
          </li>
        )
      })}
    </ul>
  )
}

function PeopleList({ people, model, showWarmth = false }: { people: Person[]; model: Model; showWarmth?: boolean }) {
  if (people.length === 0) return <Empty>No people match this view.</Empty>
  const lastByPerson = new Map<string, string>()
  for (const item of model.records.interactions) {
    const previous = lastByPerson.get(item.personId)
    if (!previous || item.date > previous) lastByPerson.set(item.personId, item.date)
  }
  return (
    <ul className="row-list">
      {people.map((person) => {
        const company = person.companyId ? model.index.companies.get(person.companyId) : undefined
        const last = lastByPerson.get(person.id)
        return (
          <li key={person.id}>
            <a href={personUrl(person.id)} className={'record-row people-row' + (showWarmth ? ' warmth-row' : '')}>
              <Avatar id={person.id} name={person.name} />
              <span className="row-text"><strong>{person.name}</strong><span>{[person.role, company?.name].filter(Boolean).join(' · ')}</span></span>
              {showWarmth && <RatingDots value={person.warmth}
                label={person.warmth ? 'Warmth ' + person.warmth + ' of 5 · ' + warmthLabels[person.warmth - 1] : 'Warmth unrated'}
                caption={person.warmth ? warmthLabels[person.warmth - 1] : 'Unrated'} />}
              <span className="row-source">{last ? 'Last spoke ' + formatDay(last) : 'No conversation logged'}</span>
              <span className="badge neutral">{person.connection}</span>
              <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function Home({ model, onToggle }: { model: Model; onToggle: (item: FollowUp) => void }) {
  const { records, context, date, stages } = model
  const pending = records.followUps.filter((item) => !item.completed)
    .sort((left, right) => left.dueOn.localeCompare(right.dueOn))
  const open = records.opportunities.filter((item) => stages.get(item.stageId)!.group !== 'closed')
  const upcoming = records.interviews.filter((item) => upcomingInterview(item, date))
    .sort((left, right) => left.date.localeCompare(right.date))
  const deadlines = availableDeadlines(records, (item) => stages.get(item.stageId)?.group === 'lead')
    .filter((item) => item.deadline >= date)
    .sort((left, right) => left.deadline.localeCompare(right.deadline))
  const summaries = [
    { label: 'People in your network', count: records.people.length, href: '#network', icon: UsersRound, tone: 'lilac' },
    { label: 'Open opportunities', count: open.length, href: '#pipeline', icon: BriefcaseBusiness, tone: 'sand' },
    { label: 'Applications on record', count: records.applications.length, href: '#pipeline/applications', icon: ClipboardList, tone: 'sage' },
  ]

  return (
    <>
      <PageHeading title="Career overview">{context.profileName} <span aria-hidden="true">·</span> {context.discipline}</PageHeading>
      <div className="summary-grid">
        {summaries.map(({ label, count, href, icon: Icon, tone }) => (
          <a className="summary-card" href={href} key={label}>
            <span className={'summary-icon ' + tone}><Icon size={20} aria-hidden="true" /></span>
            <span className="summary-text"><strong>{count}</strong><span>{label}</span></span>
            <ArrowUpRight size={16} className="row-arrow" aria-hidden="true" />
          </a>
        ))}
      </div>
      <div className="home-grid">
        <Panel title="Keep in touch" className="relationship-panel" action={<span className="count-label">{pending.length} open</span>}>
          <FollowUpList items={pending} model={model} withPerson onToggle={onToggle} />
          <div className="panel-footer"><MoreLink href="#network">Open network</MoreLink></div>
        </Panel>
        <Panel title="Upcoming interviews" action={<CalendarDays className="panel-icon" size={19} aria-hidden="true" />}>
          <InterviewList interviews={upcoming.slice(0, 3)} model={model} />
          {deadlines.length > 0 && (
            <div className="deadline-section">
              <h3>Application deadlines</h3>
              <ul className="row-list">
                {deadlines.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <a className="record-row interview-row" href={opportunityUrl(item.id)}>
                      <DateTile date={item.deadline} />
                      <span className="row-text"><strong>{item.title}</strong><span>{model.index.companies.get(item.companyId)!.name}</span></span>
                      <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="panel-footer"><MoreLink href="#pipeline/interviews">View interviews</MoreLink></div>
        </Panel>
      </div>
      <div className="overview-plan"><Planner key={date} model={model} /></div>
      <Panel title="Open opportunities" action={<MoreLink href="#pipeline">View pipeline</MoreLink>}>
        <OpportunityList opportunities={open.slice(0, 5)} model={model} />
      </Panel>
    </>
  )
}

export function Network({ model }: { model: Model }) {
  const [search, setSearch] = useState('')
  const shown = model.records.people.filter((person) => matches(search, person.name, person.role, person.connection,
    person.companyId ? model.index.companies.get(person.companyId)?.name : undefined))
  return (
    <>
      <PageHeading title="Network" action={<SearchField label="Search people" value={search} onChange={setSearch} />}>
        Professional relationships, conversations, and follow-ups.
      </PageHeading>
      <Panel title="People" action={<span className="count-label" role="status">{shown.length} shown</span>}>
        <PeopleList model={model} people={shown} showWarmth />
      </Panel>
    </>
  )
}

export function PersonDetail({ person, model, onLog, onSchedule, onToggle, onWarmth }: {
  person: Person
  model: Model
  onLog: (personId: string, note: string, date: string) => void
  onSchedule: (personId: string, title: string, date: string) => void
  onToggle: (item: FollowUp) => void
  onWarmth: (personId: string, value: number | null) => void
}) {
  const [editor, setEditor] = useState<'conversation' | 'followUp' | null>(null)
  const company = person.companyId ? model.index.companies.get(person.companyId) : undefined
  const interactions = model.records.interactions.filter((item) => item.personId === person.id)
    .sort((left, right) => right.date.localeCompare(left.date))
  const followUps = model.records.followUps.filter((item) => item.personId === person.id)
    .sort((left, right) => Number(left.completed) - Number(right.completed) || left.dueOn.localeCompare(right.dueOn))
  const linkedOpportunityIds = new Set(interactions.map((item) => item.opportunityId))
  const opportunities = model.records.opportunities.filter((item) => (
    item.contactId === person.id || linkedOpportunityIds.has(item.id)
  ))

  return (
    <>
      <BackLink href="#network">Network</BackLink>
      <div className="person-heading">
        <Avatar name={person.name} id={person.id} size="large" />
        <PageHeading title={person.name}>{person.role}{company && <> · <a href={companyUrl(company.id)}>{company.name}</a></>}</PageHeading>
        <button type="button" className="button primary" onClick={() => setEditor('conversation')}><Plus size={17} /> Log conversation</button>
      </div>
      <div className="detail-grid">
        <Panel title="Conversation history">
          {interactions.length === 0 && <Empty>No conversations logged.</Empty>}
          <ul className="timeline">
            {interactions.map((item) => (
              <li key={item.id}>
                <span className="timeline-icon"><MessageCircle size={17} aria-hidden="true" /></span>
                <div>
                  <time dateTime={item.date}>{formatDay(item.date, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
                  <p>{item.note}</p>
                  {item.opportunityId && <MoreLink href={opportunityUrl(item.opportunityId)}>{model.index.opportunities.get(item.opportunityId)?.title}</MoreLink>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Relationship">
          <dl className="facts">
            <div><dt>How you know each other</dt><dd>{person.connection}</dd></div>
            <div><dt>Contact channel</dt><dd>{person.channel}</dd></div>
            <div>
              <dt><label htmlFor="person-warmth">Relationship warmth</label></dt>
              <dd><SelectControl id="person-warmth" value={person.warmth ?? ''} onChange={(event) => {
                const value = event.target.value
                onWarmth(person.id, value ? Number(value) : null)
              }}>
                <option value="">Unrated</option>
                {warmthLabels.map((label, index) => <option key={label} value={index + 1}>{index + 1} · {label}</option>)}
              </SelectControl></dd>
            </div>
          </dl>
          {person.notes && <p className="panel-copy">{person.notes}</p>}
        </Panel>
        <Panel title="Follow-ups" action={<button type="button" className="button secondary" onClick={() => setEditor('followUp')}><Plus size={16} /> Schedule follow-up</button>}>
          <FollowUpList items={followUps} model={model} onToggle={onToggle} />
        </Panel>
        {opportunities.length > 0 && <Panel title="Related opportunities"><OpportunityList opportunities={opportunities} model={model} /></Panel>}
      </div>
      {editor === 'conversation' && (
        <PersonEditor kind="conversation" personName={person.name} defaultDay={model.date}
          onClose={() => setEditor(null)}
          onSave={(note, date) => { onLog(person.id, note, date); setEditor(null) }} />
      )}
      {editor === 'followUp' && (
        <PersonEditor kind="followUp" personName={person.name} defaultDay={shiftDay(model.date, 7)}
          onClose={() => setEditor(null)}
          onSave={(title, date) => { onSchedule(person.id, title, date); setEditor(null) }} />
      )}
    </>
  )
}

export type PipelineView = 'opportunities' | 'interviews' | 'applications'

export function Pipeline({ model, view }: { model: Model; view: PipelineView }) {
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [selectedPath, setSelectedPath] = useState<Pick<FunnelSelection, 'id' | 'label'> | null>(null)
  const { records, index } = model
  const shown = records.opportunities.filter((item) => (
    (stage === '' || item.stageId === stage) && matches(search, item.title, index.companies.get(item.companyId)?.name, item.source)
  ))
  const funnel = view === 'applications' ? buildFunnel(records.applications, model.context.interviewGates, (application) => {
    const item = index.opportunities.get(application.opportunityId)!
    return model.stages.get(item.stageId)?.group === 'closed'
  }) : null
  const path = funnel?.nodes.find(({ id }) => id === selectedPath?.id) ?? funnel?.flows.find(({ id }) => id === selectedPath?.id)
  const selection = selectedPath && { ...selectedPath, applicationIds: path?.applicationIds ?? [] }
  const selected = selection ? records.applications.filter((item) => selection.applicationIds.includes(item.id)) : records.applications
  const history = historySearch.trim() ? selected.filter((application) => {
    const item = index.opportunities.get(application.opportunityId)!
    const company = index.companies.get(item.companyId)
    const gate = sortedGates(application, model.context.interviewGates).at(-1)
    return matches(historySearch, item.title, company?.name, applicationSourceLabels[application.source ?? 'unrecorded'],
      gate?.label, applicationOutcome(application, model.stages.get(item.stageId)?.group === 'closed'))
  }) : selected
  const interviews = records.interviews.toSorted((left, right) => left.date.localeCompare(right.date))
  const activeInterviews = interviews.filter((item) => upcomingInterview(item, model.date))
  const previousInterviews = interviews.filter((item) => !upcomingInterview(item, model.date)).reverse()
  const tabs = [
    { title: 'Opportunities', id: 'opportunities', href: '#pipeline' },
    { title: 'Interviews', id: 'interviews', href: '#pipeline/interviews' },
    { title: 'Application history', id: 'applications', href: '#pipeline/applications' },
  ]
  return (
    <>
      <PageHeading title={view === 'interviews' ? 'Interviews' : 'Pipeline'}>{view === 'interviews' ? 'Prepare for your next round and review how past interviews went.' : 'Target roles · ' + model.context.targetRoles.join(' · ')}</PageHeading>
      <nav className="view-tabs" aria-label="Pipeline views">
        {tabs.map((tab) => <a href={tab.href} key={tab.id} aria-current={view === tab.id ? 'page' : undefined}>{tab.title}</a>)}
      </nav>
      {view === 'opportunities' && (
        <Panel title="Opportunities" action={
          <div className="array-controls">
            <SearchField label="Search opportunities" value={search} onChange={setSearch} />
            <SelectControl aria-label="Filter by stage" value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="">All stages</option>
              {model.context.stages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </SelectControl>
          </div>
        }>
          <OpportunityList model={model} opportunities={shown} />
        </Panel>
      )}
      {view === 'interviews' && (
        <div className="stack">
          <Panel title="Upcoming"><InterviewList model={model} interviews={activeInterviews} reviews /></Panel>
          <Panel title="Needs debrief"><InterviewList model={model} reviews empty="No interviews awaiting a debrief."
            interviews={previousInterviews.filter((item) => !item.debrief && item.status !== 'canceled')} /></Panel>
          <Panel title="Reviewed"><InterviewList model={model} reviews empty="No debriefs written yet."
            interviews={previousInterviews.filter((item) => item.debrief)} /></Panel>
          {previousInterviews.some((item) => item.status === 'canceled') && (
            <Panel title="Canceled"><InterviewList model={model} interviews={previousInterviews.filter((item) => item.status === 'canceled')} /></Panel>
          )}
        </div>
      )}
      {funnel && (
        <div className="stack">
          <Funnel model={model} funnel={funnel} selection={selection} onSelect={setSelectedPath} />
          <Panel title="Application history" action={<div className="array-controls history-controls">
            {(selection || historySearch.trim()) && <span className="panel-meta" role="status">{selection && selection.label + ' · '}{history.length} shown</span>}
            <SearchField label="Search application history" value={historySearch} onChange={setHistorySearch} />
          </div>}>
            <ApplicationList model={model} applications={history} />
          </Panel>
        </div>
      )}
    </>
  )
}

export function OpportunityDetail({ opportunity, model, onStage, onApplication }: {
  opportunity: Opportunity
  model: Model
  onStage: (opportunityId: string, stage: string) => void
  onApplication: (value: Application) => void
}) {
  const { index, records } = model
  const company = index.companies.get(opportunity.companyId)!
  const contactIds = new Set([
    opportunity.contactId,
    ...records.interactions.filter((item) => item.opportunityId === opportunity.id).map((item) => item.personId),
  ])
  const people = records.people.filter((item) => contactIds.has(item.id))
  const applications = records.applications.filter((item) => item.opportunityId === opportunity.id)
  const interviews = records.interviews.filter((item) => applications.some((application) => application.id === item.applicationId))
  return (
    <>
      <BackLink href="#pipeline">Pipeline</BackLink>
      <PageHeading title={opportunity.title}><a href={companyUrl(company.id)}>{company.name}</a> · {company.industry}</PageHeading>
      <div className="detail-grid">
        <Panel title="Opportunity">
          <dl className="facts opportunity-facts">
            <div><dt><label htmlFor="opportunity-stage">Stage</label></dt><dd>
              <SelectControl id="opportunity-stage" value={opportunity.stageId} onChange={(event) => onStage(opportunity.id, event.target.value)}>
                {model.context.stages.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
              </SelectControl>
            </dd></div>
            <div><dt>Source</dt><dd>{opportunity.source}</dd></div>
            {opportunity.deadline && (
              <div><dt>Application deadline</dt><dd><time dateTime={opportunity.deadline}>{formatDay(opportunity.deadline)}</time></dd></div>
            )}
          </dl>
          <p className="panel-copy">{opportunity.summary}</p>
          <div className="panel-footer"><RecordApplication item={opportunity} model={model} onSave={onApplication} /></div>
        </Panel>
        <ApplicationTiming item={opportunity} model={model} />
        <Panel title="People"><PeopleList people={people} model={model} /></Panel>
        <Panel title="Interviews"><InterviewList model={model} interviews={interviews} /></Panel>
      </div>
    </>
  )
}

export function InterviewDetail({ interview, model, onSave }: {
  interview: Interview; model: Model; onSave: SaveInterviewReview
}) {
  const application = model.index.applications.get(interview.applicationId)!
  const opportunity = model.index.opportunities.get(application.opportunityId)!
  const company = model.index.companies.get(opportunity.companyId)!
  return (
    <>
      <BackLink href="#pipeline/interviews">Interviews</BackLink>
      <PageHeading title={interview.title}>{company.name}</PageHeading>
      <div className="stack interview-detail">
        <div className="stack"><InterviewReviewPanel item={interview} model={model} onSave={onSave} /></div>
        <Panel title="Interview details">
          <dl className="facts">
            <div><dt><Clock3 size={16} /> When</dt><dd>{formatDay(interview.date, { weekday: 'long', month: 'long', day: 'numeric' })} · {interview.time}</dd></div>
            <div><dt><BriefcaseBusiness size={16} /> Opportunity</dt><dd><a href={opportunityUrl(opportunity.id)}>{opportunity.title}</a></dd></div>
            {interview.gateId && <div><dt>Interview gate</dt><dd>{model.context.interviewGates.find((gate) => gate.id === interview.gateId)?.label}</dd></div>}
            <div><dt>Progress</dt><dd><a href={'#pipeline/application/' + application.id}>Open application record</a></dd></div>
          </dl>
          <p className="panel-copy">{interview.summary}</p>
        </Panel>
      </div>
    </>
  )
}

export function Companies({ model }: { model: Model }) {
  const [search, setSearch] = useState('')
  const shown = model.records.companies.filter((company) => matches(search, company.name, company.industry))
  return (
    <>
      <PageHeading title="Companies" action={<SearchField label="Search companies" value={search} onChange={setSearch} />}>
        Compare the companies you’re considering.
      </PageHeading>
      <Panel title="Company comparison" action={<span className="count-label" role="status">{shown.length} shown</span>}>
        <CompanyComparison companies={shown} context={model.context} benchmark={model.records.companies.find((item) => item.benchmark)} />
      </Panel>
    </>
  )
}

export function CompanyDetail({ company, model, onSave }: {
  company: Records['companies'][number]; model: Model; onSave: SaveCompanyAssessment
}) {
  const criteria = model.context.evaluationCriteria
  return (
    <>
      <BackLink href="#companies">Companies</BackLink>
      <PageHeading title={company.name}>{company.industry}</PageHeading>
      <div className="detail-grid company-detail">
        <CompanyFit company={company} context={model.context} date={model.date} onSave={onSave} />
        <div className="stack">
          <Panel title="About the team">
            <p className="panel-copy">{company.summary}</p>
            {criteria.length > 0 && <dl className="facts"><div><dt>Profile notes</dt><dd>{criteria.join(' · ')}</dd></div></dl>}
          </Panel>
          <Panel title="People at this company"><PeopleList people={model.records.people.filter((item) => item.companyId === company.id)} model={model} /></Panel>
          <Panel title="Opportunities"><OpportunityList opportunities={model.records.opportunities.filter((item) => item.companyId === company.id)} model={model} /></Panel>
        </div>
      </div>
    </>
  )
}
