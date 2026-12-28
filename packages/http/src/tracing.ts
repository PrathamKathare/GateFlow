import { context, SpanStatusCode, trace } from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchSpanProcessor, NodeTracerProvider } from '@opentelemetry/sdk-trace-node';

/**
 * Sends traces to a collector. Without an endpoint nothing is set up and every
 * span call below is free of cost. Returns a function that flushes on shutdown.
 */
export function startTracing(service: string, endpoint: string | undefined): () => Promise<void> {
  if (!endpoint) return () => Promise.resolve();
  const provider = new NodeTracerProvider({
    resource: resourceFromAttributes({ 'service.name': service }),
    spanProcessors: [
      new BatchSpanProcessor(
        new OTLPTraceExporter({ url: `${endpoint.replace(/\/$/, '')}/v1/traces` }),
      ),
    ],
  });
  provider.register();
  return () => provider.shutdown();
}

/** Times one step as a child of the current span. */
export async function traced<T>(name: string, work: () => Promise<T>): Promise<T> {
  return trace.getTracer('gateflow').startActiveSpan(name, async (span) => {
    try {
      return await work();
    } catch (error) {
      // The type only: messages can carry addresses or other internals.
      span.setStatus({ code: SpanStatusCode.ERROR });
      span.setAttribute('error.type', error instanceof Error ? error.name : 'unknown');
      throw error;
    } finally {
      span.end();
    }
  });
}

/** Added to each log line, to jump from a log to its trace. */
export function traceFields(): { trace_id?: string } {
  const id = trace.getSpan(context.active())?.spanContext().traceId;
  return id ? { trace_id: id } : {};
}
