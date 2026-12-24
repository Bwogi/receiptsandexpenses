import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Dev-only middleware so `POST /api/receipts/scan` works directly under `npm run dev`
 * (using `.env.local` server-side without ever exposing API keys to the browser).
 * Production deployments on Vercel invoke `api/receipts/scan.ts` natively.
 */
function localReceiptScanApiPlugin(mode: string): Plugin {
  return {
    name: 'more2day-local-scan-api',
    configureServer(server) {
      server.middlewares.use('/api/receipts/scan', async (req, res) => {
        try {
          const env = loadEnv(mode, process.cwd(), '');
          for (const key of [
            'ANTHROPIC_API_KEY',
            'ANTHROPIC_MODEL',
            'GEMINI_API_KEY',
            'GEMINI_MODEL',
            'RECEIPT_AI_PROVIDER',
          ]) {
            if (env[key]) {
              process.env[key] = env[key];
            }
          }

          const chunks: Buffer[] = [];
          let totalBytes = 0;
          const MAX_BYTES = 7_500_000;

          await new Promise<void>((resolve, reject) => {
            req.on('data', (chunk: Buffer) => {
              totalBytes += chunk.length;
              if (totalBytes > MAX_BYTES) {
                reject(new Error('PAYLOAD_TOO_LARGE'));
                return;
              }
              chunks.push(chunk);
            });
            req.on('end', () => resolve());
            req.on('error', reject);
          });

          const rawBody = Buffer.concat(chunks).toString('utf8');
          const mod = await server.ssrLoadModule('/api/receipts/scan.ts');
          const handler = mod.default as (
            vReq: Record<string, unknown>,
            vRes: Record<string, unknown>
          ) => Promise<void>;

          const vercelReq = {
            method: req.method,
            headers: req.headers,
            body: rawBody,
          };

          const vercelRes = {
            setHeader(name: string, value: string) {
              res.setHeader(name, value);
              return vercelRes;
            },
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(payload: unknown) {
              if (!res.headersSent) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
              }
              res.end(JSON.stringify(payload));
              return vercelRes;
            },
          };

          await handler(vercelReq, vercelRes);
        } catch (err) {
          if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Receipt image is too large.' }));
            return;
          }
          console.error('[vite-dev /api/receipts/scan] Error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Local receipt scan failed.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), localReceiptScanApiPlugin(mode)],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
}));
