"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Small chip that shows up only while the browser is offline. When a service
 * worker controls this page it keeps routes working from cache, so the note
 * can say so; otherwise it just reports the connection state.
 */
export function OfflineIndicator() {
  const [offline, setOffline] = useState(false);
  const [cached, setCached] = useState(false);

  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      setCached(Boolean(navigator.serviceWorker?.controller));
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // The live region always stays in the DOM (visually hidden while online) so
  // screen readers announce the change instead of missing a newly inserted node.
  return (
    <span
      role="status"
      aria-live="polite"
      className={
        offline
          ? "inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs text-muted"
          : "sr-only"
      }
    >
      {offline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {cached ? "Offline - routes still work" : "Offline"}
        </>
      ) : null}
    </span>
  );
}
