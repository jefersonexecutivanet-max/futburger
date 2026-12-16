import { useEffect, useRef } from 'react';

export function usePolling(fn, ms, active = true) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => fnRef.current(), ms);
    return () => clearInterval(t);
  }, [ms, active]);
}

export function useWs(onMessage, active = true) {
  const cb = useRef(onMessage);
  cb.current = onMessage;
  useEffect(() => {
    if (!active) return;
    // Em produção com frontend e backend em hosts diferentes, use VITE_WS_BASE.
    const base = typeof import.meta.env !== 'undefined' && import.meta.env.VITE_WS_BASE
      ? import.meta.env.VITE_WS_BASE
      : (() => {
          const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          return `${proto}//${window.location.host}`;
        })();
    const url = `${base}/ws`;
    let ws;
    let closed = false;
    let retry;
    function connect() {
      try { ws = new WebSocket(url); } catch { return; }
      ws.onmessage = (e) => { try { cb.current(JSON.parse(e.data)); } catch {} };
      ws.onclose = () => { if (!closed) retry = setTimeout(connect, 3000); };
      ws.onerror = () => { try { ws.close(); } catch {} };
    }
    connect();
    return () => { closed = true; clearTimeout(retry); try { ws && ws.close(); } catch {} };
  }, [active]);
}
