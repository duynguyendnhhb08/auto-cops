import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Lightweight local dev middleware so remote AI-generated images (e.g. from Muse AI CDNs
 * that lack Access-Control-Allow-Origin headers) load CORS-clean onto HTML5 Canvas for MP4 export.
 */
function corsSafeImageProxy(): Plugin {
  return {
    name: 'cors-safe-image-proxy',
    configureServer(server) {
      server.middlewares.use('/api/proxy-image', async (req: any, res: any) => {
        try {
          const parsed = new URL(req.url || '', 'http://localhost');
          const target = parsed.searchParams.get('url');
          if (!target || !/^https?:\/\//i.test(target)) {
            res.statusCode = 400;
            res.end('Invalid url');
            return;
          }
          const upstream = await fetch(target);
          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.end('Upstream image error');
            return;
          }
          const contentType = upstream.headers.get('content-type') || 'image/png';
          const bytes = new Uint8Array(await upstream.arrayBuffer());
          res.setHeader('Content-Type', contentType);
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(bytes);
        } catch (err: any) {
          res.statusCode = 502;
          res.end(err?.message || 'Proxy error');
        }
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), corsSafeImageProxy()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api/muse-pro': {
        target: 'https://muse-ai.pro',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/muse-pro/, ''),
      },
    },
  },
})
