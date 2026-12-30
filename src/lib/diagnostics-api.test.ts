import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../../api/diagnostics";

type MockResponse = {
  headers: Record<string, string>;
  code: number;
  payload: unknown;
  setHeader(name: string, value: string): void;
  status(code: number): MockResponse;
  json(value: unknown): void;
};

function createResponse(): MockResponse {
  return {
    headers: {},
    code: 200,
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.payload = value; },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("diagnostics collector endpoint", () => {
  it("accepts Supabase backend warnings without logging them as errors", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const res = createResponse();
    handler({
      method: "POST",
      headers: { origin: "https://preview.example", host: "preview.example" },
      body: { source: "supabase.backend", severity: "warning", message: "HTTP 503", occurredAt: new Date().toISOString() },
    }, res);

    expect(res.code).toBe(202);
    expect(res.payload).toEqual({ accepted: true });
    expect(warn).toHaveBeenCalledOnce();
  });

  it("accepts Supabase network errors", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = createResponse();
    handler({
      method: "POST",
      headers: { origin: "https://preview.example", host: "preview.example" },
      body: { source: "supabase.network", severity: "error", message: "Network unavailable" },
    }, res);

    expect(res.code).toBe(202);
    expect(error).toHaveBeenCalledOnce();
  });

  it("rejects unknown diagnostic sources", () => {
    const res = createResponse();
    handler({
      method: "POST",
      headers: { origin: "https://preview.example", host: "preview.example" },
      body: { source: "unknown", message: "test" },
    }, res);

    expect(res.code).toBe(400);
  });

  it("rejects oversized payloads", () => {
    const res = createResponse();
    handler({
      method: "POST",
      headers: { origin: "https://preview.example", host: "preview.example" },
      body: { source: "window.error", message: "x".repeat(9000) },
    }, res);

    expect(res.code).toBe(413);
  });

  it("rejects cross-origin requests", () => {
    const res = createResponse();
    handler({
      method: "POST",
      headers: { origin: "https://attacker.example", host: "preview.example" },
      body: { source: "window.error", message: "test" },
    }, res);

    expect(res.code).toBe(403);
  });

  it("rejects non-POST requests", () => {
    const res = createResponse();
    handler({ method: "GET", headers: { host: "preview.example" } }, res);

    expect(res.code).toBe(405);
    expect(res.headers.Allow).toBe("POST");
  });
});
