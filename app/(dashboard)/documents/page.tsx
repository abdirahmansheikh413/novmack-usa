import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { PLACEHOLDER_COPY } from "@/lib/navigation";
import { ComingSoon } from "@/components/dashboard/placeholder";

export const metadata: Metadata = { title: "Documents" };

export default async function Page() {
  await requireCapability("documents.read");
  return <ComingSoon {...PLACEHOLDER_COPY.documents} milestone={2} />;
}
