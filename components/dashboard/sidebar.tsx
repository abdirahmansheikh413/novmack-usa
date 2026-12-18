"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronsLeft, Menu } from "lucide-react";
import { Logo } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { DASHBOARD_NAV } from "@/lib/navigation";

type Item = { href: string; label: string; milestone?: number };
const iconFor = (href: string) => DASHBOARD_NAV.find((n) => n.href === href)!.icon;

function NavList({ items, collapsed, onNavigate }: { items: Item[]; collapsed?: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <ul className="grid gap-1">
      {items.map((n) => {
        const Icon = iconFor(n.href);
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <li key={n.href}>
            <Link
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? n.label : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                active && "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
                collapsed && "justify-center px-0",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className={cn("truncate", collapsed && "sr-only")}>{n.label}</span>
              {n.milestone && !collapsed ? <span className="ml-auto text-[11px] font-normal text-sidebar-foreground/80">Soon</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Collapsible desktop sidebar; remembers its state in this browser. */
export function Sidebar({ items, orgName, initialCollapsed = false }: { items: Item[]; orgName: string; initialCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    // Cookie (not localStorage) so the server renders the right width with no flash.
    document.cookie = `nm.sidebar=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      <div className={cn("flex h-16 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
        <Logo />
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-heading text-base leading-tight font-extrabold text-white [font-stretch:112%]">Abdirahman</p>
            <p className="truncate text-xs text-sidebar-foreground/60">{orgName}</p>
          </div>
        )}
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-2">
        <NavList items={items} collapsed={collapsed} />
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className={cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-white", collapsed && "justify-center px-0")}
        >
          <ChevronsLeft className={cn("size-5 transition-transform", collapsed && "rotate-180")} aria-hidden />
          {!collapsed && "Collapse"}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({ items, orgName }: { items: Item[]; orgName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open navigation">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
        <SheetTitle className="flex h-16 items-center gap-2.5 px-4 text-white">
          <Logo />
          <span className="truncate">{orgName}</span>
        </SheetTitle>
        <nav aria-label="Dashboard" className="px-3">
          <NavList items={items} onNavigate={() => setOpen(false)} />
        </nav>
      </SheetContent>
    </Sheet>
  );
}
