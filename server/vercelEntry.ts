import type { IncomingMessage, ServerResponse } from 'http';
import { createExpressApp } from './createExpressApp.ts';

export const config = {
  maxDuration: 30,
};

const app = createExpressApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  // Ensure Express always receives the /api prefix regardless of edge routing normalization
  if (req.url && !req.url.startsWith('/api')) {
    req.url = req.url.startsWith('/') ? `/api${req.url}` : `/api/${req.url}`;
  }
  return app(
    req as Parameters<typeof app>[0],
    res as Parameters<typeof app>[1]
  );
}
