import type { IncomingMessage, ServerResponse } from 'http';
import { createExpressApp } from '../server/createExpressApp.js';

export const config = {
  maxDuration: 30,
};

const app = createExpressApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/api';

  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const pathParts = parsed.searchParams
      .getAll('__path')
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && part !== '$1' && part !== ':path*');

    parsed.searchParams.delete('__path');
    const remainingQuery = parsed.searchParams.toString();
    const suffix = remainingQuery ? `?${remainingQuery}` : '';

    const isWrapperPath =
      parsed.pathname === '/' ||
      parsed.pathname === '/api' ||
      parsed.pathname === '/api/' ||
      parsed.pathname === '/api/index' ||
      parsed.pathname === '/api/index.ts' ||
      parsed.pathname === '/api/index.js';

    if (!isWrapperPath && parsed.pathname.startsWith('/api/')) {
      // Vercel already preserved the real /api/* pathname (e.g. /api/config/status)
      req.url = `${parsed.pathname}${suffix}`;
    } else if (pathParts.length > 0) {
      // Reconstruct from Vercel :path* rewrite parameter (single string or multi-segment array)
      const joined = pathParts.join('/').replace(/^\/+/, '');
      const normalized = joined.startsWith('api/') ? `/${joined}` : `/api/${joined}`;
      req.url = `${normalized}${suffix}`;
    } else {
      // Secondary fallback: check Vercel forwarded path headers if present
      const headerPath =
        (typeof req.headers['x-matched-path'] === 'string' && req.headers['x-matched-path']) ||
        (typeof req.headers['x-invoke-path'] === 'string' && req.headers['x-invoke-path']) ||
        '';
      if (headerPath.startsWith('/api/') && headerPath !== '/api/index') {
        req.url = `${headerPath}${suffix}`;
      } else if (!parsed.pathname.startsWith('/api')) {
        const cleanPath = parsed.pathname.replace(/^\/+/, '');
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
