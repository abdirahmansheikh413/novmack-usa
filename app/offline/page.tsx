import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "You're offline" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-navy-950 px-6 text-center text-white">
      <div className="max-w-sm">
        <WifiOff className="mx-auto size-10 text-blue-bright" aria-hidden />
        <h1 className="mt-4 text-2xl font-extrabold">You&apos;re offline</h1>
        <p className="mt-2 text-white/75">NovMack needs a connection to load your fleet data. Reconnect and try again.</p>
      </div>
    </main>
  );
}
