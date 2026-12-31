import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error serverless JS handler for local dev parity with Vercel
import resolveMapUrlHandler from './api/resolve-map-url.js';
// @ts-expect-error serverless JS handler for local dev parity with Vercel
import travelFeedHandler from './api/travel-feed.js';

type ServerlessHandler = (
  req: { url?: string },
  res: {
    statusCode: number;
    setHeader: (k: string, v: string) => void;
    status: (code: number) => unknown;
    json: (payload: unknown) => void;
  }
) => Promise<unknown>;

function createApiMiddleware(basePath: string, handlerFn: ServerlessHandler) {
  return async (
    req: { url?: string },
    res: {
      statusCode: number;
      setHeader: (k: string, v: string) => void;
      end: (body: string) => void;
    }
  ) => {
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
    await handlerFn(
      { url: `${basePath}${req.url || ''}` },
      wrappedRes
    );
  };
}

function localVercelApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use('/api/travel-feed', createApiMiddleware('/api/travel-feed', travelFeedHandler));
      server.middlewares.use('/api/japan-travel-feed', createApiMiddleware('/api/japan-travel-feed', travelFeedHandler));
      server.middlewares.use('/api/resolve-map-url', createApiMiddleware('/api/resolve-map-url', resolveMapUrlHandler));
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
