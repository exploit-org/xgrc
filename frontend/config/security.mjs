export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'"
].join('; ');

/** Vite injects styles and opens a WebSocket during development. Production uses the policy unchanged. */
export const DEVELOPMENT_SECURITY_POLICY = CONTENT_SECURITY_POLICY
  .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
  .replace("connect-src 'self'", "connect-src 'self' ws://127.0.0.1:5173 ws://localhost:5173");

export function backendOrigin(value = 'http://127.0.0.1:8080') {
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const allowedProtocol = url.protocol === 'https:' || (url.protocol === 'http:' && loopback);
  const decorated = url.username || url.password || url.search || url.hash || url.pathname !== '/';

  if (!allowedProtocol || decorated)
    throw new Error('XGRC_BACKEND_URL must be an HTTPS origin or a loopback HTTP origin.');

  return url.origin;
}
