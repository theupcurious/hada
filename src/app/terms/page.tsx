import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Terms · Hada" };

// Plain-English draft. Have it reviewed before relying on it.
export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="29 November 2026">
      <section>
        <p>By using Hada you agree to these terms. They&apos;re short on purpose.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <ul>
          <li>Keep your sign-in details safe. You&apos;re responsible for what happens in your account.</li>
          <li>You need to be old enough to agree to these terms where you live.</li>
        </ul>
      </section>
      <section>
        <h2>Your content</h2>
        <p>What you put into Hada and what it makes for you is yours. You let us store and process it only to run the service for you.</p>
      </section>
      <section>
        <h2>Check the work</h2>
        <p>Hada uses AI models, which can get things wrong. Check results before relying on them, especially for legal, medical, financial or other important decisions. Actions that affect other people, like sending an email, wait for your approval. You&apos;re responsible for what you approve.</p>
      </section>
      <section>
        <h2>Fair use</h2>
        <ul>
          <li>Don&apos;t use Hada to break the law, harm others, send spam, or get into accounts or systems you aren&apos;t allowed to.</li>
          <li>Don&apos;t try to get around plan limits or disrupt the service.</li>
        </ul>
        <p className="mt-3">We may suspend accounts that break these rules.</p>
      </section>
      <section>
        <h2>Plans</h2>
        <p>Each plan has monthly limits shown on the pricing section of our home page. Paid plans, when available, renew monthly until you cancel; cancelling stops the next renewal.</p>
      </section>
      <section>
        <h2>The service</h2>
        <p>We work to keep Hada running and your data safe, but the service is provided as is, without guarantees that it will always be available or error-free. To the extent the law allows, we aren&apos;t liable for indirect losses from using it.</p>
      </section>
      <section>
        <h2>Changes and ending</h2>
        <p>We may update these terms; if a change matters, we&apos;ll update the date above. You can stop using Hada and ask us to delete your account at any time.</p>
      </section>
    </LegalPage>
  );
}
