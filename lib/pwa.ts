/**
 * Which install help to show. Pure, so it can be unit tested.
 * - "installed": already running as the installed app
 * - "ios": iPhone/iPad Safari, where installing is manual (Share → Add to Home Screen)
 * - "prompt": other browsers; the Install button appears only if the browser offers it
 * - "unsupported": iOS browsers other than Safari can't install web apps
 */
export type InstallPlatform = "installed" | "ios" | "prompt" | "unsupported";

export function installHelp({ userAgent, maxTouchPoints, standalone }: { userAgent: string; maxTouchPoints: number; standalone: boolean }): InstallPlatform {
  if (standalone) return "installed";
  // iPadOS 13+ reports itself as a Mac; touch support gives it away.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (!ios) return "prompt";
  // Chrome, Firefox and Edge on iOS identify as CriOS / FxiOS / EdgiOS.
  return /CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent) ? "unsupported" : "ios";
}

/** Driver pages the service worker keeps a copy of, so they open with no signal. */
export const OFFLINE_DRIVER_PAGES = ["/driver", "/driver/report", "/driver/receipt"] as const;
