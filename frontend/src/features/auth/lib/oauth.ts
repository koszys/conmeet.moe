import { API_BASE } from '@/shared/lib/api';

import type { OAuthProvider } from '@/shared/lib/api';

export function isSafeRelativePath(path?: string | null): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\'));
}

export function oauthStartUrl(provider: OAuthProvider, next?: string | null): string {
  const base = `${API_BASE}/accounts/${provider}/login/`;
  if (isSafeRelativePath(next)) {
    return `${base}?${new URLSearchParams({ next }).toString()}`;
  }
  return base;
}
