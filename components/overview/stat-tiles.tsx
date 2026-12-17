import Link from "next/link";
import { cn } from "@/lib/utils";

export type Tile = { label: string; value: number | string; href?: string; note?: string; hint?: string; attention?: boolean };

/** The row of headline numbers at the top of a home page. `attention` marks a number that needs action. */
export function StatTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={cn("rounded-xl border bg-card p-5", t.attention && "border-warning/70")}>
          <dt className="text-sm text-muted-foreground" title={t.hint}>
            {t.label}
          </dt>
          <dd className="mt-1 font-heading text-3xl font-extrabold tabular-nums [font-stretch:112%]">
            {t.href ? (
              <Link href={t.href} className="hover:text-primary">
                {t.value}
              </Link>
            ) : (
              t.value
            )}
          </dd>
          {t.note ? <dd className="text-sm text-muted-foreground">{t.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
