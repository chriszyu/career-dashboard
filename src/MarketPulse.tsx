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

const labels = {
  higher: 'More roles',
  typical: 'Typical volume',
  lower: 'Fewer roles',
  mixed: 'Mixed signals',
  unknown: 'No outlook',
}

export function hiringOutlook(series: MarketSeries | undefined, month: string, date: string) {
  const calendarMonth = Number(month.slice(5, 7))
  const budget = series?.budgetSignals.find((item) => item.month === calendarMonth)
  const fullYears = new Map<string, { month: string; value: number }[]>()
  for (const item of series?.observations ?? []) {
    const year = item.month.slice(0, 4)
    if (year >= date.slice(0, 4) || item.observedOn > date || item.coverage !== 'complete') continue
    const entries = fullYears.get(year) ?? []
    entries.push(item)
    fullYears.set(year, entries)
  }
  const comparisons = Array.from(fullYears.entries()).filter(([, entries]) => entries.length === 12)
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([year, entries]) => {
      const total = entries.reduce((sum, item) => sum + item.value, 0)
      const sample = entries.find((item) => item.month.endsWith(month.slice(4, 7)))
      return total && sample ? [{ year, change: sample.value / (total / 12) - 1 }] : []
    }).slice(0, 3)
  const values = comparisons.map((item) => item.change).sort((a, b) => a - b)
  const median = values.length >= 2
    ? (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2
    : undefined
  const historical = median === undefined ? undefined
    : median >= .10 - Number.EPSILON ? 'higher'
    : median <= -.10 + Number.EPSILON ? 'lower' : 'typical'
  const direction = budget && historical && budget.direction !== historical
    ? 'mixed'
    : budget?.direction ?? historical ?? 'unknown'
  return { direction, label: labels[direction], budget, comparisons, median }
}

export function MarketEvidence({ series, date, month }: { series?: MarketSeries; date: string; month: string }) {
  const forecast = hiringOutlook(series, month, date)
  const comparison = series && marketComparison(series, date)
  const outlook = series?.outlook
  return (
    <section className="market-evidence" aria-label="Market pulse">
      <div className="market-summary">
        <strong>{monthLabel(month.slice(0, 7))} hiring outlook</strong>
        <span className="sr-only" role="status">{monthLabel(month.slice(0, 7))} outlook · {forecast.label}</span>
        <span className={'season-signal season-' + forecast.direction}>{forecast.label}</span>
      </div>
      {series && <p className="panel-meta">{series.scope} · {series.sourceUrl ? <a href={series.sourceUrl}>{series.source}</a> : series.source}</p>}
      <div className="market-basis">
        <p><strong>Budget assumption.</strong> {forecast.budget?.reason ?? 'No budget pattern supplied for this month.'}</p>
        <p><strong>Historical pattern.</strong> {forecast.median === undefined
          ? 'Needs at least two complete years of comparable monthly observations.'
          : percent.format(forecast.median) + ' versus the average month, across ' + forecast.comparisons.map(({ year }) => year).join(', ') + '.'}</p>
      </div>
      <details className="market-observation-details">
        <summary>Market evidence and method</summary>
        <p>Seasonality describes typical posting volume for a month within this series. Budget timing is a planning assumption. Mixed signals mean those two sources point to different levels.</p>
        {forecast.median !== undefined && <p className="panel-meta">Compared with each year’s own monthly average: {forecast.comparisons.map(({ year, change }) => year + ' ' + percent.format(change)).join(' · ')}</p>}
        {!series && <p>No market observations in this workspace.</p>}
        {comparison && series && <>
          <p><strong>{series.metric}</strong>{comparison.change && ' · ' + comparison.change}</p>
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
        </>}
        {outlook && outlook.asOf <= date && <p><strong>{outlook.through < date ? 'Past outlook' : 'Planning note'}.</strong> {outlook.summary} {outlook.basis} <span className="panel-meta">Through {formatDay(outlook.through, { month: 'short', day: 'numeric', year: 'numeric' })}.</span></p>}
      </details>
    </section>
  )
}
