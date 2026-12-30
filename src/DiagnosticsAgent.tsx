import { useEffect, useState } from "react";
import { getRecentDiagnostics, subscribeToDiagnostics, type DiagnosticEvent } from "./lib/diagnostics";

export default function DiagnosticsAgent() {
  const [events, setEvents] = useState<DiagnosticEvent[]>(getRecentDiagnostics);
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);

  useEffect(() => {
    const unsubscribe = subscribeToDiagnostics((event) => {
      setEvents(getRecentDiagnostics());
      if (event.source === "network") setOnline(event.message.includes("restored"));
    });
    const updateNetwork = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    return () => {
      unsubscribe();
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, []);

  return (
    <aside className="diagnostics-agent" aria-label="System diagnostics">
      <button className="diagnostics-trigger" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className={`diagnostics-pulse ${online ? "is-online" : "is-offline"}`} />
        <span>SYS MONITOR</span>
        <strong>{online ? (events.some((event) => event.severity === "error") ? `${events.filter((event) => event.severity === "error").length} ALERT` : "NOMINAL") : "OFFLINE"}</strong>
      </button>
      {open && (
        <section className="diagnostics-popover" aria-live="polite">
          <div className="diagnostics-popover-head"><b>RUNTIME DIAGNOSTICS</b><span>{online ? "CONNECTED" : "DISCONNECTED"}</span></div>
          {events.length === 0 ? <p>No client errors captured in this session.</p> : events.slice(0, 5).map((event) => (
            <article className="diagnostics-event" key={event.id}>
              <span className={event.severity === "error" ? "diagnostic-error" : "diagnostic-warning"}>{event.severity.toUpperCase()}</span>
              <b>{event.source}</b>
              <p>{event.message}</p>
              <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleTimeString()}</time>
            </article>
          ))}
          <small>Monitoring only. No automatic code or database changes are performed.</small>
        </section>
      )}
    </aside>
  );
}
