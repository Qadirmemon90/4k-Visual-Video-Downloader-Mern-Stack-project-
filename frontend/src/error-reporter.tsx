import { Component, type ErrorInfo, type ReactNode } from 'react';
import { apiUrl } from './api-url';

interface ErrorPayload { name: string; message: string; stack?: string; route: string }

function report(payload: ErrorPayload) {
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    const accepted = navigator.sendBeacon(apiUrl('/api/public/errors'), new Blob([body], { type: 'application/json' }));
    if (accepted) return;
  }
  void fetch(apiUrl('/api/public/errors'), { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
}

function errorPayload(value: unknown, fallbackName = 'Error'): ErrorPayload {
  if (value instanceof Error) return { name: value.name || fallbackName, message: value.message || 'Unknown browser error', ...(value.stack ? { stack: value.stack } : {}), route: window.location.pathname };
  return { name: fallbackName, message: typeof value === 'string' ? value : 'Unknown browser error', route: window.location.pathname };
}

export function installWebErrorReporter() {
  window.addEventListener('error', (event) => report(errorPayload(event.error ?? event.message, 'WindowError')));
  window.addEventListener('unhandledrejection', (event) => report(errorPayload(event.reason, 'UnhandledRejection')));
}

export class WebErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    report({ ...errorPayload(error, 'ReactRenderError'), stack: `${error.stack ?? ''}\n${info.componentStack ?? ''}`.slice(0, 8000) });
  }

  override render() {
    if (this.state.failed) return <main className="fatal-error"><div><span>Something went wrong</span><h1>The website hit an unexpected browser error.</h1><p>The issue has been recorded in the protected Admin Error Center. Reload the page to try again.</p><button className="primary-button" onClick={() => window.location.reload()}>Reload website</button></div></main>;
    return this.props.children;
  }
}
