import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="December 13, 2026">
      <p>These terms govern use of the Abdirahman USA platform by organizations and the people they invite.</p>
      <h2>Accounts</h2>
      <p>You must provide accurate information and keep your password confidential. Organization owners are responsible for the members they invite and the roles they assign.</p>
      <h2>Your data</h2>
      <p>Your organization owns the records it enters. You grant Abdirahman USA permission to store and process them only to provide the service.</p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Do not upload unlawful content or content you have no right to share.</li>
        <li>Do not attempt to access another organization&apos;s data or interfere with the service.</li>
      </ul>
      <h2>Availability</h2>
      <p>We work to keep the service available but do not guarantee uninterrupted access. Keep your own copies of critical documents.</p>
      <h2>Changes</h2>
      <p>We may update these terms and will notify account owners of material changes.</p>
      <h2>Contact</h2>
      <p>Questions about these terms can be sent through our contact page.</p>
    </LegalPage>
  );
}
