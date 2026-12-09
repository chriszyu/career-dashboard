import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Empty, Panel, SelectControl } from './controls'
import { companyAssessmentSchema, companyFitLevels, defaultCompanyRubric, formatDay } from './data'
import type { CareerContext, CompanyAssessment, Records } from './data'

type Company = Records['companies'][number]
type Dimension = typeof defaultCompanyRubric[number]
export type SaveCompanyAssessment = (
  company: Company, dimensionId: string, assessment: CompanyAssessment, onSaved: () => void
) => void

const labels = {
  supported: 'Supported',
  partial: 'Partial',
  concern: 'Concern',
  blocked: 'Blocked',
  unknown: 'Unknown',
} satisfies Record<CompanyAssessment['level'], string>

function FitStatus({ assessment }: { assessment?: CompanyAssessment }) {
  const level = assessment?.level ?? 'unknown'
  return <span className={'fit-status fit-' + level}>{labels[level]}</span>
}

const segments = { supported: 3, partial: 2, concern: 1, blocked: 0 }
const horizons = [
  { key: 'current', label: 'Current priorities' },
  { key: 'future', label: 'Future options' },
  { key: 'unranked', label: 'Unranked' },
] as const

function FitCalibration({ assessment, benchmark }: { assessment?: CompanyAssessment; benchmark?: CompanyAssessment }) {
  const level = assessment?.level ?? 'unknown'
  const target = benchmark?.level ?? 'unknown'
  return (
    <span className={'fit-calibration calibration-' + level}>
      <span className="calibration-scale" aria-hidden="true">
        {[1, 2, 3].map((segment) => <i key={segment} data-filled={level !== 'unknown' && segment <= segments[level]} />)}
        {target !== 'unknown' && <b data-target={segments[target]} />}
      </span>
      <span className="calibration-label">{labels[level]}</span>
      {target !== 'unknown' && <span className="sr-only"> · Benchmark {labels[target]}</span>}
    </span>
  )
}

