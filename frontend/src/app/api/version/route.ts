import { NextResponse } from 'next/server';
import { getAppVersion } from '@/shared/lib/appVersion';

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(
    { version: getAppVersion() },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}
