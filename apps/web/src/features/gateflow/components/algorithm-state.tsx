import { LIMIT, WINDOW_MS, type StateView } from '../lib/simulation';

const count = (value: number) => Math.floor(value).toLocaleString('en-US');

function Meter({ label, value, text }: { label: string; value: number; text: string }) {
  return (
    <div className="gateflow-meter">
      <span>{label}</span>
      <span className="gateflow-track">
        <span style={{ width: `${String(Math.min(100, (value / LIMIT) * 100))}%` }} />
      </span>
      <strong>{text}</strong>
    </div>
  );
}

/** Draws whatever the chosen algorithm is holding in (what would be) Redis. */
export function AlgorithmState({ view }: { view: StateView }) {
  switch (view.kind) {
    case 'fixed_window':
      return (
        <>
          {view.windows.map((value, i) => (
            <Meter
              key={i}
              label={`Window ${String(i + 1)}${view.active === i ? ' (now)' : ''}`}
              value={value}
              text={`${count(value)} / 1,000`}
            />
          ))}
        </>
      );
    case 'sliding_log':
      return (
        <>
          <div className="gateflow-log" role="img" aria-label="Timestamps still in the log">
            {view.entries.map((entry) => (
              <span
                key={entry.at}
                style={{
                  left: `${String((entry.at % (2 * WINDOW_MS)) / ((2 * WINDOW_MS) / 100))}%`,
                }}
              >
                {count(entry.count)} at {(entry.at / 1000).toFixed(1)} s
              </span>
            ))}
          </div>
          <Meter label="Timestamps kept" value={view.size} text={`${count(view.size)} / 1,000`} />
        </>
      );
    case 'sliding_counter': {
      const estimate = view.previous * view.weight + view.current;
      return (
        <>
          <Meter
            label={`Previous × ${view.weight.toFixed(2)}`}
            value={view.previous * view.weight}
            text={count(view.previous * view.weight)}
          />
          <Meter label="Current" value={view.current} text={count(view.current)} />
          <Meter label="Estimate" value={estimate} text={`${count(estimate)} / 1,000`} />
        </>
      );
    }
    case 'token_bucket':
      return (
        <Meter label="Tokens left" value={view.tokens} text={`${count(view.tokens)} / 1,000`} />
      );
    case 'leaky_bucket':
      return (
        <>
          <Meter label="Bucket level" value={view.level} text={`${count(view.level)} / 1,000`} />
          <p className="gateflow-note">
            Longest wait for an admitted request: {(view.maxDelayMs / 1000).toFixed(1)} s
          </p>
        </>
      );
  }
}
