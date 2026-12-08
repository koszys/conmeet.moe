import type { Metadata } from 'next';
import { Mail } from 'lucide-react';
import { SpinBackdrop } from '@/shared/components/miku';
import { BackLink } from '@/shared/components/ui';
import { ContactForm } from './_components/ContactForm';
import { DirectEmailCard } from './_components/DirectEmailCard';

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Get in touch with the conmeet.moe team for support, feedback, or takedown requests.',
};

export default function ContactPage() {
  return (
    <main className="relative mx-auto w-full max-w-3xl flex-1 overflow-hidden px-4 py-8 sm:px-6 md:py-12">
      <SpinBackdrop />

      <div className="relative">
        <BackLink href="/" className="mb-6">
          Back to Home
        </BackLink>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <span className="border-ink bg-accent-pop font-display inline-flex items-center gap-1.5 border-2 px-2.5 py-1 text-xs text-white uppercase shadow-[2px_2px_0_var(--ink)]">
              <Mail className="h-3.5 w-3.5" />
              COMMUNITY SUPPORT
            </span>
          </div>

          <h1 className="font-display mt-3 text-2xl tracking-wide uppercase sm:text-3xl md:text-4xl">
            Contact Us
            <span className="text-accent ml-3">✦</span>
          </h1>

          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
            Have a question, bug report, moderation concern, or privacy request? Send us a message
            below or reach out directly by email.
          </p>
        </div>

        <DirectEmailCard />
        <ContactForm />
      </div>
    </main>
  );
}
