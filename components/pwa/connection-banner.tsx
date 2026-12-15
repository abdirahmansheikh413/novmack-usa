"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Tells drivers they're offline and what still works. */
export function ConnectionBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <p role="status" className="flex items-start gap-2 bg-warning px-4 py-2 text-sm font-medium text-navy-950">
      <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      No signal. You can still report a problem or send a receipt: it&apos;s saved on this phone and sent when you&apos;re back online.
    </p>
  );
}
