import { useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Split } from 'lucide-react'
import { Empty, Panel } from './controls'
import { buildFunnel, layoutFunnel } from './funnel-model'
import type { FunnelSelection } from './funnel-model'
import type { Model } from './views'

function lineBreak(label: string) {
  if (label.length <= 20) return [label]
  const words = label.split(' ')
  const lines: string[] = []
  for (const word of words) {
    const line = lines.at(-1)
    if (line && line.length + word.length < 20) lines[lines.length - 1] += ' ' + word
    else lines.push(word)
  }
  if (lines.length > 2) return [lines[0], lines[1] + '…']
  return lines
}

export function Funnel({ model, selection, onSelect }: {
  model: Model
  selection: FunnelSelection | null
  onSelect: (value: FunnelSelection | null) => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const infoId = useId()
  const { applications } = model.records
  const funnel = buildFunnel(applications, model.context.interviewGates, (application) => {
    const activity = model.index.opportunities.get(application.opportunityId)!
    return model.stages.get(activity.stageId)?.group === 'closed'
  })
  const layout = layoutFunnel(funnel, applications.length)
  const biggest = funnel.metrics.filter((entry) => entry.rejected).toSorted((a, b) => b.rejected - a.rejected)
  const isRelated = (applicationIds: string[]) => !selection || selection.applicationIds.some((id) => applicationIds.includes(id))

  function select(value: FunnelSelection) {
    onSelect(selection?.id === value.id ? null : value)
  }

  function activate(event: KeyboardEvent<SVGElement>, value: FunnelSelection) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      select(value)
    }
  }

  return (
    <Panel title="Application funnel" action={<span className="panel-meta">{applications.length} recorded applications</span>}>
      {applications.length === 0 ? <Empty>Record an application to see its progress here.</Empty> : (
        <>
          <p className="scroll-hint flow-hint">Scroll for later gates and outcomes.</p>
          <div className="flow-scroll" ref={scroll} role="region" aria-label="Scrollable application flow" tabIndex={0}>
            <svg role="group" aria-labelledby={titleId} aria-describedby={infoId} className="flow-chart" style={{ minWidth: layout.width }} viewBox={'0 0 ' + layout.width + ' ' + layout.height}>
              <title id={titleId}>Application flow by recorded interview gate</title>
              <desc id={infoId}>Each application enters once. Select a bar or a ribbon to show its applications. Earlier gates are omitted when there is no record of reaching them.</desc>
              <text className="flow-column-label" x={layout.width - 148} y={20}>OUTCOME</text>
              {layout.ribbons.toSorted((a, b) => Number(!!b.to.outcome) - Number(!!a.to.outcome)).map((flow) => {
                const label = flow.from.label + ' → ' + flow.to.label
                const value = { id: flow.id, label, applicationIds: flow.applicationIds }
                const related = isRelated(flow.applicationIds)
                return (
                  <path key={flow.id} d={flow.path} className={'flow-ribbon flow-' + (flow.to.outcome ?? 'step') + (related ? '' : ' muted')}
                    role="button" tabIndex={0} aria-label={label + ', ' + flow.applicationIds.length + ' applications'} aria-pressed={selection?.id === flow.id}
                    onClick={() => select(value)} onKeyDown={(event) => activate(event, value)}>
                    <title>{label} · {flow.applicationIds.length}</title>
                  </path>
                )
              })}
              {layout.nodes.map((node) => {
                const value = { id: node.id, label: node.label, applicationIds: node.applicationIds }
                const empty = node.applicationIds.length === 0
                const labelId = titleId + '-' + node.column + '-' + node.id
                const titleY = node.outcome ? node.y + Math.max(10, node.height / 2) : 29
                const titleX = node.x + (node.outcome ? 16 : 0)
                return (
                  <g key={node.id} className={'flow-node flow-' + (node.outcome ?? 'step') + (isRelated(node.applicationIds) ? '' : ' muted')}
                    role={empty ? undefined : 'button'} tabIndex={empty ? undefined : 0}
                    aria-labelledby={empty ? undefined : labelId}
                    aria-pressed={empty ? undefined : selection?.id === node.id}
                    onClick={empty ? undefined : () => select(value)} onKeyDown={empty ? undefined : (event) => activate(event, value)}>
                    <rect className="flow-node-bar" x={node.x} y={node.y} width={layout.barWidth} height={Math.max(2, node.height)} rx="2" />
                    <text id={labelId} x={titleX} y={titleY} className="flow-label">
                      {(node.outcome ? [node.label + ' · ' + node.applicationIds.length] : lineBreak(node.label)).map((line, index) => (
                        <tspan x={titleX} dy={index ? 15 : 0} key={line}>{index ? ' ' : ''}{line}</tspan>
                      ))}
                      {!node.outcome && <tspan x={titleX} y={65} className="flow-count">{' '}{node.applicationIds.length} reached</tspan>}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          <div className="flow-caption">
            <span>Ribbon width shows the number of applications.</span>
            {selection && <button type="button" className="button secondary" onClick={() => {
              onSelect(null)
              scroll.current?.focus()
            }}>Clear funnel filter</button>}
          </div>
          <p className="sr-only" role="status">{selection ? selection.label + ': ' + selection.applicationIds.length + ' applications shown.' : 'All applications shown.'}</p>
          {model.context.interviewGates.length > 0 && (
            <div className="gate-readout">
              <div className="gate-heading">
                <h3>Where to focus</h3>
                {biggest.length > 0 && (
                  <p><Split size={16} aria-hidden="true" /> {biggest[0].rejected} declined after {biggest[0].gate.label.toLowerCase()}{biggest[1]?.rejected === biggest[0].rejected ? ' · tied for most' : ' · most in this sample'}</p>
                )}
              </div>
              <p className="scroll-hint">Scroll for gate metrics and practice guidance.</p>
              <div className="gate-table-scroll" role="region" aria-label="Scrollable gate metrics" tabIndex={0}>
                <table className="gate-table">
                  <thead><tr><th scope="col">Gate</th><th scope="col">Reached</th><th scope="col">Later gate</th><th scope="col">Declined here</th><th scope="col">In progress here</th><th scope="col">What to practice</th></tr></thead>
                  <tbody>{funnel.metrics.map(({ gate, reached, advanced, rejected, active }) => (
                    <tr key={gate.id}>
                      <th scope="row">{reached > 0 ? <button type="button" className="text-button" aria-pressed={selection?.id === 'gate:' + gate.id}
                        onClick={() => select({ id: 'gate:' + gate.id, label: gate.label, applicationIds: layout.nodes.find((item) => item.id === 'gate:' + gate.id)!.applicationIds })}>{gate.label}</button> : gate.label}</th>
                      <td>{reached}</td><td>{advanced}</td><td>{rejected}</td><td>{active}</td><td>{gate.focus ?? '—'}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
          <details className="evidence-note">
            <summary>How to read the funnel</summary>
            <p>Counts reflect the gates you recorded. A scheduled interview does not count as a reached gate. “Declined here” means the last recorded gate before a rejection. It shows where to look for patterns, with room to verify what drove the decision.</p>
            {funnel.unknownRejectionGate > 0 && <p>{funnel.unknownRejectionGate} {funnel.unknownRejectionGate === 1 ? 'decline has' : 'declines have'} no recorded gate.</p>}
          </details>
        </>
      )}
    </Panel>
  )
}
