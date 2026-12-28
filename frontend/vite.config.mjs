import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { backendOrigin, DEVELOPMENT_SECURITY_POLICY } from './config/security.mjs';
import { productionBuildGuard } from './config/production-build.mjs';

const EXAMPLE_MODE = 'example';
const VENDOR_MODULES = { preact: 'preact', 'preact/hooks': 'hooks', 'preact/jsx-runtime': 'jsx' };

function vendorAlias([name, target]) {
  return {
    find: new RegExp(`^${name}$`),
    replacement: fileURLToPath(new URL(`./config/vendor/${target}.mjs`, import.meta.url))
  };
}

/**
 * Answers the API from memory, and adds links to look at the example as another person. Only the development server
 * loads both, so a build cannot contain them.
 */
function exampleApi() {
  return {
    name: 'xgrc-example-api',
    apply: 'serve',
    async configureServer(server) {
      const { exampleMiddleware } = await server.ssrLoadModule('/tests/support/example/middleware.ts');

      server.middlewares.use(exampleMiddleware(process.env.XGRC_EXAMPLE));
    },
    transformIndexHtml: () => [
      { tag: 'script', attrs: { type: 'module', src: '/tests/support/example/switcher.ts' }, injectTo: 'body' }
    ]
  };
}

function backendProxy(mode) {
  const environment = loadEnv(mode, process.cwd(), 'XGRC_');
  const target = backendOrigin(process.env.XGRC_BACKEND_URL || environment.XGRC_BACKEND_URL);

  const proxy = { target, changeOrigin: true, secure: true, followRedirects: false };

  return { '/v1/': proxy, '/auth/': proxy };
}

export default defineConfig(({ mode, command }) => {
  const example = command === 'serve' && mode === EXAMPLE_MODE;

  return {
    plugins: [productionBuildGuard(), ...(example ? [exampleApi()] : [])],
    resolve: { alias: command === 'build' ? Object.entries(VENDOR_MODULES).map(vendorAlias) : [] },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      allowedHosts: ['localhost'],
      cors: false,
      headers: { 'Content-Security-Policy': DEVELOPMENT_SECURITY_POLICY, 'X-Content-Type-Options': 'nosniff' },
      fs: { strict: true, allow: [fileURLToPath(new URL('.', import.meta.url))] },
      proxy: example ? {} : backendProxy(mode)
    },
    build: { target: 'es2023', assetsDir: 'static', sourcemap: false, assetsInlineLimit: 0, modulePreload: { polyfill: false } }
  };
});
