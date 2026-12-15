import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "You're offline" };

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-navy-950 px-6 text-center text-white">
      <div className="max-w-sm">
        <WifiOff className="mx-auto size-10 text-blue-bright" aria-hidden />
        <h1 className="mt-4 text-2xl font-extrabold">You&apos;re offline</h1>
        <p className="mt-2 text-white/75">This page needs a connection. Reconnect and try again.</p>
        <p className="mt-4 text-sm text-white/75">
          Drivers: if you&apos;ve opened the app with signal before, <a href="/driver" className="font-semibold text-white underline underline-offset-4">your truck page</a> still works, and you can report a problem or send a receipt. They&apos;re sent when you&apos;re back online.
        </p>
      </div>
    </main>
  );
}
