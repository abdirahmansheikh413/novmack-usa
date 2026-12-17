import Link from "next/link";
import { cn } from "@/lib/utils";

/** A titled card on a home page. The heading links to the full page when `href` is given. */
export function Panel({ id, title, href, action, className, children }: { id: string; title: string; href?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn("rounded-2xl border bg-card p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-lg font-bold">
          {href ? (
            <Link href={href} className="hover:text-primary">
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 text-muted-foreground">{children}</p>;
}
