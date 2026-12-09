import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, RefObject } from 'react'
import { Empty, Panel, SelectControl } from './controls'
import { formatDay, interviewDebriefSchema, interviewDimensions, upcomingInterview } from './data'
import type { Interview, InterviewDebrief, InterviewReview } from './data'
import type { Model } from './views'

const rubric = {
  'answer-fit': {
    label: 'Answer fit',
    anchors: ['Missed the question', 'Answered after prompting', 'Answered directly with a relevant example'],
  },
  ownership: {
    label: 'Ownership and evidence',
    anchors: ['Left my role or outcome unclear', 'Named my role or cited a result', 'Connected my own action to an observed result'],
  },
  'follow-up': {
    label: 'Reasoning under follow-up',
    anchors: ['Repeated the conclusion', 'Explained a reason when prompted', 'Explained a trade-off and what could change my decision'],
  },
} satisfies Record<typeof interviewDimensions[number], { label: string; anchors: [string, string, string] }>

export function comparableDebrief(item: Interview, interviews: Interview[], date: string) {
  if (!item.gateId) return undefined
  return interviews.filter((candidate) => candidate.id !== item.id && candidate.debrief &&
    candidate.gateId === item.gateId && candidate.date <= date && candidate.date < item.date)
    .sort((left, right) => right.date.localeCompare(left.date))[0]
}

export type SaveInterviewReview = (item: Interview, review: InterviewReview, onSaved?: () => void) => void

export function InterviewReviewPanel({ item, model, onSave }: {
  item: Interview
  model: Model
  onSave: SaveInterviewReview
}) {
  const [editing, setEditing] = useState<Interview | null>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const restoreButton = useRef<HTMLButtonElement>(null)
  const focusAfterUpdate = useRef<RefObject<HTMLButtonElement | null> | null>(null)
  const held = item.status === 'held'
  const upcoming = upcomingInterview(item, model.date)
  const future = item.date > model.date
  const comparable = upcoming ? comparableDebrief(item, model.records.interviews, model.date) : undefined
  const gate = model.context.interviewGates.find(({ id }) => id === item.gateId)

  useLayoutEffect(() => {
    const target = focusAfterUpdate.current?.current
    if (target) {
      target.focus()
      focusAfterUpdate.current = null
    }
  }, [editing, item.status])

  function close() {
    focusAfterUpdate.current = editButton
    setEditing(null)
  }

  function cancelInterview() {
    onSave(item, { status: 'canceled' }, () => {
      focusAfterUpdate.current = restoreButton
    })
  }

  if (item.status === 'canceled') {
    return (
      <Panel title="Interview debrief">
        <div className="assessment-body">
          <p>This interview was canceled.</p>
          <button ref={restoreButton} className="button" type="button"
            onClick={() => onSave(item, { status: 'scheduled' }, () => {
              focusAfterUpdate.current = future ? cancelButton : confirmButton
            })}>Restore interview</button>
        </div>
      </Panel>
    )
  }

  const preparation = upcoming && (
    <Panel title="Prepare for this round" action={future && (
      <button ref={cancelButton} className="button" type="button" onClick={cancelInterview}>Mark canceled</button>
    )}>
      {comparable?.debrief ? <div className="assessment-body">
        <h3>Practice from your last debrief</h3>
        <p className="assessment-note">{comparable.debrief.practiceAction}</p>
        <a className="more-link" href={'#pipeline/interview/' + comparable.id}>
          {comparable.title} · {formatDay(comparable.date)}
        </a>
      </div> : gate?.focus ? <p className="panel-copy">{gate.focus}</p> : <Empty>No preparation notes for this round.</Empty>}
    </Panel>
  )

  if (upcoming && future) return preparation

  return (
    <>
      {preparation}
      <Panel title="Interview debrief" action={held && !editing && (
        <button ref={editButton} className="button" type="button" onClick={() => setEditing(item)}>
          {item.debrief ? 'Edit debrief' : 'Write debrief'}
        </button>
      )}>
        {!held && (
          <div className="assessment-body">
            <p>Confirm that the interview took place before writing a debrief.</p>
            <button ref={confirmButton} className="button" type="button" onClick={() => onSave(item, { status: 'held' }, () => {
              setEditing({ ...item, status: 'held' })
            })}>Confirm interview took place</button>
            <button className="button" type="button" onClick={cancelInterview}>Mark canceled</button>
          </div>
        )}
        {held && (editing ? (
          <DebriefForm debrief={editing.debrief} onCancel={close}
            onSubmit={(debrief) => onSave(editing, { status: 'held', debrief }, close)} />
        ) : item.debrief ? <DebriefReadout debrief={item.debrief} /> : <Empty>No debrief written yet.</Empty>)}
      </Panel>
    </>
  )
}

