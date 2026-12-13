import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { PLACEHOLDER_COPY } from "@/lib/navigation";
import { ComingSoon } from "@/components/dashboard/placeholder";

export const metadata: Metadata = { title: "Maintenance" };

export default async function Page() {
  await requireCapability("maintenance.read");
  return <ComingSoon {...PLACEHOLDER_COPY.maintenance} milestone={3} />;
}
