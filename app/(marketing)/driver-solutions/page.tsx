import type { Metadata } from "next";
import { Camera, FileText, Gauge, Wrench } from "lucide-react";
import { CtaBand, FeatureCard, PageHero, Section, SectionHeading } from "@/components/marketing/sections";
import { PhonePreview } from "@/components/marketing/phone-preview";

export const metadata: Metadata = { title: "Driver solutions", description: "A mobile driver portal for reporting problems, updating mileage and uploading receipts." };

export default function DriverSolutionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Driver solutions"
        title="Report a problem from the cab in under a minute"
        lead="A mobile-first portal with large, simple controls. Drivers see only the vehicles and records assigned to them."
      />
      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionHeading title="What drivers can do" />
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <FeatureCard icon={Wrench} title="Report issues" body="Describe the problem, set priority and attach photos." />
              <FeatureCard icon={Gauge} title="Update mileage" body="Log the odometer so maintenance stays on schedule." />
              <FeatureCard icon={Camera} title="Upload receipts" body="Photograph fuel and repair receipts straight from the phone." />
              <FeatureCard icon={FileText} title="View documents" body="Registration and other documents the manager has shared." />
            </div>
          </div>
          <PhonePreview />
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
