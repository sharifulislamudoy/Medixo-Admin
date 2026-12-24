"use client";
// Live updates from the Cloudflare realtime worker.
// 1) POST <ticketPath> (our own /api proxy, signed in) → { ticket, url }
// 2) open a WebSocket to url?ticket=…; messages are {"event":"…","data":…}
// 3) lost connection → new ticket, try again (2 s … 30 s). 503 = live updates not set up → stay off.
// Pages keep their timer as a backup; when `connected` is true they can check less often.
import { useEffect, useRef, useState } from "react";

export function useLive(ticketPath: string | null, onEvent: (event: string, data: unknown) => void) {
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!ticketPath) return;
    let stopped = false;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let ping: ReturnType<typeof setInterval> | undefined;
    let delay = 2000;

    const later = () => {
      if (stopped) return;
      retry = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 30000);
    };
    async function connect() {
      try {
        const r = await fetch(ticketPath!, { method: "POST", cache: "no-store" });
        if (r.status === 503) return; // not configured: the page's timer does the work
        if (!r.ok) return later();
        const { ticket, url } = (await r.json()) as { ticket: string; url: string };
        if (stopped) return;
        ws = new WebSocket(url + "?ticket=" + encodeURIComponent(ticket));
        ws.onopen = () => {
          delay = 2000;
          setConnected(true);
          ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send("ping"), 30000);
          handler.current("connected", null); // catch up on anything missed while offline
        };
        ws.onmessage = (e) => {
          if (e.data === "pong") return;
          try {
            const m = JSON.parse(String(e.data)) as { event: string; data: unknown };
            handler.current(m.event, m.data);
          } catch {
            /* ignore */
          }
        };
        ws.onclose = () => {
          clearInterval(ping);
          setConnected(false);
          later();
        };
      } catch {
        later();
      }
    }
    void connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(ping);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      setConnected(false);
    };
  }, [ticketPath]);

  return connected;
}
