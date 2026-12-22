import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApp } from './src/server/app.ts';

export { createApp };

async function startServer() {
  const app = createApp();
  const PORT = Number(process.env.PORT) || 3000;

  // Also serve built dist/assets if a cached service worker requests a hashed bundle while running in dev mode
  const distAssetsPath = path.join(process.cwd(), 'dist', 'assets');
  if (fs.existsSync(distAssetsPath)) {
    app.use('/assets', express.static(distAssetsPath));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Picsine server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default createApp;