export function CompanyComparison({ companies, context, benchmark }: {
  companies: Company[]; context: CareerContext; benchmark?: Company
}) {
  const rubric = context.companyRubric ?? defaultCompanyRubric
  if (!companies.length) return <Empty>No companies match this view.</Empty>
  return (
    <>
      <p className="comparison-key">Ranks reflect your priorities. {benchmark && <>The vertical tick marks <strong>{benchmark.name}</strong> as the reference for each assessed dimension.</>}</p>
      <table className="company-comparison" role="table" aria-label="Company comparison">
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Company / rank</th>{rubric.map((item) => <th key={item.id} role="columnheader" scope="col">{item.label}</th>)}</tr></thead>
        {horizons.map(({ key, label }) => {
          const group = companies.filter((company) => (company.priority?.horizon ?? 'unranked') === key)
            .sort((a, b) => (a.priority?.rank ?? 0) - (b.priority?.rank ?? 0))
          if (!group.length) return null
          return (
            <tbody role="rowgroup" key={key}>
              <tr role="row" className="company-horizon"><th role="rowheader" scope="rowgroup" colSpan={4}>{label}</th></tr>
              {group.map((company) => (
                <tr key={company.id} role="row" className={company.benchmark ? 'benchmark-row' : undefined}>
                  <th role="rowheader" scope="row">
                    <div className="company-name-cell">
                      {company.priority && <span className="company-rank" aria-label={'Rank ' + company.priority.rank}>#{company.priority.rank}</span>}
                      <span>
                        <a href={'#companies/company/' + company.id}>{company.name}</a>
                        {company.benchmark && <span className="benchmark-label">Benchmark</span>}
                        <span className="industry-label">{company.industry}</span>
                      </span>
                    </div>
                  </th>
                  {rubric.map((dimension) => (
                    <td key={dimension.id} role="cell">
                      <span className="mobile-dimension" aria-hidden="true">{dimension.label}</span>
                      <FitCalibration assessment={company.assessments?.[dimension.id]} benchmark={benchmark?.assessments?.[dimension.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )
        })}
      </table>
    </>
  )
}

export function CompanyFit({ company, context, date, onSave }: {
  company: Company
  context: CareerContext
  date: string
  onSave: SaveCompanyAssessment
}) {
  const rubric = context.companyRubric ?? defaultCompanyRubric
  const [editing, setEditing] = useState<{ id: string; baseline: Company } | null>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())

  function close(id: string) {
    setEditing(null)
    requestAnimationFrame(() => buttons.current.get(id)?.focus())
  }

  return (
    <Panel title="Company fit" className="company-fit">
      {(company.priority || company.benchmark) && <div className="assessment-body priority-summary">
        <strong>{[company.priority && (company.priority.horizon === 'current' ? 'Current priorities' : 'Future options') + ' · #' + company.priority.rank,
          company.benchmark && 'Benchmark'].filter(Boolean).join(' · ')}</strong>
        {company.priority && <p>{company.priority.reason}</p>}
      </div>}
      <ul className="company-dimensions">
        {rubric.map((dimension) => {
          const assessment = company.assessments?.[dimension.id]
          return (
            <li className="assessment-body" key={dimension.id}>
              <div className="dimension-heading"><h3>{dimension.label}</h3><FitStatus assessment={assessment} /></div>
              <p className="panel-meta">{dimension.description}</p>
              {editing?.id === dimension.id ? (
                <AssessmentForm dimension={dimension} assessment={editing.baseline.assessments?.[dimension.id]} date={date}
                  onCancel={() => close(dimension.id)}
                  onSubmit={(value) => onSave(editing.baseline, dimension.id, value, () => close(dimension.id))} />
              ) : (
                <>
                  <p>{assessment?.reason ?? 'No evidence recorded yet.'}</p>
                  {(assessment?.reviewedOn || assessment?.source) && <p className="panel-meta">
                    {assessment.reviewedOn && <time dateTime={assessment.reviewedOn}>{formatDay(assessment.reviewedOn, { month: 'short', day: 'numeric', year: 'numeric' })}</time>}
                    {assessment.reviewedOn && assessment.source && ' · '}{assessment.source}
                  </p>}
                </>
              )}
              {editing?.id !== dimension.id && <button type="button" className="button"
                ref={(button) => {
                  if (button) buttons.current.set(dimension.id, button)
                  else buttons.current.delete(dimension.id)
                }}
                disabled={editing !== null}
                onClick={() => setEditing({ id: dimension.id, baseline: company })}
                aria-label={'Edit ' + dimension.label}>Edit</button>}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function AssessmentForm({ dimension, assessment, date, onCancel, onSubmit }: {
  dimension: Dimension
  assessment?: CompanyAssessment
  date: string
  onCancel: () => void
  onSubmit: (value: CompanyAssessment) => void
}) {
  const [level, setLevel] = useState<CompanyAssessment['level']>(assessment?.level ?? 'unknown')
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key: string) => String(fields.get(key) ?? '').trim() || undefined
    const result = companyAssessmentSchema.safeParse({
      level, reason: value('reason'), reviewedOn: value('reviewed-on'), source: value('source'),
    })
    if (!result.success) {
      setError(result.error.issues[0].message)
      return
    }
    onSubmit(result.data)
  }

  return (
    <form className="assessment-form" aria-label={'Edit ' + dimension.label} onSubmit={submit}>
      <label>Status<SelectControl autoFocus name="level" value={level} onChange={(event) => setLevel(event.target.value as CompanyAssessment['level'])}>
        {companyFitLevels.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
      </SelectControl></label>
      <label>Reason<textarea name="reason" rows={3} required={level !== 'unknown'} maxLength={800} defaultValue={assessment?.reason} /></label>
      <label>Evidence date<input name="reviewed-on" type="date" max={date} required={level !== 'unknown'} defaultValue={assessment?.reviewedOn ?? ''} /></label>
      <label>Source (optional)<input name="source" maxLength={160} defaultValue={assessment?.source} /></label>
      {error && <p className="assessment-error" role="alert">{error}</p>}
      <div className="assessment-actions">
        <button className="button primary" type="submit">Save assessment</button>
        <button className="button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
