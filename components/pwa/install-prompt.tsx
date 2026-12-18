"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { installHelp, type InstallPlatform } from "@/lib/pwa";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISS_KEY = "novmack-install-dismissed";
const DISMISS_DAYS = 30;

const noSubscribe = () => () => {};

/** "ios", "prompt" etc. for this browser, or null when the banner was dismissed recently. Browser only. */
function currentPlatform(): InstallPlatform | null {
  const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  if (Date.now() - dismissed < DISMISS_DAYS * 86_400_000) return null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return installHelp({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, standalone });
}

/**
 * "Install Abdirahman on this phone". Chrome/Edge/Android get a one-tap Install button (the browser's
 * own prompt); iPhone/iPad Safari has no prompt, so it shows the two taps to do it by hand.
 * Hidden when already installed, on desktop browsers without install support, or for 30 days after "Not now".
 */
export function InstallPrompt({ className }: { className?: string }) {
  const platform = useSyncExternalStore(noSubscribe, currentPlatform, () => null);
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // show our own button instead of the browser's mini-bar
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Chrome/Edge/Android offer a prompt; iPhone Safari needs the manual steps; otherwise nothing to show.
  const mode = hidden || !platform || platform === "installed" ? null : event && platform === "prompt" ? "prompt" : platform === "ios" ? "ios" : null;
  if (!mode) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  }

  async function install() {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    setEvent(null);
    if (outcome === "accepted") setHidden(true);
  }

  return (
    <section aria-labelledby="install-h" className={`relative grid min-w-0 gap-3 rounded-2xl border bg-card p-5 ${className ?? ""}`}>
      <Button type="button" variant="ghost" size="icon" className="absolute top-2 right-2 size-11" onClick={dismiss} aria-label="Not now">
        <X aria-hidden />
      </Button>
      <h2 id="install-h" className="flex items-center gap-2 pr-10 text-lg font-bold">
        <Download className="size-5 text-primary" aria-hidden /> Install Abdirahman on this phone
      </h2>
      <p className="text-sm text-muted-foreground">Opens full screen from your home screen, and lets you report problems and send receipts even with no signal.</p>
      {mode === "prompt" ? (
        <Button type="button" className="h-11" onClick={install}>
          Install app
        </Button>
      ) : (
        <ol className="grid gap-2 text-sm">
          <li className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">1</span>
            Tap <Share className="size-4" aria-label="Share" /> at the bottom of Safari
          </li>
          <li className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">2</span>
            Choose <SquarePlus className="size-4" aria-hidden /> <strong>Add to Home Screen</strong>
          </li>
        </ol>
      )}
    </section>
  );
}
