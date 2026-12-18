import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="December 13, 2026">
      <p>This policy explains what information Abdirahman USA collects, how it is used and the choices you have.</p>
      <h2>Information we collect</h2>
      <ul>
        <li>Account details: name, email address, phone number and password (stored as a secure hash by our authentication provider).</li>
        <li>Company details provided during onboarding: company name, contact information, fleet size, business address and preferred language.</li>
        <li>Fleet records your organization enters: vehicles, drivers, repairs, maintenance, invoices, receipts, photos and documents.</li>
        <li>Demo and contact requests submitted through our website.</li>
        <li>Basic technical information needed to operate and secure the service, such as IP address for rate limiting.</li>
      </ul>
      <h2>How we use information</h2>
      <ul>
        <li>To provide the service to your organization and the people it authorizes.</li>
        <li>To secure accounts, prevent abuse and keep an audit trail of changes.</li>
        <li>To respond to demo and contact requests.</li>
      </ul>
      <h2>Who can see your data</h2>
      <p>Records belong to your organization and are visible only to its members according to their role. We do not sell personal information.</p>
      <h2>Service providers</h2>
      <p>We use hosting, database and storage providers to run Abdirahman USA. They process data on our behalf under their own security commitments.</p>
      <h2>Retention and deletion</h2>
      <p>Organization data is kept while the account is active. Owners can request export or deletion by contacting us.</p>
      <h2>Contact</h2>
      <p>Questions about privacy can be sent through our contact page.</p>
    </LegalPage>
  );
}
