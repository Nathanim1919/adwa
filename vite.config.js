import { defineConfig } from 'vite';

/** Link previews need full addresses. Vercel supplies its own; on another host, set SITE_URL when building. */
function siteUrl() {
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (SITE_URL) return SITE_URL.replace(/\/+$/, '');
  return VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : '';
}

const fillSiteUrl = {
  name: 'fill-site-url',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl()) },
};

export default defineConfig({
  base: './', // lets the build run from any folder or static host
  plugins: [fillSiteUrl],
  define: { __BUILT_ON_VERCEL__: JSON.stringify(Boolean(process.env.VERCEL)) },
  server: { host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
