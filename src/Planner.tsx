import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { CalendarDays } from 'lucide-react'
import { Empty, MoreLink, Panel } from './controls'
import { addMonths, availableDeadlines, reapplyTiming } from './career'
import { formatDay, shiftDay, upcomingInterview } from './data'
import type { Model } from './views'
import { hiringOutlook, MarketEvidence } from './MarketPulse'

type PlanEvent = {
  id: string
  title: string
  kind: string
  start: string
  end: string
  reason: string
  link?: string
}

const categories = { outreach: 'Outreach', preparation: 'Preparation', research: 'Research' }
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function plannerWindow(date: string) {
  const last = shiftDay(addMonths(date, 6), -1)
  const months = Array.from({ length: 7 }, (_, index) => addMonths(date.slice(0, 7) + '-01', index))
    .filter((month) => month <= last)
  return { first: date, months, last }
}

function eventsFor(model: Model): PlanEvent[] {
  const { records, index, date, stages } = model
  const isClosed = (item: RecordsOpportunity) => stages.get(item.stageId)?.group === 'closed'
  const events: PlanEvent[] = [
    ...records.planWindows.map((item) => ({
      id: 'window-' + item.id, title: item.title, kind: 'Suggested ' + categories[item.kind].toLowerCase(),
      start: item.startsOn, end: item.endsOn, reason: item.reason,
    })),
    ...records.followUps.filter((item) => !item.completed).map((item) => ({
      id: 'follow-up-' + item.id, title: item.title, kind: 'Follow-up',
      start: item.dueOn, end: item.dueOn, reason: 'You set a follow-up with ' + index.people.get(item.personId)!.name + '.',
      link: '#network/person/' + item.personId,
    })),
    ...records.interviews.filter((item) => upcomingInterview(item, date)).map((item) => ({
      id: 'interview-' + item.id, title: item.title, kind: 'Scheduled interview',
      start: item.date, end: item.date, reason: item.summary, link: '#pipeline/interview/' + item.id,
    })),
    ...availableDeadlines(records, (item) => stages.get(item.stageId)?.group === 'lead').map((item) => ({
      id: 'deadline-' + item.id, title: item.title, kind: 'Application deadline',
      start: item.deadline, end: item.deadline, reason: 'Recorded deadline for ' + index.companies.get(item.companyId)!.name + '.',
      link: '#pipeline/opportunity/' + item.id,
    })),
  ]
  const added = new Set<string>()
  for (const item of records.opportunities.toSorted((a, b) => Number(isClosed(a)) - Number(isClosed(b)))) {
    const timing = reapplyTiming(records, item, date, isClosed)
    if (!timing.reviewOn || timing.reviewOn < date || !timing.basis || added.has(timing.basis.id)) continue
    added.add(timing.basis.id)
    events.push({
      id: 'reapply-' + timing.basis.id, title: 'Check reapplication timing · ' + item.title,
      kind: 'Policy review · ' + index.companies.get(item.companyId)!.name, start: timing.reviewOn, end: timing.reviewOn,
      reason: 'The recorded wait ends here. Confirm the employer’s policy, check for a current opening, and review your earlier application.',
      link: '#pipeline/opportunity/' + item.id,
    })
  }
  return events.toSorted((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title))
}

type RecordsOpportunity = Model['records']['opportunities'][number]

function inRange(date: string, event: PlanEvent) {
  return event.start <= date && event.end >= date
}

function eventDates(start: string, end: string) {
  return start === end ? formatDay(start) : formatDay(start) + ' – ' + formatDay(end)
}

