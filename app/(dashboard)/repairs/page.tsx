import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { PLACEHOLDER_COPY } from "@/lib/navigation";
import { ComingSoon } from "@/components/dashboard/placeholder";

export const metadata: Metadata = { title: "Repairs" };

export default async function Page() {
  await requireCapability("repairs.manage");
  return <ComingSoon {...PLACEHOLDER_COPY.repairs} milestone={3} />;
}
