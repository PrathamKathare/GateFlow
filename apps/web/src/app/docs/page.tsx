import type { ReactNode } from 'react';
import { TextPage } from '@/components/text-page';

export const metadata = { title: 'Documentation' };

const h2 = 'pt-6 text-xl font-bold text-ink';
const Code = ({ children }: { children: ReactNode }) => (
  <pre className="overflow-x-auto rounded-xl border border-line bg-black/30 p-4 text-sm text-ink">
    {children}
  </pre>
);

const algorithms = [
  ['Token bucket', 'Allows bursts up to the bucket size, then a steady refill. A good default.'],
  ['Sliding counter', 'Smooth and cheap; an estimate, not an exact count.'],
  ['Sliding log', 'Exact, but stores one entry per request.'],
  ['Fixed window', 'Cheapest; up to twice the limit can pass around a window boundary.'],
  ['Leaky bucket', 'Delays requests so the upstream sees an even rate.'],
] as const;

export default function DocsPage() {
  return (
    <TextPage title="Documentation">
      <h2 className={h2}>Quick start</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Create an account and a project.</li>
        <li>Under APIs, register your service’s public URL. You get a gateway address.</li>
        <li>Under API keys, create a key. It is shown once, so store it safely.</li>
        <li>Call your API through the gateway with the key:</li>
      </ol>
      <Code>{'curl -H "x-api-key: YOUR_KEY" http://localhost:8088/YOUR_API/products'}</Code>

      <h2 className={h2}>Rate limits</h2>
      <p>
        A policy sets a limit, a time window and an algorithm, and can be narrowed to a key, a
        method or a path. Exactly one applies to each request: a key match wins, then the longer
        path, then a method match, then the stricter rate. Without a match, the gateway’s default
        applies.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        {algorithms.map(([name, text]) => (
          <li key={name}>
            <strong className="text-ink">{name}:</strong> {text}
          </li>
        ))}
      </ul>

      <h2 className={h2}>Response headers</h2>
      <Code>
        {`ratelimit-limit      allowance in the window
ratelimit-remaining  requests left
ratelimit-reset      seconds until it refills
retry-after          seconds to wait, on a 429
x-request-id         quote this when reporting a problem`}
      </Code>

      <h2 className={h2}>Errors</h2>
      <Code>
        {`401  missing or invalid API key
404  no such API, or it is disabled
413  request body too large
429  over a limit, or too many failed attempts
502  the upstream could not be reached
503  the gateway cannot check limits or configuration
504  the upstream took too long`}
      </Code>

      <h2 className={h2}>Rotating a key</h2>
      <p>
        Rotating creates a new key and keeps the old one working for a grace period, so you can
        deploy without downtime. Revoking a new key does not revoke the old one still in its grace
        period; revoke both if a key has leaked.
      </p>

      <h2 className={h2}>Limitations</h2>
      <p>
        Browsers on other origins cannot call the gateway, because it sends no CORS headers.
        Analytics update about every 10 seconds.
      </p>
    </TextPage>
  );
}
