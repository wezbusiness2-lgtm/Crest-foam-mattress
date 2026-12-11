import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server.ts';

const appPromise = createApiApp();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url) {
    try {
      const urlObj = new URL(req.url, 'https://crestfoammattress.online');
      const rewrittenPath = urlObj.searchParams.get('__path');
      if (rewrittenPath !== null) {
        urlObj.searchParams.delete('__path');
        const cleanSubPath = rewrittenPath.replace(/^\/+/, '');
        const qs = urlObj.searchParams.toString();
        req.url = `/api/${cleanSubPath}${qs ? `?${qs}` : ''}`;
      }
    } catch {
      // Keep original req.url if parsing fails
    }
  }
  const app = await appPromise;
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
