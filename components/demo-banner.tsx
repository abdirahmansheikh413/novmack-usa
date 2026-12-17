import Link from "next/link";

/** Shown on every signed-in page while the visitor is inside the demo company. */
export function DemoBanner() {
  return (
    <div role="note" className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
      <span className="font-semibold">Demo:</span> sample data shared with other visitors. Uploads and invitations are off.{" "}
      <Link href="/try" className="font-medium underline underline-offset-2">
        Switch role
      </Link>
    </div>
  );
}
