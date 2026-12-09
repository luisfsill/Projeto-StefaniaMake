import { defineConfig, type Plugin } from 'vite';

// Domínio público do site, sem barra no fim (ex.: 'https://www.stefaniamake.com.br').
// Vazio: canonical e og:url saem do HTML, as URLs do JSON-LD ficam relativas e não há sitemap.
const SITE_URL = 'https://stefaniamakke.netlify.app';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function siteUrl(): Plugin {
  return {
    name: 'site-url',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!SITE_URL) {
          html = html
            .replace(/\s*<link rel="canonical"[^>]*>/, '')
            .replace(/\s*<meta property="og:url"[^>]*>/, '');
        }
        return html.replaceAll('%SITE_URL%', SITE_URL);
      },
    },
    generateBundle() {
      const robots = `User-agent: *\nAllow: /\n${SITE_URL ? `\nSitemap: ${SITE_URL}/sitemap.xml\n` : ''}`;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (SITE_URL) {
        const hoje = new Date().toISOString().slice(0, 10);
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><lastmod>${hoje}</lastmod></url>\n</urlset>\n`,
        });
      }
    },
  };
}

// CSS pequeno (~16 KB) vai embutido no HTML: some a requisição que bloqueia a renderização.
function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        for (const [name, file] of Object.entries(bundle)) {
          if (file.type !== 'asset' || !name.endsWith('.css')) continue;
          const tag = new RegExp(`<link rel="stylesheet"[^>]*href="/${escape(name)}"[^>]*>`);
          if (!tag.test(html)) continue;
          html = html.replace(tag, () => `<style>${String(file.source)}</style>`);
          delete bundle[name];
        }
        return html;
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [siteUrl(), inlineCss()],
});
