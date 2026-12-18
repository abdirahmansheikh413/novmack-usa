// Abdirahman USA service worker.
//
// What it keeps on the phone:
// - The app shell: build files (hashed, never change), icons and the offline page.
// - Three driver pages (home, report a problem, send a receipt), so a driver with no signal can still
//   open them and save a report or receipt to the phone's outbox. Always fetched fresh when online;
//   the saved copy is used only when the network fails. Deleted on sign-out.
//
// What it never keeps: office pages, API responses, files, or anything for a signed-out user.
const SHELL = "novmack-shell-v3";
const PAGES = "novmack-driver-pages-v1";
const OFFLINE = "/offline";
const DRIVER_PAGES = ["/driver", "/driver/report", "/driver/receipt"];
// Bumped on sign-out, so a page refresh already in flight can't save a copy afterwards.
let generation = 0;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll([OFFLINE, "/icons/192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = [SHELL, PAGES];
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

/**
 * Saves a driver page only if it really is that page (not a redirect to login or to the office app),
 * plus the build files it loads, so it still works (not just shows) with no signal.
 */
async function savePage(path, res, startedAt) {
  if (!res.ok || res.redirected || res.type !== "basic") return;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return;
  const html = await res.clone().text();
  if (startedAt !== generation) return;
  const cache = await caches.open(PAGES);
  await cache.put(path, res);
  if (startedAt !== generation) return void (await caches.delete(PAGES));
  const shell = await caches.open(SHELL);
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  await Promise.all(
    assets.map(async (asset) => {
      if (await shell.match(asset)) return;
      const r = await fetch(asset).catch(() => null);
      if (r && r.ok) await shell.put(asset, r);
    }),
  );
}

self.addEventListener("message", (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const type = event.data && event.data.type;
  if (type === "clear-private") {
    generation++;
    event.waitUntil(caches.delete(PAGES));
  } else if (type === "warm-driver") {
    const startedAt = generation;
    // Asked by a signed-in driver's page: refresh the saved copies while there's signal.
    event.waitUntil(
      Promise.all(
        DRIVER_PAGES.map((path) =>
          fetch(path, { credentials: "same-origin", cache: "no-store" })
            .then((res) => savePage(path, res, startedAt))
            .catch(() => {}),
        ),
      ),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  // Hashed build assets never change, so cache-first is safe.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode !== "navigate") return;

  // Driver pages: network first; the saved copy only when there's no connection.
  if (DRIVER_PAGES.includes(url.pathname)) {
    const startedAt = generation;
    event.respondWith(
      fetch(req)
        .then((res) => {
          event.waitUntil(savePage(url.pathname, res.clone(), startedAt));
          return res;
        })
        .catch(async () => (await caches.match(url.pathname, { cacheName: PAGES })) || (await caches.match(OFFLINE))),
    );
    return;
  }

  // Everything else: always the network; the offline page only when it fails.
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
});
