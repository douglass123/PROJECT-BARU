type Request = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};
type Response = {
  setHeader(name: string, value: string): void;
  status(code: number): Response;
  json(value: unknown): void;
};

const allowedSources = new Set(["window.error", "unhandledrejection", "react.error-boundary", "network", "supabase.backend", "supabase.network"]);

function safeText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b(?:sb_(?:publishable|secret)_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{20,})\b/g, "[credential]")
    .slice(0, max);
}

export default function handler(req: Request, res: Response): void {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (typeof origin === "string" && typeof host === "string") {
    try {
      if (new URL(origin).host !== host) {
        res.status(403).json({ error: "Origin not allowed" });
        return;
      }
    } catch {
      res.status(400).json({ error: "Invalid origin" });
      return;
    }
  }

  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
  if (rawBody.length > 8000) {
    res.status(413).json({ error: "Payload too large" });
    return;
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    payload = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }

  const source = safeText(payload.source, 80);
  if (!allowedSources.has(source)) {
    res.status(400).json({ error: "Unknown diagnostic source" });
    return;
  }

  const event = {
    source,
    severity: payload.severity === "warning" ? "warning" : "error",
    message: safeText(payload.message, 1600),
    occurredAt: safeText(payload.occurredAt, 40),
  };

  // Vercel Runtime Logs become the backend collection point; no private financial data is accepted.
  if (event.severity === "warning") {\n    console.warn("[UANG_KAS_DIAGNOSTIC]", JSON.stringify(event));\n  } else {\n    if (event.severity === "warning") {
    console.warn("[UANG_KAS_DIAGNOSTIC]", JSON.stringify(event));
  } else {
    console.error("[UANG_KAS_DIAGNOSTIC]", JSON.stringify(event));
  }\n  }
  res.status(202).json({ accepted: true });
}
