import { NextResponse, type NextRequest } from 'next/server';

const BYPASS_PREFIXES = [
  '/_next',
  '/maintenance',
  '/favicon.ico',
  '/icon.svg',
  '/icon-48.png',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-icon.png',
  '/manifest.webmanifest',
  '/robots.txt',
  '/sitemap.xml',
];
const STATIC_EXT_RE = /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$/i;

export function proxy(request: NextRequest) {
  if (process.env.MAINTENANCE_MODE !== 'true') {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  if (
    BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    STATIC_EXT_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = '/maintenance';
  return NextResponse.rewrite(url, { status: 503 });
}

export const config = {
  matcher: ['/:path*'],
};
