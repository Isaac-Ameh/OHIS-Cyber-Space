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
    const rewrittenPath = parsed.searchParams.get('__path');

    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
      req.url = `/api/${cleanSubpath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    } else if (!parsed.pathname.startsWith('/api')) {
      const remainingQuery = parsed.searchParams.toString();
      const cleanPath = parsed.pathname.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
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
