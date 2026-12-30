export type DiagnosticSeverity = "error" | "warning";

export type DiagnosticEvent = {
  id: string;
  source: string;
  message: string;
  severity: DiagnosticSeverity;
  occurredAt: string;
};

const EVENT_NAME = "uangkas:diagnostic";
const MAX_EVENTS = 8;
let installed = false;
const recentEvents: DiagnosticEvent[] = [];

function redact(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, "[id]")
    .replace(/\b(?:sb_(?:publishable|secret)_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{20,})\b/g, "[credential]")
    .slice(0, 1600);
}

function toMessage(value: unknown): string {
  if (value instanceof Error) return redact(value.message || value.name);
  if (typeof value === "string") return redact(value);
  try {
    return redact(JSON.stringify(value) || "Unknown client error");
  } catch {
    return "Unserializable client error";
  }
}

export function getRecentDiagnostics(): DiagnosticEvent[] {
  return [...recentEvents];
}

export function reportClientError(
  source: string,
  error: unknown,
  severity: DiagnosticSeverity = "error",
): void {
  if (typeof window === "undefined") return;

  const event: DiagnosticEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    source: redact(source).slice(0, 80),
    message: toMessage(error),
    severity,
    occurredAt: new Date().toISOString(),
  };

  recentEvents.unshift(event);
  recentEvents.splice(MAX_EVENTS);
  window.dispatchEvent(new CustomEvent<DiagnosticEvent>(EVENT_NAME, { detail: event }));

  // A failed diagnostics request is intentionally swallowed to avoid recursive errors.
  void fetch("/api/diagnostics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: event.source,
      message: event.message,
      severity: event.severity,
      occurredAt: event.occurredAt,
    }),
    keepalive: true,
  }).catch(() => undefined);
}

export function subscribeToDiagnostics(listener: (event: DiagnosticEvent) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<DiagnosticEvent>).detail;
    if (detail) listener(detail);
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export function installRuntimeDiagnostics(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (event: ErrorEvent) => {
    if (event.error || event.message) {
      reportClientError("window.error", event.error ?? event.message);
    }
  });

  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    reportClientError("unhandledrejection", event.reason);
  });

  window.addEventListener("offline", () => {
    reportClientError("network", "Browser connection lost", "warning");
  });

  window.addEventListener("online", () => {
    reportClientError("network", "Browser connection restored", "warning");
  });
}
