'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HTTPError } from 'ky';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider, UsernameCollisionBanner } from '@/features/auth';
import { ConventionNavProvider, isConventionDetailPath } from '@/features/conventions';
import { Header } from '@/shared/components/layout/Header';
import { Footer } from '@/shared/components/layout/Footer';
import { ScrollToTopButton } from '@/shared/components/layout/ScrollToTopButton';
import { VersionUpdateToast } from '@/shared/components/layout/VersionUpdateToast';
import { apiTags } from '@/shared/lib/api';
import { ThemeProvider } from './ThemeProvider';

function ScrollToTop() {
  const pathname = usePathname();
  const isPopStateRef = useRef(false);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    function onPopState() {
      isPopStateRef.current = true;
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    // If it's the initial mount / page refresh (pathname hasn't changed), do not scroll
    if (prevPathnameRef.current === pathname) {
      return;
    }

    const wasPopState = isPopStateRef.current;
    isPopStateRef.current = false;
    prevPathnameRef.current = pathname;

    // Only scroll to top on forward navigation (not on browser back/forward)
    if (!wasPopState && !window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname]);

  return null;
}

export function Providers({
  children,
  isMaintenance = false,
  appVersion = 'dev',
}: {
  children: ReactNode;
  isMaintenance?: boolean;
  appVersion?: string;
}) {
  const pathname = usePathname();
  const hideChrome = isMaintenance || pathname === '/maintenance';
  const isConventionPage = isConventionDetailPath(pathname);
  const [queryClient] = useState(() => {
    const client = new QueryClient({
      queryCache: new QueryCache({
        onError: (error, query) => {
          if (
            error instanceof HTTPError &&
            (error.response.status === 403 || error.response.status === 404)
          ) {
            const rootKey = query.queryKey[0];
            const subKey = query.queryKey[1];
            if (subKey !== 'settings') {
              void client.invalidateQueries({ queryKey: ['meetups', 'settings'] });
              void client.invalidateQueries({ queryKey: ['freebies', 'settings'] });
              void client.invalidateQueries({ queryKey: ['comments', 'settings'] });
            }
            if (rootKey === 'albums' || rootKey === 'comments') {
              void client.invalidateQueries({ queryKey: ['meetups', 'detail'] });
            }
            if (rootKey === 'freebies') {
              void client.invalidateQueries({ queryKey: apiTags.conventions });
            }
          }
        },
      }),
      mutationCache: new MutationCache({
        onError: (error) => {
          if (
            error instanceof HTTPError &&
            (error.response.status === 403 || error.response.status === 404)
          ) {
            void client.invalidateQueries();
          }
        },
      }),
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          refetchOnWindowFocus: true,
          retry: (failureCount, error) => {
            if (
              error instanceof HTTPError &&
              (error.response.status === 403 || error.response.status === 404)
            ) {
              return false;
            }
            return failureCount < 1;
          },
        },
      },
    });
    return client;
  });

  useEffect(() => {
    const noop = () => {};
    document.addEventListener('touchstart', noop, { passive: true });
    return () => document.removeEventListener('touchstart', noop);
  }, []);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ConventionNavProvider>
            <ScrollToTop />
            <div className="flex min-h-full flex-1 flex-col">
              {!hideChrome && <Header />}
              {!hideChrome && <UsernameCollisionBanner />}
              <main className="flex flex-1 flex-col">{children}</main>
              {!hideChrome && !isConventionPage && <Footer />}
            </div>
            {!hideChrome && <ScrollToTopButton />}
            <VersionUpdateToast initialVersion={appVersion} />
          </ConventionNavProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
