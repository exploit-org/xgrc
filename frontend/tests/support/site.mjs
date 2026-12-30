import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { CONTENT_SECURITY_POLICY } from '../../config/security.mjs';
import { exampleMiddleware } from './example/middleware.ts';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
/** ApiPath.WEB_PAGES of the server: only the first part of the address decides. IDs have dots and still are not files. */
export const PAGES = new Set([
  'incidents',
  'reviews',
  '',
  'work',
  'approvals',
  'assets',
  'systems',
  'vendors',
  'risks',
  'method',
  'policies',
  'audit',
  'controls',
  'requirements',
  'scope',
  'applicability',
  'people',
  'sources',
  'applications',
  'connect',
  'links',
  'ai',
  'guide',
  'findings',
  'sessions',
  'tasks',
  'evidence',
  'handbook',
  'new',
  'frameworks',
  'data'
]);

/** Serves the production files the way the real server must: with the policy, and index.html for every page. */
export async function startSite(t, dist, scenario, onRequest = () => {}) {
  const api = exampleMiddleware(scenario);

  return listen(t, async (request, response) => {
    response.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    response.setHeader('X-Content-Type-Options', 'nosniff');

    await onRequest(request);

    await api(request, response, async () => {
      const path = new URL(request.url, 'http://localhost').pathname;
      const isPage = PAGES.has(path.split('/')[1]);
      const file = isPage ? 'index.html' : path.slice(1);

      try {
        const content = await readFile(join(dist, file));

        response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        response.end(content);
      } catch {
        response.statusCode = 404;
        response.end();
      }
    });
  });
}

export async function listen(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1');

  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  return `http://localhost:${server.address().port}`;
}
