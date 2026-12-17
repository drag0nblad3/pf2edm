import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

/**
 * Proxies official Pathbuilder 2e JSON export by strictly numeric ID (prevents SSRF).
 */
app.get('/api/pathbuilder/:id', async (req: Request, res: Response) => {
  const rawId = String(req.params.id ?? '').trim();
  if (!/^\d{1,10}$/.test(rawId)) {
    res.status(400).json({ error: 'Pathbuilder JSON ID must be a numeric ID (1 to 10 digits).' });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const upstreamUrl = `https://pathbuilder2e.com/json.php?id=${encodeURIComponent(rawId)}`;
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'WayfinderChronicle/2.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!upstream.ok) {
      res.status(502).json({
        error: `Pathbuilder returned HTTP ${upstream.status}. You can upload or paste the JSON file directly.`,
      });
      return;
    }

    const data = (await upstream.json()) as Record<string, unknown>;
    if (!data || data.success === false || !data.build) {
      res.status(404).json({
        error: 'Character not found or private. Ensure you clicked "Export JSON" inside Pathbuilder 2e.',
      });
      return;
    }

    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Pathbuilder 2e.';
    res.status(502).json({
      error: `Could not reach Pathbuilder (${message}). Upload or paste the exported JSON directly instead.`,
    });
  }
});

function startServer() {
  if (!isProduction) {
    let viteReady: Awaited<ReturnType<(typeof import('vite'))['createServer']>> | null = null;
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
          appType: 'spa',
        }),
      )
      .then((server) => {
        viteReady = server;
        return server;
      });

    vitePromise.catch((err) => {
      console.error('Vite dev middleware failed to initialize:', err);
    });

    app.use((req, res, next) => {
      if (viteReady) {
        viteReady.middlewares(req, res, next);
        return;
      }
      vitePromise
        .then((server) => server.middlewares(req, res, next))
        .catch((err) => next(err));
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wayfinder Chronicle server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
