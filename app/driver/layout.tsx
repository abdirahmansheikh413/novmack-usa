import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";

/** Phone-first shell for drivers. Each page checks the session itself. */
export default function DriverLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-muted">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-navy-950 px-4 py-2 text-white">
        <Wordmark inverted href="/driver" />
        <div className="flex items-center gap-1">
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          <Link href="/settings" className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">
            Profile
          </Link>
          <form action="/auth/signout" method="post">
            <button className="min-h-11 rounded-md px-3 text-sm font-medium text-white/80 hover:text-white">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto grid max-w-md gap-5 px-4 py-6">{children}</main>
    </div>
  );
}
