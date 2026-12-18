import Link from "next/link";
import { cn } from "@/lib/utils";

/** Abdirahman USA wordmark: an "A" monogram plus the name set in Archivo wide. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="7" fill="var(--blue-500)" />
      <path d="M8.5 24 16 8l7.5 16M11.2 18.5h9.6" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ href = "/", className, inverted }: { href?: string; className?: string; inverted?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 rounded-md", className)} aria-label="Abdirahman USA home">
      <Logo />
      <span className={cn("font-heading text-xl font-extrabold [font-stretch:112%]", inverted ? "text-white" : "text-foreground")}>
        Abdirahman
        <span className="ml-1.5 text-sm font-bold text-blue-bright">USA</span>
      </span>
    </Link>
  );
}
