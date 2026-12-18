import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

const COLS = [
  { title: "Product", links: [["/features", "Features"], ["/fleet-solutions", "Fleet solutions"], ["/driver-solutions", "Driver solutions"]] },
  { title: "Company", links: [["/about", "About"], ["/contact", "Contact"], ["/demo", "Request a demo"]] },
  { title: "Account", links: [["/login", "Log in"], ["/register", "Create account"]] },
  { title: "Legal", links: [["/privacy", "Privacy policy"], ["/terms", "Terms of service"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="bg-navy-950 text-white/75">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[2fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Wordmark inverted />
          <p className="mt-4 text-sm leading-relaxed">
            Fleet, repair, maintenance and invoice management for commercial trucking companies.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h2 className="mb-3 text-sm font-semibold text-white">{c.title}</h2>
            <ul className="grid gap-1">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-1.5 text-sm hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs sm:px-6">© {new Date().getFullYear()} Abdirahman USA. All rights reserved.</p>
      </div>
    </footer>
  );
}
