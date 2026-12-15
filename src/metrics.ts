import { Counter, Histogram, Registry, collectDefaultMetrics } from "@prometheus-io/client";

export interface Metrics {
  registry: Registry;
  contentType: string;
  httpRequests: Counter<"method" | "route" | "status">;
  httpDuration: Histogram<"method" | "route" | "status">;
  linksCreated: Counter<string>;
  redirects: Counter<"result">;
  render(): Promise<string>;
}

export function createMetrics(): Metrics {
  const registry = new Registry();
  registry.setDefaultLabels({ service: "relay" });
  collectDefaultMetrics({ register: registry });

  const httpRequests = new Counter({
    name: "relay_http_requests_total",
    help: "HTTP requests handled by Relay.",
    labelNames: ["method", "route", "status"] as const,
    registers: [registry],
  });

  const httpDuration = new Histogram({
    name: "relay_http_request_duration_seconds",
    help: "HTTP request duration in seconds.",
    labelNames: ["method", "route", "status"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [registry],
  });

  const linksCreated = new Counter({
    name: "relay_links_created_total",
    help: "Short links created.",
    registers: [registry],
  });

  const redirects = new Counter({
    name: "relay_redirects_total",
    help: "Redirect lookups by result.",
    labelNames: ["result"] as const,
    registers: [registry],
  });

  return {
    registry,
    contentType: registry.contentType,
    httpRequests,
    httpDuration,
    linksCreated,
    redirects,
    render: () => registry.metrics(),
  };
}
