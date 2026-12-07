import type { Metadata } from 'next';
import Link from 'next/link';
import { SpinBackdrop } from '@/shared/components/miku';
import { BackLink } from '@/shared/components/ui';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Learn how conmeet.moe collects, uses, and protects your information.',
};

const LAST_UPDATED = 'December 7, 2026';

const TOC_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'data-we-collect', label: 'Data We Collect' },
  { id: 'accounts-and-media', label: 'Accounts, Authentication & Media' },
  { id: 'cookies-and-storage', label: 'Cookies & Local Storage' },
  { id: 'contact-us', label: 'Contact Us' },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="relative mx-auto w-full max-w-4xl flex-1 overflow-hidden px-4 py-8 sm:px-6 md:py-12">
      <SpinBackdrop />

      <div className="relative space-y-6">
        <BackLink href="/">Back to Home</BackLink>

        {/* Page Header */}
        <header className="border-ink border-b-2 border-dashed pb-6">
          <h1 className="font-display mt-3 text-3xl tracking-wide uppercase [text-shadow:2px_2px_0_color-mix(in_srgb,var(--ink)_22%,transparent)] sm:text-4xl">
            Privacy Policy
            <span className="text-accent ml-3">✦</span>
          </h1>

          <p className="mt-2 font-mono text-xs font-bold tracking-wider text-zinc-500 uppercase dark:text-zinc-300">
            Last updated: {LAST_UPDATED}
          </p>
        </header>

        {/* Table of Contents */}
        <nav
          aria-label="Table of contents"
          className="border-ink border-2 border-dashed bg-white/80 p-5 backdrop-blur-sm sm:p-6 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-xs font-bold tracking-widest text-zinc-500 uppercase dark:text-zinc-300">
            Table of Contents
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TOC_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="text-accent hover:text-accent-pop inline-block text-sm font-bold underline-offset-2 transition-colors hover:underline"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Overview */}
        <section
          id="overview"
          className="border-ink scroll-mt-24 border-2 bg-white/80 p-6 shadow-[4px_4px_0_var(--ink)] backdrop-blur-sm sm:p-8 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
            Overview
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
            This Privacy Policy describes how{' '}
            <strong className="font-bold text-zinc-900 dark:text-white">conmeet.moe</strong>{' '}
            (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) collects, uses, and protects
            your information when you use our convention community hub (the &ldquo;Service&rdquo;).
            We are committed to protecting your privacy and complying with applicable data
            protection laws, including the EU General Data Protection Regulation (GDPR).
          </p>
        </section>

        {/* Data We Collect */}
        <section
          id="data-we-collect"
          className="border-ink scroll-mt-24 space-y-6 border-2 bg-white/80 p-6 shadow-[4px_4px_0_var(--ink)] backdrop-blur-sm sm:p-8 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
            Data We Collect
          </h2>

          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              Information You Provide
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              <li>
                <strong className="text-zinc-900 dark:text-white">Account Data:</strong> When you
                sign in via Discord or Google OAuth, we receive your provider user ID, username,
                display name, email address, and profile avatar URL. We never receive or store your
                password.
              </li>
              <li>
                <strong className="text-zinc-900 dark:text-white">Profile Customization:</strong>{' '}
                Your chosen username, display name, and any custom profile picture you upload in
                Account Settings.
              </li>
              <li>
                <strong className="text-zinc-900 dark:text-white">Community Content:</strong>{' '}
                Meetups, photo albums and photos, freebies, artist alley entries and templates,
                comments, saved/going/claimed items, convention requests, and meetup deletion
                requests that you submit.
              </li>
              <li>
                <strong className="text-zinc-900 dark:text-white">
                  User Preferences &amp; Guest Saves:
                </strong>{' '}
                Theme selection, sidebar layout, view filters, and temporary guest bookmarks are
                stored in your browser.
              </li>
            </ul>
          </div>

          <div className="border-ink/20 space-y-2 border-t-2 border-dashed pt-5">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              Information Collected Automatically
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              <li>
                <strong className="text-zinc-900 dark:text-white">Technical Data:</strong> IP
                address (used for security and rate limiting), browser type, and basic device
                headers.
              </li>
              <li>
                <strong className="text-zinc-900 dark:text-white">Security Logs:</strong> Server
                access and error logs used solely for maintaining uptime and preventing abuse,
                retained for a limited period.
              </li>
            </ul>
          </div>

          <div className="border-ink/20 space-y-2 border-t-2 border-dashed pt-5">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              What We Don&apos;t Collect
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              <li>We do not use browser fingerprinting.</li>
              <li>We do not collect detailed behavioral profiles or sell personal data.</li>
              <li>We do not collect precise GPS or location data.</li>
              <li>
                We do not use third-party advertising networks or third-party analytics trackers.
              </li>
            </ul>
          </div>
        </section>

        {/* Accounts, Authentication & Media */}
        <section
          id="accounts-and-media"
          className="border-ink scroll-mt-24 space-y-6 border-2 bg-white/80 p-6 shadow-[4px_4px_0_var(--ink)] backdrop-blur-sm sm:p-8 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
            Accounts, Authentication &amp; Media
          </h2>

          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              OAuth Sign-In
            </h3>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              We use third-party OAuth providers (Discord and Google) for authentication. You can
              manage, link, or unlink connected providers at any time from your{' '}
              <Link
                href="/settings"
                className="text-accent hover:text-accent-pop font-bold underline underline-offset-2 transition-colors"
              >
                Account Settings
              </Link>
              .
            </p>
          </div>

          <div className="border-ink/20 space-y-2 border-t-2 border-dashed pt-5">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              Uploaded Media Storage
            </h3>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              Images you upload—such as profile pictures, meetup flyers, gallery photos, freebie
              images, and artist alley artwork—are processed and stored on Cloudflare R2. When you
              replace an image or delete content you uploaded, the associated files and cached
              thumbnails are removed from storage.
            </p>
          </div>
        </section>

        {/* Cookies & Local Storage */}
        <section
          id="cookies-and-storage"
          className="border-ink scroll-mt-24 space-y-6 border-2 bg-white/80 p-6 shadow-[4px_4px_0_var(--ink)] backdrop-blur-sm sm:p-8 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
            Cookies &amp; Local Storage
          </h2>

          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
            We use browser storage and essential cookies strictly to operate the Service. We do not
            use advertising or cross-site tracking cookies.
          </p>

          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              Essential (Always On)
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Required for the site to function properly:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              <li>Authentication tokens (JWT) to keep you signed in</li>
              <li>Temporary OAuth redirect state during login</li>
              <li>Guest bookmarks (synced to your account when you sign in)</li>
              <li>UI preferences (light/dark theme, sidebar state, view filters)</li>
            </ul>
          </div>

          <div className="border-ink/20 space-y-2 border-t-2 border-dashed pt-5">
            <h3 className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
              Managing Browser Storage
            </h3>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              You can clear local storage and cookies at any time through your browser settings, or
              sign out from the account menu to clear active session tokens. Disabling essential
              browser storage may prevent authentication and saved preferences from working.
            </p>
          </div>
        </section>

        {/* Contact Us */}
        <section
          id="contact-us"
          className="border-ink scroll-mt-24 space-y-3 border-2 bg-white/80 p-6 shadow-[4px_4px_0_var(--ink)] backdrop-blur-sm sm:p-8 dark:bg-[#373b3e]/75"
        >
          <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
            Contact Us
          </h2>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
            You can update your profile information anytime in{' '}
            <Link
              href="/settings"
              className="text-accent hover:text-accent-pop font-bold underline underline-offset-2 transition-colors"
            >
              Account Settings
            </Link>
            . If you have questions about this Privacy Policy, need help with content removal, or
            want to request deletion of your account data, please reach out via our{' '}
            <Link
              href="/contact"
              className="text-accent hover:text-accent-pop font-bold underline underline-offset-2 transition-colors"
            >
              Contact
            </Link>{' '}
            page.
          </p>
        </section>
      </div>
    </main>
  );
}
