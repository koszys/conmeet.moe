import fs from 'node:fs';
import path from 'node:path';

let cachedVersion: string | null = null;

export function getAppVersion(): string {
  if (cachedVersion) return cachedVersion;
  if (process.env.NEXT_PUBLIC_APP_VERSION) {
    cachedVersion = process.env.NEXT_PUBLIC_APP_VERSION;
    return cachedVersion;
  }
  try {
    const buildIdPath = path.join(process.cwd(), '.next', 'BUILD_ID');
    cachedVersion = fs.readFileSync(buildIdPath, 'utf8').trim() || 'dev';
  } catch {
    cachedVersion = 'dev';
  }
  return cachedVersion;
}
