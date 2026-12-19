import { useMemo, useState } from 'react'
import { DECISION_TREES } from '../data/decisionTrees'
import { SAMPLE_LOGS } from '../data/sampleLogs'
import { analyzeDiagnosticLog } from '../lib/logAnalyzer'

export function DiagnosticsPage() {
  const [treeId, setTreeId] = useState(DECISION_TREES[0]!.id)
  const tree = DECISION_TREES.find((item) => item.id === treeId) ?? DECISION_TREES[0]!
  const [nodeId, setNodeId] = useState(tree.startId)
  const node = tree.nodes[nodeId] ?? tree.nodes[tree.startId]!

  const [sampleId, setSampleId] = useState(SAMPLE_LOGS[0]!.id)
  const [logText, setLogText] = useState(SAMPLE_LOGS[0]!.content)
  const [ran, setRan] = useState(true)
  const result = useMemo(() => analyzeDiagnosticLog(logText), [logText])

  function chooseTree(id: string) {
    const next = DECISION_TREES.find((item) => item.id === id) ?? DECISION_TREES[0]!
    setTreeId(next.id)
    setNodeId(next.startId)
  }

  function loadSample(id: string) {
    const sample = SAMPLE_LOGS.find((item) => item.id === id)
    if (!sample) return
    setSampleId(id)
    setLogText(sample.content)
    setRan(true)
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">EUD and network line workbench</p>
          <h2>Guided diagnostics</h2>
        </div>
        <p className="muted">Start with the symptom, then confirm with a real log sample.</p>
      </div>

      <section className="grid-2">
        <article className="card tree-box">
          <h3>Decision trees</h3>
          <select
            aria-label="Choose a decision tree"
            value={tree.id}
            onChange={(event) => chooseTree(event.target.value)}
          >
            {DECISION_TREES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <p className="muted">{tree.symptom}</p>
          {node.outcome ? (
            <div className="stack">
              <div className="alert ok">
                <strong>{node.outcome.title}.</strong> {node.outcome.cause}
              </div>
              <ol>
                {node.outcome.actions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ol>
              <p>
                <strong>What to tell the customer:</strong> {node.outcome.customerScript}
              </p>
              <button className="btn secondary" onClick={() => setNodeId(tree.startId)}>
                Restart tree
              </button>
            </div>
          ) : (
            <div className="stack">
              <h3>{node.prompt}</h3>
              {node.detail ? <p className="muted">{node.detail}</p> : null}
              <div className="actions">
                <button className="btn teal" onClick={() => node.yes && setNodeId(node.yes)}>
                  Yes
                </button>
                <button className="btn secondary" onClick={() => node.no && setNodeId(node.no)}>
                  No
                </button>
              </div>
            </div>
          )}
        </article>

        <article className="card stack">
          <h3>Diagnostic log analyzer</h3>
          <select
            aria-label="Load a sample log"
            value={sampleId}
            onChange={(event) => loadSample(event.target.value)}
          >
            {SAMPLE_LOGS.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.label}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Paste diagnostic log"
            rows={14}
            value={logText}
            onChange={(event) => {
              setLogText(event.target.value)
              setRan(false)
            }}
          />
          <button className="btn" onClick={() => setRan(true)}>
            Analyze log
          </button>
        </article>
      </section>

      {ran ? (
        <section className="card stack">
          <p className="eyebrow">{result.logType}</p>
          <h3>Analyzer findings</h3>
          <p>{result.summary}</p>
          {result.findings.map((finding) => (
            <article key={finding.id} className={`finding ${finding.severity}`}>
              <strong>
                {finding.severity.toUpperCase()}: {finding.title}
              </strong>
              <p className="muted">{finding.evidence}</p>
              <p>{finding.rootCause}</p>
              <ol>
                {finding.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <pre>{finding.commands.join('\n')}</pre>
            </article>
          ))}
        </section>
      ) : null}
    </>
  )
}
