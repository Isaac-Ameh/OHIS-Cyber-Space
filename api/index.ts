import type { IncomingMessage, ServerResponse } from 'http';
import { createExpressApp } from '../server/createExpressApp.js';

export const config = {
  maxDuration: 30,
};

const app = createExpressApp();

function decodePathSafely(value: string): string {
  let out = value;
  // Handle single or double URL-encoded slashes (e.g. config%2Fstatus or config%252Fstatus)
  for (let i = 0; i < 2; i++) {
    if (!out.includes('%')) break;
    try {
      const next = decodeURIComponent(out);
      if (next === out) break;
      out = next;
    } catch {
      break;
    }
  }
  return out;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/api';

  try {
    const parsed = new URL(rawUrl, 'http://localhost');

    const rawParts = [
      ...parsed.searchParams.getAll('path'),
      ...parsed.searchParams.getAll('__path'),
    ];
    const pathParts = rawParts
      .map((part) => decodePathSafely(part).trim())
      .filter((part) => part.length > 0 && part !== '$1' && part !== ':path*');

    parsed.searchParams.delete('path');
    parsed.searchParams.delete('__path');
    const remainingQuery = parsed.searchParams.toString();
    const suffix = remainingQuery ? `?${remainingQuery}` : '';

    const decodedPathname = decodePathSafely(parsed.pathname);
    const isWrapperPath =
      decodedPathname === '/' ||
      decodedPathname === '/api' ||
      decodedPathname === '/api/' ||
      decodedPathname === '/api/index' ||
      decodedPathname === '/api/index.ts' ||
      decodedPathname === '/api/index.js';

    if (!isWrapperPath && decodedPathname.startsWith('/api/')) {
      req.url = `${decodedPathname}${suffix}`;
    } else if (pathParts.length > 0) {
      const joined = pathParts.join('/').replace(/^\/+/, '');
      const normalized = joined.startsWith('api/') ? `/${joined}` : `/api/${joined}`;
      req.url = `${normalized}${suffix}`;
    } else {
      const headerCandidates = [
        req.headers['x-vercel-original-url'],
        req.headers['x-forwarded-uri'],
        req.headers['x-invoke-path'],
        req.headers['x-matched-path'],
      ];
      let resolvedFromHeader = '';
      for (const candidate of headerCandidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
          const cleanHeaderPath = decodePathSafely(candidate.split('?')[0].trim());
          if (
            cleanHeaderPath.startsWith('/api/') &&
            cleanHeaderPath !== '/api/index' &&
            cleanHeaderPath !== '/api/index.ts' &&
            cleanHeaderPath !== '/api/index.js'
          ) {
            resolvedFromHeader = cleanHeaderPath;
            break;
          }
        }
      }

      if (resolvedFromHeader) {
        req.url = `${resolvedFromHeader}${suffix}`;
      } else if (!decodedPathname.startsWith('/api')) {
        const cleanPath = decodedPathname.replace(/^\/+/, '');
        req.url = `/api/${cleanPath}${suffix}`;
      }
    }
  } catch {
    if (req.url && !req.url.startsWith('/api')) {
      req.url = req.url.startsWith('/') ? `/api${req.url}` : `/api/${req.url}`;
    }
  }

  return app(
    req as Parameters<typeof app>[0],
    res as Parameters<typeof app>[1]
  );
}
