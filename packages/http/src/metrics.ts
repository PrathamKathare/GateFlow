import { createServer, type Server } from 'node:http';
import type { RequestHandler } from 'express';
import { collectDefaultMetrics, Counter, Histogram, Registry } from 'prom-client';

export const LATENCY_SECONDS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

export function createRegistry(service: string): Registry {
  const registry = new Registry();
  registry.setDefaultLabels({ service });
  collectDefaultMetrics({ register: registry });
  return registry;
}

/** Served on its own port, so the public listener never exposes internals. */
export function serveMetrics(registry: Registry, port: number, host: string): Server {
  const server = createServer((req, res) => {
    if (req.url !== '/metrics') {
      res.writeHead(404).end();
      return;
    }
    void registry.metrics().then((body) => {
      res.writeHead(200, { 'content-type': registry.contentType }).end(body);
    });
  });
  server.listen(port, host);
  server.unref();
  return server;
}

/** Count and duration of requests. Labels stay few: no paths, users or keys. */
export function httpMetrics(registry: Registry): RequestHandler {
  const labelNames = ['method', 'status'] as const;
  const total = new Counter({
    name: 'http_requests_total',
    help: 'Requests handled',
    labelNames,
    registers: [registry],
  });
  const duration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Time to answer a request',
    labelNames,
    buckets: LATENCY_SECONDS,
    registers: [registry],
  });
  return (req, res, next) => {
    const end = duration.startTimer();
    res.once('close', () => {
      const labels = { method: req.method, status: `${String(res.statusCode)[0] ?? '0'}xx` };
      total.inc(labels);
      end(labels);
    });
    next();
  };
}
