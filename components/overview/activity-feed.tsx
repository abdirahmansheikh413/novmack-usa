import type { FeedItem } from "@/lib/services/overview";
import { Empty, Panel } from "./panel";

const timeAgo = (iso: string, now: number) => {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function ActivityFeed({ items, now }: { items: FeedItem[]; now: number }) {
  return (
    <Panel id="activity" title="Recent activity">
      {items.length ? (
        <ol className="mt-4 grid gap-3">
          {items.map((a) => (
            <li key={a.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span>
                {a.actor ? (
                  <>
                    <span className="font-medium">{a.actor}</span> {a.text.charAt(0).toLowerCase() + a.text.slice(1)}
                  </>
                ) : (
                  a.text
                )}
              </span>
              <time dateTime={a.at} className="shrink-0 text-muted-foreground">
                {timeAgo(a.at, now)}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>Changes to vehicles, drivers and files will show here.</Empty>
      )}
    </Panel>
  );
}
