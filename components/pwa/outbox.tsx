"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, Loader2, RefreshCw, Trash2, Wrench, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendItem } from "@/lib/driver-send";
import { describeItem, listOutbox, outboxAvailable, putOutbox, removeOutbox, retryDelayMs, subscribeOutbox, type OutboxItem } from "@/lib/outbox";

let running = false;
const noSubscribe = () => () => {};

/**
 * Sends everything waiting in this user's outbox, oldest first. Stops at the first item that can't
 * get through (no signal), so items keep their order. Returns how many were sent.
 */
export async function flushOutbox(userId: string, { force = false } = {}): Promise<{ sent: number; rejected: number; photosFailed: number }> {
  const total = { sent: 0, rejected: 0, photosFailed: 0 };
  if (running || !outboxAvailable() || !navigator.onLine) return total;
  running = true;
  const work = async () => {
    for (const item of await listOutbox(userId)) {
      if (item.status !== "waiting") continue;
      const last = item.lastTriedAt ? Date.parse(item.lastTriedAt) : 0;
      if (!force && Date.now() - last < retryDelayMs(item.attempts)) continue;
      // Count the attempt before sending: if the answer is lost, the next try knows to check first.
      item.attempts += 1;
      item.lastTriedAt = new Date().toISOString();
      await putOutbox(item);
      try {
        const res = await sendItem(item);
        if (res.result === "sent") {
          await removeOutbox(item.id);
          total.sent++;
          total.photosFailed += res.photosFailed ?? 0;
        } else if (res.result === "rejected") {
          const firstFieldError = Object.values(res.state.fieldErrors ?? {}).flat()[0];
          await putOutbox({ ...item, status: "rejected", message: firstFieldError ?? res.state.message ?? "The office system didn't accept this." });
          total.rejected++;
        } else {
          await putOutbox(item); // keeps any progress made before the signal dropped
          break;
        }
      } catch {
        await putOutbox({ ...item, message: "Something went wrong. It will try again." });
      }
    }
  };
  try {
    // One tab at a time, so two open tabs never send the same item twice.
    if ("locks" in navigator) await navigator.locks.request("novmack-outbox", { ifAvailable: true }, (lock) => (lock ? work() : undefined));
    else await work();
  } finally {
    running = false;
  }
  return total;
}

export function useOutbox(userId: string) {
  const [items, setItems] = useState<OutboxItem[] | null>(null);
  const reload = useCallback(() => {
    Promise.resolve(outboxAvailable() ? listOutbox(userId) : []).then(setItems, () => setItems([]));
  }, [userId]);
  useEffect(() => {
    reload();
    return subscribeOutbox(reload);
  }, [reload]);
  return items;
}

function announce(r: { sent: number; rejected: number; photosFailed: number }) {
  if (r.sent) toast.success(r.sent === 1 ? "Your saved report or receipt was sent." : `${r.sent} saved items were sent.`);
  if (r.photosFailed) toast.warning(`${r.photosFailed === 1 ? "A photo" : `${r.photosFailed} photos`} couldn't be uploaded. You can add them from the report.`);
  if (r.rejected) toast.error("Something you saved needs a fix. See “Waiting to send”.");
}

/**
 * Mounted on every driver page: sends saved items when the phone comes back online, and asks the
 * service worker to keep the driver pages ready for the next time there's no signal.
 */
export function OutboxRunner({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const go = async (force = false) => {
      const r = await flushOutbox(userId, { force });
      if (stopped) return;
      announce(r);
      if (r.sent) router.refresh();
    };
    const onOnline = () => void go(true);
    void go();
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(() => void go(), 15_000);
    navigator.serviceWorker?.ready.then((reg) => reg.active?.postMessage({ type: "warm-driver" })).catch(() => {});
    return () => {
      stopped = true;
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
  }, [userId, router]);
  return null;
}

/** "Waiting to send" list on the driver's home screen. Shows nothing when the outbox is empty. */
export function OutboxList({ userId }: { userId: string }) {
  const router = useRouter();
  const items = useOutbox(userId);
  const [sending, setSending] = useState(false);
  // Set by the forms when they save offline. Read in the browser: offline, this page is the phone's saved copy.
  const justSaved = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).has("saved"), () => false);

  if (!items?.length) return null;

  async function sendNow() {
    setSending(true);
    try {
      const r = await flushOutbox(userId, { force: true });
      announce(r);
      if (r.sent) router.refresh();
      else if (!navigator.onLine) toast.info("Still no connection. It will send by itself when you're back online.");
    } finally {
      setSending(false);
    }
  }

  async function remove(item: OutboxItem) {
    if (!window.confirm(`Delete “${describeItem(item)}” from this phone? It hasn't been sent.`)) return;
    await removeOutbox(item.id);
  }

  return (
    <section aria-labelledby="outbox-h" className="grid min-w-0 gap-3 rounded-2xl border-2 border-warning/60 bg-card p-5">
      <h2 id="outbox-h" className="flex items-center gap-2 text-lg font-bold">
        <CloudOff className="size-5" aria-hidden /> Waiting to send
      </h2>
      <p className="text-sm text-muted-foreground" role={justSaved ? "status" : undefined}>
        {justSaved ? "Saved on this phone. " : ""}
        These send by themselves when you have signal. Keep the app installed and don&apos;t clear its data until they&apos;re gone.
      </p>
      <ul className="grid min-w-0 gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex min-w-0 items-start gap-3 rounded-xl border bg-background p-3">
            {item.type === "report" ? <Wrench className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden /> : <Receipt className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{describeItem(item)}</span>
              <span className="block text-xs text-muted-foreground">
                {item.type === "report" ? "Problem report" : "Receipt"}
                {item.files.length ? ` · ${item.files.length} photo${item.files.length === 1 ? "" : "s"}` : ""} · saved{" "}
                {new Date(item.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </span>
              {item.status === "rejected" ? (
                <span className="mt-1 block text-sm font-medium break-words text-destructive">Not sent: {item.message}</span>
              ) : item.message ? (
                <span className="mt-1 block text-xs text-muted-foreground">{item.message}</span>
              ) : null}
            </span>
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" onClick={() => remove(item)} aria-label={`Delete ${describeItem(item)} from this phone`}>
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" className="h-11" onClick={sendNow} disabled={sending}>
        {sending ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />} Send now
      </Button>
    </section>
  );
}
