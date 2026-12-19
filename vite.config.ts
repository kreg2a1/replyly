import type { IncomingMessage, ServerResponse } from 'node:http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { handleAnalyzeRequest, handleHealthRequest } from './src/lib/proxyHandlers';

function geminiProxyPlugin(env: Record<string, string>): Plugin {
  const attachMiddleware = (middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
    ) => void;
  }) => {
    middlewares.use('/api/health', (req, res, next) => {
      if (req.method !== 'GET') return next();
      handleHealthRequest(req, res, env);
    });

    middlewares.use('/api/analyze', async (req, res, next) => {
      if (req.method !== 'POST') return next();
      await handleAnalyzeRequest(req, res, env);
    });
  };

  return {
    name: 'gemini-api-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    base: './',
    plugins: [react(), tailwindcss(), geminiProxyPlugin(env)],
  };
});
