import type { Metadata } from "next";
import { requireCapability } from "@/lib/auth/guards";
import { DriverForm } from "@/components/drivers/driver-form";
import { createDriver } from "../actions";

export const metadata: Metadata = { title: "Add driver" };

export default async function NewDriverPage() {
  await requireCapability("drivers.manage");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Add driver</h1>
      <p className="mt-1 mb-8 text-muted-foreground">You can assign vehicles and invite them to the app after saving.</p>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <DriverForm action={createDriver} submitLabel="Save driver" cancelHref="/drivers" />
      </div>
    </div>
  );
}
