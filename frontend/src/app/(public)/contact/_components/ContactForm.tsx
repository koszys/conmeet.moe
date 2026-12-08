'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '@/features/auth';
import {
  Alert,
  CONBLOCK,
  CONBLOCK_PRIMARY,
  FormActions,
  FormField,
  TextArea,
  TextInput,
} from '@/shared/components/ui';
import { api } from '@/shared/lib/api';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';

type ContactTopic = 'general' | 'bug' | 'moderation' | 'privacy' | 'other';

const TOPIC_OPTIONS: { value: ContactTopic; label: string }[] = [
  { value: 'general', label: 'General Question' },
  { value: 'bug', label: 'Bug Report' },
  { value: 'moderation', label: 'Moderation / Takedown' },
  { value: 'privacy', label: 'Privacy / Account Deletion' },
  { value: 'other', label: 'Other' },
];

const MAX_MESSAGE_LENGTH = 2000;

export function ContactForm() {
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discordHandle, setDiscordHandle] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('general');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.display_name || user.username);
    }
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const nextErrors: Record<string, string> = {};
    const trimmedEmail = email.trim();
    const trimmedDiscord = discordHandle.trim();

    if (!name.trim()) {
      nextErrors.name = 'Name is required.';
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!trimmedEmail && !trimmedDiscord && !user?.email) {
      nextErrors.non_field_errors =
        'Please provide an email address or Discord handle so we can reply.';
    }
    if (!message.trim()) {
      nextErrors.message = 'Please enter a message.';
    } else if (message.trim().length > MAX_MESSAGE_LENGTH) {
      nextErrors.message = `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('api/v1/contact/', {
        json: {
          name: name.trim(),
          email: email.trim(),
          discord_handle: discordHandle.trim(),
          topic,
          message: message.trim(),
          website,
        },
      });
      setIsSuccess(true);
      setMessage('');
      setTopic('general');
    } catch (err: unknown) {
      setErrors(await parseApiFieldErrors(err, 'Failed to send message. Please try again later.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isSuccess) {
    return (
      <div className="border-ink border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] sm:p-10 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-lg flex-col items-center text-center">
          <div className="border-ink bg-accent/20 flex h-16 w-16 items-center justify-center rounded-full border-2 text-teal-600 dark:text-teal-400">
            <CheckCircle2 className="h-10 w-10" />
          </div>

          <h2 className="font-display mt-6 text-xl tracking-wide uppercase sm:text-2xl">
            Message Sent!
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
            Thanks for reaching out to <strong>conmeet.moe</strong>! We have received your message
            and will follow up if a response is needed.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/"
              className={cn(
                CONBLOCK_PRIMARY,
                'px-6 py-3 text-xs font-bold tracking-widest uppercase'
              )}
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={() => setIsSuccess(false)}
              className={cn(
                CONBLOCK,
                'bg-white px-6 py-3 text-xs font-bold tracking-widest text-zinc-900 uppercase hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
              )}
            >
              Send Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {errors.non_field_errors && (
        <Alert variant="error" className="p-4 shadow-[3px_3px_0_var(--ink)]">
          {errors.non_field_errors}
        </Alert>
      )}

      {/* Submitter Context Banner */}
      {user ? (
        <div className="border-ink bg-accent-soft/40 flex flex-wrap items-center justify-between gap-2 border-2 px-4 py-2.5 text-xs shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">Submitting as:</span>
            <span className="text-accent-pop font-display">@{user.username}</span>
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-300">
            {user.email ? `Account email: ${user.email}` : 'Linked to your account'}
          </span>
        </div>
      ) : null}

      {/* Section 1: Your Details */}
      <div className="border-ink border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] sm:p-7 dark:bg-zinc-900">
        <h3 className="font-display border-ink inline-block border-b-2 pb-1 text-sm tracking-wider uppercase">
          Your Details
        </h3>

        <div className="mt-5 space-y-4">
          <FormField label="Name" htmlFor="contact-name" error={errors.name}>
            <TextInput
              id="contact-name"
              placeholder="Your name or handle"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              onClear={() => setName('')}
              maxLength={80}
              error={Boolean(errors.name)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label={user?.email ? 'Email (Optional)' : 'Email'}
              htmlFor="contact-email"
              error={errors.email}
              hint={
                user?.email
                  ? 'Leave blank to use your account email, or enter a different one.'
                  : 'Provide an email or Discord handle.'
              }
            >
              <TextInput
                id="contact-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                }}
                onClear={() => setEmail('')}
                error={Boolean(errors.email)}
              />
            </FormField>

            <FormField
              label="Discord Handle (Optional)"
              htmlFor="contact-discord"
              error={errors.discord_handle}
            >
              <TextInput
                id="contact-discord"
                placeholder="username"
                value={discordHandle}
                onChange={(e) => {
                  setDiscordHandle(e.target.value);
                  if (errors.discord_handle) {
                    setErrors((prev) => ({ ...prev, discord_handle: '' }));
                  }
                }}
                onClear={() => setDiscordHandle('')}
                maxLength={40}
                error={Boolean(errors.discord_handle)}
              />
            </FormField>
          </div>
        </div>
      </div>

      {/* Section 2: Message */}
      <div className="border-ink border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] sm:p-7 dark:bg-zinc-900">
        <h3 className="font-display border-ink inline-block border-b-2 pb-1 text-sm tracking-wider uppercase">
          Your Message
        </h3>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="contact-topic"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Topic
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as ContactTopic)}
              className="border-ink focus:border-accent-pop mt-1.5 h-10 w-full border-2 bg-white px-3 text-sm font-medium text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100"
            >
              {TOPIC_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <FormField
            label="Message"
            htmlFor="contact-message"
            count={message.length}
            maxCount={MAX_MESSAGE_LENGTH}
            error={errors.message}
            hint="Include links or usernames if reporting content or requesting account help."
          >
            <TextArea
              id="contact-message"
              placeholder="How can we help?"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
              }}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={5}
              error={Boolean(errors.message)}
            />
          </FormField>

          {/* Honeypot field for bot filtering */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Submit Actions */}
      <FormActions
        cancelHref="/"
        cancelLabel="Cancel"
        isSubmitting={isSubmitting}
        submitIcon={<Send className="h-3.5 w-3.5" />}
        submitLabel={
          <>
            <span className="hidden sm:inline">Send Message</span>
            <span className="sm:hidden">Send</span>
          </>
        }
        submittingLabel="Sending…"
      />
    </form>
  );
}
