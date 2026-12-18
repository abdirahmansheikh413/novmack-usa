"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Wordmark } from "@/components/brand/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/features", label: "Features" },
  { href: "/fleet-solutions", label: "Fleet solutions" },
  { href: "/driver-solutions", label: "Driver solutions" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({ demo = false }: { demo?: boolean }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950 text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Wordmark inverted />
        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 xl:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={path === n.href ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-white/75 transition-colors hover:bg-white/10 hover:text-white",
                path === n.href && "bg-white/10 text-white",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="text-white hover:bg-white/10 hover:text-white" />
          {demo && (
            <Link href="/try" className="hidden rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-white/85 hover:text-white md:block">
              Try the demo
            </Link>
          )}
          <Link href="/login" className="hidden rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-white/85 hover:text-white sm:block">
            Log in
          </Link>
          <Button asChild size="lg" className="hidden h-10 px-4 sm:inline-flex">
            <Link href="/demo">Request a demo</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" className="text-white hover:bg-white/10 hover:text-white xl:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80">
              <SheetTitle className="px-4 pt-4">Menu</SheetTitle>
              <nav aria-label="Mobile" className="grid gap-1 p-4">
                {[...NAV, ...(demo ? [{ href: "/try", label: "Try the demo" }] : []), { href: "/login", label: "Log in" }, { href: "/register", label: "Create account" }].map((n) => (
                  <Link key={n.href} href={n.href} className="rounded-md px-3 py-3 text-base font-medium hover:bg-muted">
                    {n.label}
                  </Link>
                ))}
                <Button asChild size="lg" className="mt-3 h-11">
                  <Link href="/demo">Request a demo</Link>
                </Button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
