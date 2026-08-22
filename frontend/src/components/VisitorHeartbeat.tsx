import { useEffect } from 'react';
import { apiFetch as fetch } from '../api-url';

const HEARTBEAT_MS = 2 * 60_000;

export function VisitorHeartbeat() {
  useEffect(() => {
    const heartbeat = () => {
      if (document.visibilityState !== 'visible') return;
      void fetch('/api/public/visitors/heartbeat', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => undefined);
    };
    heartbeat();
    const timer = window.setInterval(heartbeat, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', heartbeat);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', heartbeat); };
  }, []);
  return null;
}