function DebriefReadout({ debrief }: { debrief: InterviewDebrief }) {
  return (
    <div className="assessment-body">
      <div className="practice-note">
        <h3>Practice next</h3>
        <p className="assessment-note">{debrief.practiceAction}</p>
      </div>
      <dl className="assessment-facts">
        {interviewDimensions.map((key) => {
          const value = debrief.ratings[key]
          return <div key={key}><dt>{rubric[key].label}</dt><dd>{value ? value + ' · ' + rubric[key].anchors[value - 1] : 'Not observed'}</dd></div>
        })}
      </dl>
      <h3>Observed moment</h3>
      <p className="assessment-note">{debrief.observedMoment}</p>
      {debrief.excerpt && <><h3>Excerpt or supporting note</h3><p className="assessment-note">{debrief.excerpt}</p></>}
      {debrief.feedback && <><h3>Interviewer feedback</h3><p className="assessment-note">{debrief.feedback.note}</p><p className="panel-meta">{debrief.feedback.source}</p></>}
    </div>
  )
}

function DebriefForm({ debrief, onSubmit, onCancel }: {
  debrief?: InterviewDebrief
  onSubmit: (debrief: InterviewDebrief) => void
  onCancel: () => void
}) {
  const name = useId()
  const [error, setError] = useState('')
  const support = useRef<HTMLDetailsElement>(null)
  const [missingFeedbackField, setMissingFeedbackField] = useState<'feedback-note' | 'feedback-source' | null>(null)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key: string) => String(fields.get(key) ?? '').trim()
    const ratings = Object.fromEntries(interviewDimensions.flatMap((key) => (
      value(key) ? [[key, Number(value(key))]] : []
    )))
    const source = value('feedback-source')
    const note = value('feedback-note')
    if (Boolean(source) !== Boolean(note)) {
      const field = source ? 'feedback-note' : 'feedback-source'
      setMissingFeedbackField(field)
      setError('Enter both the interviewer feedback and its source.')
      if (support.current) support.current.open = true
      const input = event.currentTarget.elements.namedItem(field) as HTMLElement | null
      requestAnimationFrame(() => input?.focus())
      return
    }
    setMissingFeedbackField(null)
    const result = interviewDebriefSchema.safeParse({
      ratings,
      observedMoment: value('observed-moment'),
      practiceAction: value('practice-action'),
      excerpt: value('excerpt') || undefined,
      feedback: source ? { source, note } : undefined,
    })
    if (!result.success) {
      setError('Add an observed moment and a practice action.')
      return
    }
    onSubmit(result.data)
  }

  return (
    <form className="assessment-body assessment-form" onSubmit={submit}>
      <p>Rate what you observed in this round. Leave any dimension unscored if you had no chance to demonstrate it.</p>
      {interviewDimensions.map((key, index) => (
        <label key={key}>{rubric[key].label}
          <SelectControl autoFocus={index === 0} name={key} defaultValue={debrief?.ratings[key] ?? ''}>
            <option value="">Not observed</option>
            {rubric[key].anchors.map((anchor, level) => <option key={anchor} value={level + 1}>{level + 1} · {anchor}</option>)}
          </SelectControl>
        </label>
      ))}
      <label>Observed moment<textarea name="observed-moment" rows={3} required maxLength={800} defaultValue={debrief?.observedMoment} /></label>
      <label>Practice next<textarea name="practice-action" rows={2} required maxLength={400} defaultValue={debrief?.practiceAction} /></label>
      <details ref={support} className="supporting-notes" open={debrief?.excerpt || debrief?.feedback ? true : undefined}>
        <summary>Supporting notes and feedback</summary>
        <div className="assessment-form">
          <label>Excerpt or supporting note (optional)<textarea name="excerpt" rows={3} maxLength={800} defaultValue={debrief?.excerpt} /></label>
          <label>Interviewer feedback (optional)<textarea name="feedback-note" aria-invalid={missingFeedbackField === 'feedback-note' || undefined}
            aria-describedby={missingFeedbackField === 'feedback-note' ? name + '-error' : undefined} rows={3} maxLength={800} defaultValue={debrief?.feedback?.note} /></label>
          <label>Feedback source<input name="feedback-source" aria-invalid={missingFeedbackField === 'feedback-source' || undefined}
            aria-describedby={missingFeedbackField === 'feedback-source' ? name + ' ' + name + '-error' : name} maxLength={160} defaultValue={debrief?.feedback?.source} /></label>
          <p id={name}>For example, “Recruiter email, May 18.”</p>
        </div>
      </details>
      {error && <p id={name + '-error'} className="assessment-error" role="alert">{error}</p>}
      <div className="assessment-actions">
        <button className="button primary" type="submit">Save debrief</button>
        <button className="button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
