import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { PLACEHOLDER_COPY } from "@/lib/navigation";
import { ComingSoon } from "@/components/dashboard/placeholder";

export const metadata: Metadata = { title: "Drivers" };

export default async function Page() {
  await requireCapability("drivers.manage");
  return <ComingSoon {...PLACEHOLDER_COPY.drivers} milestone={2} />;
}