export function Planner({ model }: { model: Model }) {
  const { first, months, last } = plannerWindow(model.date)
  const events = eventsFor(model).filter((event) => event.end >= first && event.start <= last)
  const [selection, setSelection] = useState<{ date: string } | { eventId: string } | null>(null)
  const [focusDay, setFocusDay] = useState(first)
  const calendar = useRef<HTMLDivElement>(null)
  const [outlookMonth, setOutlookMonth] = useState(months[0])
  const outlookId = useId()
  const keyboardHelpId = useId()
  const selectedDate = selection && 'date' in selection ? selection.date : undefined
  const selectedEvent = selection && 'eventId' in selection ? events.find((event) => event.id === selection.eventId) : undefined
  const shown = selectedDate ? events.filter((event) => inRange(selectedDate, event)) : events

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
    const weekday = new Date(date).getUTCDay()
    let next = date
    if (offset !== undefined) next = shiftDay(date, offset)
    else if (event.key === 'Home') next = shiftDay(date, -weekday)
    else if (event.key === 'End') next = shiftDay(date, 6 - weekday)
    else if (event.key === 'PageUp') next = addMonths(date, -1)
    else if (event.key === 'PageDown') next = addMonths(date, 1)
    else return

    event.preventDefault()
    if (next < first || next > last) return
    setFocusDay(next)
    calendar.current?.querySelector<HTMLButtonElement>('[data-day="' + next + '"]')?.focus()
  }

  return (
    <Panel title="Six-month plan" action={<span className="panel-meta">{formatDay(first, { month: 'short', day: 'numeric', year: 'numeric' })} – {formatDay(last, { month: 'short', day: 'numeric', year: 'numeric' })}</span>}>
      <div className="planner-calendar" data-month-count={months.length}>
        <p className="planner-scroll-hint">Scroll to see the full plan.</p>
        <p id={keyboardHelpId} className="sr-only">Use arrow keys to move between dates, or Page Up and Page Down to change months.</p>
        <div className="planner-months" ref={calendar}>
          {months.map((month) => {
            const weekday = new Date(month).getUTCDay()
            const length = Number(shiftDay(addMonths(month, 1), -1).slice(-2))
            const outlook = hiringOutlook(model.records.marketPulse, month, model.date)
            const label = formatDay(month, { month: 'short', year: 'numeric' })
            return (
              <section key={month} className="planner-month" aria-label={label}>
                <h3>{label}</h3>
                <button type="button" className={'season-signal season-' + outlook.direction} aria-pressed={outlookMonth === month}
                  aria-controls={outlookId} aria-label={label + ' hiring outlook · ' + outlook.label}
                  onClick={() => setOutlookMonth(month)}>{outlook.label}</button>
                <div className="day-grid">
                  {weekdays.map((day) => <span key={day} className="weekday" aria-hidden="true">{day.slice(0, 1)}</span>)}
                  {Array.from({ length: weekday }, (_, index) => <span key={'blank-' + index} />)}
                  {Array.from({ length }, (_, index) => {
                    const date = shiftDay(month, index)
                    if (date < first || date > last) return <span key={date} aria-hidden="true" />
                    const count = events.filter((item) => inRange(date, item)).length
                    const pressed = selectedDate === date || !!selectedEvent && inRange(date, selectedEvent)
                    return (
                      <button type="button" key={date} data-day={date} tabIndex={date === focusDay ? 0 : -1}
                        aria-describedby={date === focusDay ? keyboardHelpId : undefined}
                        className={count ? 'has-event' : undefined} aria-pressed={pressed} aria-current={date === first ? 'date' : undefined}
                        aria-label={formatDay(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + (count ? ', ' + count + (count === 1 ? ' event' : ' events') : '')}
                        onFocus={() => setFocusDay(date)} onKeyDown={(event) => moveFocus(event, date)}
                        onClick={() => {
                          setSelection(selectedDate === date ? null : { date })
                          setOutlookMonth(month)
                        }}>{index + 1}</button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </div>
      <div id={outlookId}>
        <MarketEvidence series={model.records.marketPulse} date={model.date} month={outlookMonth} />
      </div>
      <div className="planner-agenda">
        <div className="agenda-heading">
          <h3>{selectedDate ? formatDay(selectedDate, { weekday: 'long', month: 'long', day: 'numeric' }) : 'Agenda'}</h3>
          {selection && <button type="button" className="button secondary" onClick={() => {
            setSelection(null)
            calendar.current?.querySelector<HTMLButtonElement>('[data-day="' + focusDay + '"]')?.focus()
          }}>Clear selection</button>}
        </div>
        {shown.length === 0 && <Empty>{selectedDate ? 'No events on this date.' : 'No dated plans in this window.'}</Empty>}
        <ul className="row-list">
          {shown.map((item) => (
            <li key={item.id}>
              <button type="button" className="agenda-row" aria-expanded={selectedEvent?.id === item.id}
                onClick={() => setSelection(selectedEvent?.id === item.id ? null : { eventId: item.id })}>
                <CalendarDays size={17} aria-hidden="true" />
                <span className="row-text"><strong>{item.title}</strong><span>{item.kind}</span></span>
                <span className="agenda-date">{eventDates(item.start < first ? first : item.start, item.end > last ? last : item.end)}</span>
              </button>
              {selectedEvent?.id === item.id && (
                <div className="agenda-reason">
                  <p>{item.reason}</p>
                  {(item.start < first || item.end > last) && <p className="panel-meta">Full window · {eventDates(item.start, item.end)}</p>}
                  {item.link && <MoreLink href={item.link}>Open record</MoreLink>}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" role="status">{selectedDate ? shown.length + ' agenda items on ' + formatDay(selectedDate) : 'Full agenda shown.'}</p>
      <details className="evidence-note">
        <summary>Why these dates?</summary>
        <p>The plan covers six months from today. The first and last calendar tiles can be partial months. Suggested windows are time set aside for outreach, practice, or research. Scheduled interviews, confirmed deadlines, and policy review dates come from their records. Check hiring plans and open roles with the employer.</p>
        <p>Use arrow keys to move between dates, or Page Up and Page Down to change months.</p>
      </details>
    </Panel>
  )
}
