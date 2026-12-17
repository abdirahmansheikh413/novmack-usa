import { ROLE_LABELS, type Role } from "@/lib/auth/permissions";

/** Welcome line, whose company and role this is, and what this page is for. */
export function HomeHeader({ orgName, role, fullName, purpose, actions }: { orgName: string; role: Role; fullName: string | null; purpose: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          {orgName} · {ROLE_LABELS[role]}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold">Welcome{fullName ? `, ${fullName.split(" ")[0]}` : ""}</h1>
        <p className="mt-1 text-muted-foreground">{purpose}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
