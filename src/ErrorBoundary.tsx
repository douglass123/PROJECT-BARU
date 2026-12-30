import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportClientError } from "./lib/diagnostics";

type Props = { children: ReactNode };
type State = { error: Error | null };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError("react.error-boundary", `${error.message}\n${info.componentStack ?? ""}`);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="fatal-screen" role="alert">
          <div className="fatal-code">SYSTEM INTERRUPTION / 500</div>
          <h1>Workspace paused.</h1>
          <p>Terjadi kesalahan saat menampilkan halaman. Data keuangan di database tidak diubah oleh layar pemulihan ini.</p>
          <button className="primary-button" onClick={() => window.location.reload()}>Muat ulang workspace</button>
          <small>Diagnostic event telah dikirim jika endpoint monitoring tersedia.</small>
        </main>
      );
    }
    return this.props.children;
  }
}
