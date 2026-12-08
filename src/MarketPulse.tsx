import { Empty, Panel } from './controls'
import { formatDay } from './data'
import type { MarketSeries } from './data'

const numbers = new Intl.NumberFormat()
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const monthLabel = (month: string) => formatDay(month + '-01', { month: 'short', year: 'numeric' })

export function marketComparison(series: MarketSeries, date: string) {
  const observations = series.observations.filter((item) => item.observedOn <= date)
    .sort((left, right) => right.month.localeCompare(left.month))
  const [latest, previous] = observations
  if (!latest || !previous || latest.coverage !== 'complete' || previous.coverage !== 'complete') {
    return { observations }
  }
  const [year, month] = latest.month.split('-').map(Number)
  const priorMonth = month === 1 ? (year - 1) + '-12' : year + '-' + String(month - 1).padStart(2, '0')
  if (previous.month !== priorMonth) return { observations }

  const difference = latest.value - previous.value
  const change = previous.value === 0
    ? (difference > 0 ? '+' : '') + numbers.format(difference) + ' vs. ' + monthLabel(previous.month) + ' (zero baseline)'
    : percent.format(difference / previous.value) + ' vs. ' + monthLabel(previous.month)
  return { observations, change }
}

export function MarketPulse({ series, date }: { series?: MarketSeries; date: string }) {
  const comparison = series && marketComparison(series, date)
  const outlook = series?.outlook
  return (
    <Panel title="Market pulse" className="market-pulse">
      {!series || !comparison ? <Empty>No market observations in this workspace.</Empty> : (
        <div className="assessment-body">
          <div className="market-heading">
            <div>
              <h3>{series.metric}</h3>
              <p>{series.scope}</p>
            </div>
            {comparison.change && <span className="fit-status fit-partial">{comparison.change}</span>}
          </div>
          {comparison.observations.length ? (
            <dl className="market-observations">
              {comparison.observations.slice(0, 3).reverse().map((item) => (
                <div key={item.month}>
                  <dt>{monthLabel(item.month)}</dt>
                  <dd>
                    <strong>{numbers.format(item.value)}</strong>{item.coverage === 'partial' && <span>Partial month</span>}
                    <span>Recorded <time dateTime={item.observedOn}>{formatDay(item.observedOn, { month: 'short', day: 'numeric', year: 'numeric' })}</time></span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : <p>No dated observations available yet.</p>}
          {comparison.observations.length > 0 && !comparison.change && <p className="panel-meta">A monthly comparison needs two consecutive complete months.</p>}
          <p className="panel-meta">{series.sourceUrl ? <a href={series.sourceUrl}>{series.source}</a> : series.source}</p>
          {outlook && outlook.asOf <= date && (
            <div className="practice-note market-outlook">
              <h3>{outlook.through < date ? 'Past outlook' : 'Planning outlook'} <span className="panel-meta">· Qualitative</span></h3>
              <p>{outlook.summary}</p>
              <p>{outlook.basis}</p>
              <p className="panel-meta">
                Written <time dateTime={outlook.asOf}>{formatDay(outlook.asOf, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
                {' · Through '}<time dateTime={outlook.through}>{formatDay(outlook.through, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
              </p>
            </div>
          )}
        </div>
      )}
    </Panel>
  )
}
