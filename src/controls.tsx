import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef, FormEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Circle, X } from 'lucide-react'

export function PageHeading({ title, children, action }: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {action}
    </header>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="back-link" href={href}><ArrowLeft size={16} />{children}</a>
}

export function Panel({ title, action, children, className = '' }: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const headingId = useId()
  return (
    <section className={'panel ' + className} aria-labelledby={headingId}>
      <header className="panel-heading">
        <h2 id={headingId}>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="more-link" href={href}>{children}<ArrowRight size={15} aria-hidden="true" /></a>
}

export function Avatar({ name, id, size = 'regular' }: {
  name: string
  id: string
  size?: 'regular' | 'small' | 'large'
}) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('')
  const tone = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5
  return <span className={'avatar avatar-' + size + ' tone-' + tone} aria-hidden="true">{initials}</span>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

export function CompleteButton({ title, completed, onClick }: {
  title: string
  completed: boolean
  onClick: () => void
}) {
  return (
    <button
      className={'icon-button complete-button' + (completed ? ' is-done' : '')}
      type="button"
      aria-label={completed ? 'Reopen ' + title : 'Complete ' + title}
      title={completed ? 'Reopen follow-up' : 'Complete follow-up'}
      onClick={onClick}
    >
      {completed ? <Check size={19} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
    </button>
  )
}

type EditorProps = {
  onClose: () => void
} & ({
  kind: 'conversation'
  onSave: (note: string, date: string) => void
} | {
  kind: 'followUp'
  onSave: (title: string, date: string) => void
})

export function PersonEditor(props: EditorProps & { personName: string; defaultDay: string }) {
  const { kind, personName, defaultDay, onClose, onSave } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const conversation = kind === 'conversation'
  const title = conversation ? 'Log a conversation' : 'Schedule a follow-up'

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>('[name="text"]')?.focus()
    return () => element.close()
  }, [])

  function close() {
    dialog.current?.close()
    onClose()
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = String(fields.get('text') ?? '').trim()
    const date = String(fields.get('date') ?? '')
    if (!value) {
      setError(conversation ? 'Enter a conversation note.' : 'Enter a follow-up title.')
      event.currentTarget.querySelector<HTMLElement>('[name="text"]')?.focus()
      return
    }
    dialog.current?.close()
    onSave(value, date)
  }

  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-labelledby="editor-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <div className="editor-header">
        <div><h2 id="editor-title">{title}</h2><p>{personName}</p></div>
        <button className="icon-button" aria-label="Close dialog" type="button" onClick={close}><X size={20} /></button>
      </div>
      <form onSubmit={save}>
        <label htmlFor="entry-text">{conversation ? 'Conversation note' : 'Follow-up title'}</label>
        {conversation
          ? <textarea name="text" id="entry-text" rows={4} required maxLength={1200} autoFocus onChange={() => setError('')} />
          : <input name="text" id="entry-text" type="text" required maxLength={120} autoFocus onChange={() => setError('')} />}
        <label htmlFor="entry-date">{conversation ? 'Conversation date' : 'Due date'}</label>
        <input name="date" id="entry-date" type="date" required min="0001-01-01" max="9999-12-31" defaultValue={defaultDay} />
        {error && <p className="field-error" role="alert">{error}</p>}
        <footer>
          <button className="button secondary" type="button" onClick={close}>Cancel</button>
          <button className="button primary" type="submit">{conversation ? 'Save conversation' : 'Save follow-up'}</button>
        </footer>
      </form>
    </dialog>
  )
}

export function ResetDialog({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="editor reset-dialog"
      aria-labelledby="reset-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <h2 id="reset-title">Reset the demo?</h2>
      <p>This restores the fictional records and clears your changes in this browser.</p>
      <footer>
        <button className="button secondary" type="button" onClick={onClose} autoFocus>Cancel</button>
        <button className="button primary" type="button" onClick={onReset}>Reset demo</button>
      </footer>
    </dialog>
  )
}


export function SelectControl(props: ComponentPropsWithoutRef<'select'>) {
  return (
    <span className="select-control">
      <select {...props} />
      <ChevronDown size={15} aria-hidden="true" />
    </span>
  )
}

export function RatingDots({ value, label, caption }: { value?: number; label: string; caption: string }) {
  return (
    <span className="rating-dots" role="img" aria-label={label}>
      <span className="rating-marks" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => <i key={index} data-filled={index < (value ?? 0)} />)}
      </span>
      <span className="rating-caption" aria-hidden="true">{caption}</span>
    </span>
  )
}
