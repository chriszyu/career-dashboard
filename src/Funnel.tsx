import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Split } from 'lucide-react'
import { Empty, Panel, SelectControl } from './controls'
import { buildFunnel, compareSources, layoutFunnel } from './funnel-model'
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
  const gates = model.context.interviewGates
  const [milestoneId, setMilestoneId] = useState(gates[1]?.id ?? gates[0]?.id ?? '')
  const milestone = gates.find((gate) => gate.id === milestoneId)
  const funnel = buildFunnel(applications, gates, (application) => {
    const activity = model.index.opportunities.get(application.opportunityId)!
    return model.stages.get(activity.stageId)?.group === 'closed'
  })
  const sources = compareSources(funnel, milestoneId)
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
              <text className="flow-column-label" x={18} y={29}>APPLICATION SOURCE</text>
              <text className="flow-column-label" x={layout.width - 148} y={20}>OUTCOME</text>
              {layout.ribbons.toSorted((a, b) => Number(!!b.to.outcome) - Number(!!a.to.outcome)).map((flow) => {
                const label = flow.from.label + ' → ' + flow.to.label
                const value = { id: flow.id, label, applicationIds: flow.applicationIds }
                const related = isRelated(flow.applicationIds)
                return (
                  <path key={flow.id} d={flow.path} className={'flow-ribbon flow-' + (flow.from.source ? 'source-' + flow.from.source : flow.to.outcome ?? 'step') + (related ? '' : ' muted')}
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
                const sideLabel = node.source || node.outcome
                const titleY = sideLabel ? node.y + Math.max(9, node.height / 2 + 4) : 29
                const titleX = node.source ? 18 : node.x + (node.outcome ? 16 : 0)
                const tone = node.source ? 'source-' + node.source : node.outcome ?? 'step'
                return (
                  <g key={node.id} className={'flow-node flow-' + tone + (isRelated(node.applicationIds) ? '' : ' muted')}
                    role={empty ? undefined : 'button'} tabIndex={empty ? undefined : 0}
                    aria-labelledby={empty ? undefined : labelId}
                    aria-pressed={empty ? undefined : selection?.id === node.id}
                    onClick={empty ? undefined : () => select(value)} onKeyDown={empty ? undefined : (event) => activate(event, value)}>
                    <rect className="flow-node-bar" x={node.x} y={node.y} width={layout.barWidth} height={Math.max(2, node.height)} rx="2" />
                    <text id={labelId} x={titleX} y={titleY} className={node.source ? 'flow-label flow-source-label' : 'flow-label'}>
                      {(sideLabel ? [node.label + ' · ' + node.applicationIds.length] : lineBreak(node.label)).map((line, index) => (
                        <tspan x={titleX} dy={index ? 15 : 0} key={line}>{index ? ' ' : ''}{line}</tspan>
                      ))}
                      {!sideLabel && <tspan x={titleX} y={65} className="flow-count">{' '}{node.applicationIds.length} reached</tspan>}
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
          <div className="gate-readout">
            <div className="gate-heading source-heading">
              <h3>Performance by source</h3>
              {gates.length > 0 && <label className="milestone-filter">
                Compare at
                <SelectControl value={milestoneId} onChange={(event) => setMilestoneId(event.target.value)}>
                  {gates.map((gate) => <option key={gate.id} value={gate.id}>{gate.label}</option>)}
                </SelectControl>
              </label>}
            </div>
            <p className="scroll-hint">Scroll for outcomes and in-progress counts.</p>
            <div className="gate-table-scroll" role="region" aria-label="Scrollable source comparison" tabIndex={0}>
              <table className="gate-table source-table" aria-label="Performance by source">
                <thead><tr>
                  <th scope="col">Source</th><th scope="col">Applied</th>
                  {milestone && <th scope="col">{milestone.label} or later</th>}
                  <th scope="col">Offer or hire</th><th scope="col">In progress</th>
                </tr></thead>
                <tbody>{sources.map(({ node, reached, offers, active }) => {
                  const total = node.applicationIds.length
                  return (
                    <tr key={node.id}>
                      <th scope="row"><button type="button" className="text-button" aria-pressed={selection?.id === node.id}
                        onClick={() => select(node)}>{node.label}</button></th>
                      <td>{total}</td>
                      {milestone && <td><SourceRate count={reached} total={total} /></td>}
                      <td><SourceRate count={offers} total={total} /></td>
                      <td>{active}</td>
                    </tr>
                  )
                })}</tbody>
              </table>
            </div>
            <p className="source-note">Rates use all recorded applications in each source. Recent submissions may still be in progress.</p>
          </div>
          {gates.length > 0 && (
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
            <p>Counts reflect the gates you recorded. A scheduled interview does not count as a reached gate. Source comes from the application record. Use outreach sources when a recruiter or hiring team started a conversation that led to a recorded application. “Declined here” means the last recorded gate before a rejection. It shows where to look for patterns, with room to verify what drove the decision.</p>
            {funnel.unknownRejectionGate > 0 && <p>{funnel.unknownRejectionGate} {funnel.unknownRejectionGate === 1 ? 'decline has' : 'declines have'} no recorded gate.</p>}
          </details>
        </>
      )}
    </Panel>
  )
}


function SourceRate({ count, total }: { count: number; total: number }) {
  return <span className="source-rate"><strong>{Math.round(count / total * 100)}%</strong><span>{count} of {total}</span></span>
}
