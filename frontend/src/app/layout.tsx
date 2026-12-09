import type { Metadata } from 'next';
import { Geist, Geist_Mono, Press_Start_2P } from 'next/font/google';
import { Providers } from './_providers';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const pressStart2P = Press_Start_2P({
  variable: '--font-display',
  subsets: ['latin'],
  weight: '400',
  display: 'block',
});

const SITE_DESCRIPTION = 'Meetups, artist alley, freebies, and more for convention goers.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://conmeet.moe'),
  title: {
    default: 'conmeet.moe',
    template: 'conmeet.moe | %s',
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'conmeet.moe',
    title: 'conmeet.moe',
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'conmeet.moe',
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const isMaintenance = process.env.MAINTENANCE_MODE === 'true';

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${pressStart2P.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('conmeet-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);d&&document.documentElement.classList.add('dark')}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers isMaintenance={isMaintenance}>{children}</Providers>
      </body>
    </html>
  );
}
