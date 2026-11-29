import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy · Hada" };

// Plain-English draft written from what the code does. Have it reviewed before relying on it.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="29 November 2026">
      <section>
        <p>Hada is an AI assistant that does tasks for you. To do that it has to store what you ask it and what it makes. This page says what we keep, who else handles it, and how to get it deleted.</p>
      </section>
      <section>
        <h2>What we store</h2>
        <ul>
          <li>Your account: email address and sign-in details.</li>
          <li>What you do in Hada: your messages, Hada&apos;s replies and work steps, Spaces, Docs, workflows, and things Hada remembers about you to do a better job.</li>
          <li>Connected accounts: if you connect Google or Telegram, the access tokens needed to act for you. Google tokens are stored encrypted.</li>
          <li>Usage: how many messages and how much model time you use, so we can apply plan limits.</li>
        </ul>
      </section>
      <section>
        <h2>Who else handles it</h2>
        <p>We use a few services to run Hada. Each only gets what it needs for its part:</p>
        <ul>
          <li>Supabase stores the database and handles sign-in. Railway hosts the app.</li>
          <li>AI model providers (for example OpenRouter, Anthropic, OpenAI or Google) receive the conversation needed to answer each message.</li>
          <li>Web search providers (Brave and Tavily) receive the search queries Hada makes for you.</li>
          <li>Google and Telegram, only if you connect them, so Hada can read or act on your mail, calendar, Drive or chats as you ask.</li>
          <li>Stripe handles payments for paid plans. We never see your full card number.</li>
        </ul>
        <p className="mt-3">We don&apos;t sell your data, show ads, or use your content to train our own models.</p>
      </section>
      <section>
        <h2>Sharing</h2>
        <p>Docs are private unless you share one. A shared Doc can be read by anyone who has its link until you stop sharing it.</p>
      </section>
      <section>
        <h2>Cookies and local storage</h2>
        <p>We use cookies to keep you signed in and remember your language. If you type a task before signing up, your browser keeps it for up to a week so Hada can start on it once you&apos;re in. We don&apos;t use advertising or tracking cookies.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Disconnect Google or Telegram at any time in Settings.</li>
          <li>To get a copy of your data or delete your account and everything in it, email <a href={`mailto:${CONTACT_EMAIL}`} className="text-zinc-950 underline underline-offset-2">{CONTACT_EMAIL}</a>.</li>
        </ul>
      </section>
      <section>
        <h2>Changes</h2>
        <p>If we change this page in a way that matters, we&apos;ll update the date above.</p>
      </section>
    </LegalPage>
  );
}
