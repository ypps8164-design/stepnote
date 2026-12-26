import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error serverless JS handler for local dev parity with Vercel
import japanFeedHandler from './api/japan-travel-feed.js';

function localVercelApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use('/api/japan-travel-feed', async (req, res) => {
        const wrappedRes = {
          statusCode: 200,
          setHeader(k: string, v: string) {
            res.setHeader(k, v);
          },
          status(code: number) {
            this.statusCode = code;
            res.statusCode = code;
            return this;
          },
          json(payload: unknown) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(payload));
          },
        };
        await japanFeedHandler(
          { url: `/api/japan-travel-feed${req.url || ''}` },
          wrappedRes
        );
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localVercelApiPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 8080,
  },
});
