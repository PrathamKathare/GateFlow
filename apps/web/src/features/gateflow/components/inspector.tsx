'use client';
import { useState } from 'react';
import { CASES, stageStates, STAGES, type CaseId } from '../lib/inspector';

const MARK = { passed: '✓', stopped: '✕', skipped: '–' };

export function Inspector() {
  const [id, setId] = useState<CaseId>('valid');
  const chosen = CASES[id];
  const states = stageStates(id);

  return (
    <section className="gateflow-section" id="gateflow-security">
      <div className="gateflow-section-top">
        <span className="gateflow-eyebrow">04 / Security and observability</span>
      </div>
      <h2>Follow one request through.</h2>
      <div className="gateflow-tabs" role="group" aria-label="Kind of request">
        {(Object.keys(CASES) as CaseId[]).map((key) => (
          <button
            key={key}
            aria-pressed={key === id}
            onClick={() => {
              setId(key);
            }}
          >
            {CASES[key].label}
          </button>
        ))}
      </div>
      <code className="gateflow-request">{chosen.request}</code>
      {/* Re-keyed so the stages light up again for each choice. */}
      <ol className="gateflow-pipeline" key={id}>
        {STAGES.map((stage, i) => (
          <li
            key={stage.name}
            data-state={states[i]}
            style={{ animationDelay: `${String(i * 110)}ms` }}
          >
            <b aria-hidden="true">{MARK[states[i] ?? 'skipped']}</b>
            <div>
              <strong>{stage.name}</strong>
              <p>{stage.note}</p>
            </div>
            <span>{states[i] === 'skipped' ? 'not reached' : states[i]}</span>
          </li>
        ))}
      </ol>
      <p className="gateflow-verdict" role="status">
        <strong data-ok={chosen.stop === null}>{chosen.status}</strong> {chosen.explain}
      </p>
    </section>
  );
}
