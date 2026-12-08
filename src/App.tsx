import { useEffect, useMemo, useRef, useState } from 'react'
import { BriefcaseBusiness, Building2, LayoutDashboard, RotateCcw, UsersRound, Waypoints } from 'lucide-react'
import { PageHeading, ResetDialog } from './controls'
import { applicationSchema, applyEdits, emptyEdits, formatDay, indexRecords, today } from './data'
import type { Application, Records, Workspace } from './data'
import { ApplicationDetail } from './applications'
import type { SaveInterviewReview } from './Interviews'
import type { SaveCompanyAssessment } from './CompanyFit'
import { useWorkspaceEdits } from './storage'
import { Companies, CompanyDetail, Home, InterviewDetail, Network, OpportunityDetail, PersonDetail, Pipeline } from './views'
import type { Model, PipelineView } from './views'

const nav = [
  { id: 'home', title: 'Overview', icon: LayoutDashboard },
  { id: 'network', title: 'Network', icon: UsersRound },
  { id: 'pipeline', title: 'Pipeline', icon: BriefcaseBusiness },
  { id: 'companies', title: 'Companies', icon: Building2 },
] as const

function hash() {
  return window.location.hash.slice(1) || 'home'
}

export function App({ workspace, workspaceId }: { workspace: Workspace; workspaceId?: string }) {
  const demo = workspaceId === undefined
  const key = 'career-dashboard:v1:' + (workspaceId ?? 'demo')
  const { edits, storageAvailable, commit } = useWorkspaceEdits(key)
  const [route, setRoute] = useState(hash)
  const [resetOpen, setResetOpen] = useState(false)
  const [announcement, setAnnouncement] = useState<{ text: string; id: number } | null>(null)
  const announcementId = useRef(0)
  const main = useRef<HTMLElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)

  const records = useMemo(() => applyEdits(workspace, edits, demo), [workspace, edits, demo])
  const model = useMemo<Model>(() => ({
    context: workspace.context,
    stages: workspace.stages,
    records,
    index: indexRecords(records),
    date: today(),
  }), [workspace, records])

  useEffect(() => {
    function changeRoute() {
      setRoute(hash())
      setAnnouncement(null)
      window.scrollTo(0, 0)
      requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
    }

    window.addEventListener('hashchange', changeRoute)
    return () => window.removeEventListener('hashchange', changeRoute)
  }, [])

  useEffect(() => {
    if (!announcement) return
    const timeout = window.setTimeout(() => setAnnouncement(null), 4500)
    return () => window.clearTimeout(timeout)
  }, [announcement])

  function announce(text: string) {
    setAnnouncement({ text, id: ++announcementId.current })
  }

  function toggleFollowUp(item: Records['followUps'][number]) {
    commit((previous) => {
      const current = applyEdits(workspace, previous, demo).followUps.find((entry) => entry.id === item.id)
      if (!current) return previous

      const completed = !current.completed
      announce(completed ? 'Follow-up completed: ' + item.title : 'Follow-up reopened: ' + item.title)
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) main.current?.focus({ preventScroll: true })
      })
      return {
        ...previous,
        followUps: [...previous.followUps.filter((entry) => entry.id !== item.id), { ...current, completed }],
      }
    })
  }

  function logConversation(personId: string, note: string, date: string) {
    const item = { id: crypto.randomUUID(), personId, date, note }
    commit((previous) => ({ ...previous, interactions: [...previous.interactions, item] }))
    announce('Conversation saved.')
  }

  function scheduleFollowUp(personId: string, title: string, date: string) {
    const item = { id: crypto.randomUUID(), personId, title, dueOn: date, completed: false }
    commit((previous) => ({ ...previous, followUps: [...previous.followUps, item] }))
    announce('Follow-up scheduled: ' + title)
  }

  function updateStage(opportunityId: string, stageId: string) {
    commit((previous) => ({
      ...previous,
      stageByOpportunity: { ...previous.stageByOpportunity, [opportunityId]: stageId },
    }))
    announce('Opportunity stage updated.')
  }

  function saveApplication(item: Application, baseline?: Application) {
    commit((previous) => {
      if (baseline) {
        const current = applyEdits(workspace, previous, demo).applications.find((entry) => entry.id === item.id)
        if (!current || JSON.stringify(applicationSchema.parse(current)) !== JSON.stringify(applicationSchema.parse(baseline))) {
          announce('This record changed in another tab. Reopen it to make your edits.')
          return previous
        }
      }
      announce('Application record saved.')
      return { ...previous, applications: [...previous.applications.filter((entry) => entry.id !== item.id), item] }
    })
  }

  const saveInterviewReview: SaveInterviewReview = (item, review, onSaved) => {
    commit((previous) => {
      const current = applyEdits(workspace, previous, demo).interviews.find((entry) => entry.id === item.id)
      if (!current || current.status !== item.status || JSON.stringify(current.debrief) !== JSON.stringify(item.debrief)) {
        announce('This interview changed in another tab. Reopen it to make your edits.')
        return previous
      }
      announce(review.debrief ? 'Debrief saved.' : 'Interview status updated.')
      onSaved?.()
      return { ...previous, interviewReviews: { ...previous.interviewReviews, [item.id]: review } }
    })
  }

  const saveCompanyAssessment: SaveCompanyAssessment = (company, dimensionId, assessment, onSaved) => {
    commit((previous) => {
      const current = applyEdits(workspace, previous, demo).companies.find((entry) => entry.id === company.id)
      if (!current || JSON.stringify(current.assessments?.[dimensionId]) !== JSON.stringify(company.assessments?.[dimensionId])) {
        announce('This assessment changed in another tab. Reopen it to make your edits.')
        return previous
      }
      announce('Assessment saved.')
      onSaved()
      return {
        ...previous,
        companyAssessments: {
          ...previous.companyAssessments,
          [company.id]: { ...previous.companyAssessments[company.id], [dimensionId]: assessment },
        },
      }
    })
  }

  function closeReset() {
    setResetOpen(false)
    requestAnimationFrame(() => resetButton.current?.focus())
  }

  function resetDemo() {
    commit(emptyEdits)
    announce('Demo reset.')
    closeReset()
  }

  const [area, kind, id, extra] = route.split('/')
  const workspaceNav = nav.find((item) => item.id === area)

  function content() {
    if (extra !== undefined || !workspaceNav) return missing()
    if (area === 'home' && kind === undefined) return <Home model={model} onToggle={toggleFollowUp} />
    if (area === 'network') {
      if (kind === undefined) return <Network model={model} />
      const person = kind === 'person' && id !== undefined ? model.index.people.get(id) : undefined
      if (person) {
        return <PersonDetail person={person} model={model} onToggle={toggleFollowUp}
          onLog={logConversation} onSchedule={scheduleFollowUp} />
      }
    }
    if (area === 'companies') {
      if (kind === undefined) return <Companies model={model} />
      const company = kind === 'company' && id !== undefined ? model.index.companies.get(id) : undefined
      if (company) return <CompanyDetail company={company} model={model} onSave={saveCompanyAssessment} />
    }
    if (area === 'pipeline') {
      if (id === undefined && (kind === undefined || kind === 'interviews' || kind === 'applications')) {
        return <Pipeline model={model} view={(kind ?? 'opportunities') as PipelineView} />
      }
      if (kind === 'opportunity' && id !== undefined) {
        const opportunity = model.index.opportunities.get(id)
        if (opportunity) return <OpportunityDetail model={model} opportunity={opportunity} onStage={updateStage} onApplication={saveApplication} />
      }
      if (kind === 'application' && id !== undefined) {
        const application = model.index.applications.get(id)
        if (application) return <ApplicationDetail model={model} application={application} onSave={saveApplication} />
      }
      if (kind === 'interview' && id !== undefined) {
        const interview = records.interviews.find((item) => item.id === id)
        if (interview) return <InterviewDetail interview={interview} model={model} onSave={saveInterviewReview} />
      }
    }
    return missing()
  }

  function missing() {
    return <PageHeading title="Page unavailable">This record or view is missing. <a href="#home">Return to overview</a></PageHeading>
  }

  return (
    <div className="application">
      <a href="#workspace-content" className="skip-link" onClick={(event) => {
        event.preventDefault()
        main.current?.focus()
      }}>Skip to main content</a>
      <aside className="sidebar">
        <a className="brand" href="#home" aria-label="Career Dashboard">
          <span className="brand-mark"><Waypoints size={21} aria-hidden="true" /></span>
          <span className="brand-title">Career Dashboard</span>
        </a>
        <nav className="navigation" aria-label="Workspace">
          {nav.map(({ id: navId, title, icon: Icon }) => (
            <a key={navId} href={'#' + navId} aria-current={workspaceNav?.id === navId ? 'page' : undefined}>
              <span className="nav-icon"><Icon size={19} aria-hidden="true" /></span><span>{title}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {demo && <button ref={resetButton} className="reset-button" type="button" onClick={() => setResetOpen(true)}><RotateCcw size={17} aria-hidden="true" /><span>Reset demo</span></button>}
        </div>
      </aside>
      <div className="workspace">
        <header className="toolbar">
          <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{workspaceNav?.title ?? 'Unavailable'}</strong></div>
          <div className="toolbar-meta">
            <time dateTime={model.date}>{formatDay(model.date, { weekday: 'short', month: 'short', day: 'numeric' })}</time>
            <span className="mode-badge"><span aria-hidden="true" />{demo ? 'Fictional demo' : 'Local workspace'}</span>
          </div>
        </header>
        <main id="workspace-content" className="workspace-content" tabIndex={-1} ref={main}>
          {!storageAvailable && <div className="storage-warning" role="alert">Browser storage is unavailable. Changes will last until you leave or reload this page.</div>}
          <div className="page" key={route}>{content()}</div>
        </main>
      </div>
      <div className={announcement ? 'toast visible' : 'toast'} role="status">{announcement && <span key={announcement.id}>{announcement.text}</span>}</div>
      {resetOpen && <ResetDialog onClose={closeReset} onReset={resetDemo} />}
    </div>
  )
}
