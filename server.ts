import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLawRevisionDetail, getLawSyncStatus } from './server/lawApiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const LAW_ID_PATTERN = /^law-\d{2}$/;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Hardened API response headers
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Health & monitored laws amendment status
  app.get('/api/laws/status', async (req, res) => {
    try {
      const refreshFlag =
        req.query.refresh === '1' || req.query.refresh === 'true';
      const status = await getLawSyncStatus(refreshFlag);
      res.status(200).json(status);
    } catch {
      res.status(500).json({
        error: '법령 개정 현황을 확인하는 중 서버 오류가 발생했습니다.',
      });
    }
  });

  // Single allowlisted law revision detail
  app.get('/api/laws/:lawId/detail', async (req, res) => {
    const lawId = typeof req.params.lawId === 'string' ? req.params.lawId.trim() : '';
    if (!LAW_ID_PATTERN.test(lawId)) {
      res.status(404).json({ error: '등록되지 않은 법령 식별자입니다.' });
      return;
    }

    try {
      const detail = await getLawRevisionDetail(lawId);
      if (!detail) {
        res.status(404).json({ error: '등록되지 않은 법령 식별자입니다.' });
        return;
      }
      res.status(200).json(detail);
    } catch {
      res.status(500).json({
        error: '법령 상세 개정 정보를 조회하는 중 오류가 발생했습니다.',
      });
    }
  });

  // Prevent unknown /api/* requests from falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: '요청한 API 경로를 찾을 수 없습니다.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`YEMC Safety server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
