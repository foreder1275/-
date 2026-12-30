import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifySafetyDocument } from './server/documentVerificationService.ts';
import { getLawRevisionDetail, getLawSyncStatus } from './server/lawApiService.ts';
import { generateSafetyDocumentDraft } from './server/safetyDocGeneratorService.ts';
import {
  fetchKoshaAccidentAttachmentFile,
  fetchKoshaGuideFile,
  getYeosuFieldWeather,
  queryKoshaAccidentAttachments,
  queryKoshaAccidents,
  queryKoshaLawSmartSearch,
  queryKoshaSmartLawSearch,
  queryKosisAccidentStats,
} from './server/safetyIntelService.ts';
import type { SafetyDocInput } from './src/types/safetyDocGen.ts';
import type { VerifyDocumentRequestPayload } from './src/types/verification.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const LAW_ID_PATTERN = /^law-\d{2}$/;
const BOARD_NO_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const KOSHA_GUIDE_NO_PATTERN = /^[a-zA-Z0-9-]{2,32}$/;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');

  // Hardened API response headers
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Dedicated larger body limit for OCR-enhanced PDF page verification only
  app.post(
    '/api/verify-document',
    express.json({ limit: '25mb' }),
    async (req, res) => {
      try {
        const body = req.body as VerifyDocumentRequestPayload | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: '잘못된 검증 요청 형식입니다.' });
          return;
        }
        const result = await verifySafetyDocument(body);
        res.status(200).json({ result });
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'AI 서류 검증 중 서버 오류가 발생했습니다.';
        const statusCode =
          message.includes('등록되지 않은') || message.includes('비어 있습니다')
            ? 400
            : 500;
        res.status(statusCode).json({ error: message });
      }
    }
  );

  // Generate AI safety document draft (Risk Assessment incl. site hazard photos / TBM Log / Safety Checklist)
  app.post(
    '/api/generate-safety-doc',
    express.json({ limit: '16mb' }),
    async (req, res) => {
      try {
        const body = req.body as Partial<SafetyDocInput> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: '잘못된 문서 생성 요청 형식입니다.' });
          return;
        }
        const document = await generateSafetyDocumentDraft(body);
        res.status(200).json({ document });
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'AI 안전문서 생성 중 서버 오류가 발생했습니다.';
        const statusCode =
          message.includes('선택해 주세요') ||
          message.includes('입력해 주세요') ||
          message.includes('첨부해 주세요') ||
          message.includes('최대 ') ||
          message.includes('사진 ') ||
          message.includes('올바르지 않습니다')
            ? 400
            : 500;
        res.status(statusCode).json({ error: message });
      }
    }
  );

  app.use(express.json({ limit: '64kb' }));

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

  // 1. Yeosu field weather, air quality & work-stoppage alert proxy
  app.get('/api/safety-intel/weather', async (req, res) => {
    try {
      const refreshFlag =
        req.query.refresh === '1' || req.query.refresh === 'true';
      const weather = await getYeosuFieldWeather(refreshFlag);
      res.status(200).json(weather);
    } catch {
      res.status(500).json({
        error: '여수 현장 기상·대기 정보를 불러오는 중 오류가 발생했습니다.',
      });
    }
  });

  // 2. KOSHA domestic accident cases proxy
  app.get('/api/safety-intel/accidents', async (req, res) => {
    try {
      const keyword = typeof req.query.keyword === 'string' ? req.query.keyword : '';
      const business = typeof req.query.business === 'string' ? req.query.business : '';
      const pageNo = Number(req.query.pageNo ?? 1);
      const numOfRows = Number(req.query.numOfRows ?? 10);
      const data = await queryKoshaAccidents({
        keyword,
        business,
        pageNo: Number.isFinite(pageNo) ? pageNo : 1,
        numOfRows: Number.isFinite(numOfRows) ? numOfRows : 10,
      });
      res.status(200).json(data);
    } catch {
      res.status(500).json({
        error: '안전보건공단 재해사례를 조회하는 중 오류가 발생했습니다.',
      });
    }
  });

  // 2-b. KOSHA domestic accident case attachments proxy
  app.get('/api/safety-intel/accidents/:boardNo/attachments', async (req, res) => {
    const boardNo =
      typeof req.params.boardNo === 'string' ? req.params.boardNo.trim() : '';
    if (!BOARD_NO_PATTERN.test(boardNo)) {
      res.status(400).json({ error: '유효하지 않은 재해사례 게시판 번호입니다.' });
      return;
    }

    try {
      const data = await queryKoshaAccidentAttachments({ boardNo });
      res.status(200).json(data);
    } catch {
      res.status(500).json({
        error: '재해사례 첨부파일 정보를 조회하는 중 오류가 발생했습니다.',
      });
    }
  });

  // 2-c. KOSHA domestic accident case attachment binary proxy (for in-app preview & download)
  app.get(
    '/api/safety-intel/accidents/:boardNo/attachments/:attachmentIndex/file',
    async (req, res) => {
      const boardNo =
        typeof req.params.boardNo === 'string' ? req.params.boardNo.trim() : '';
      const rawIdx =
        typeof req.params.attachmentIndex === 'string'
          ? req.params.attachmentIndex.trim()
          : '';
      if (!BOARD_NO_PATTERN.test(boardNo) || !/^\d{1,2}$/.test(rawIdx)) {
        res.status(400).json({ error: '유효하지 않은 첨부파일 요청입니다.' });
        return;
      }

      const attachmentIndex = Number(rawIdx);
      const forceDownload =
        req.query.download === '1' || req.query.download === 'true';

      try {
        const fileRes = await fetchKoshaAccidentAttachmentFile({
          boardNo,
          attachmentIndex,
        });
        if (!fileRes.ok) {
          res.status(fileRes.statusCode).json({ error: fileRes.message });
          return;
        }

        const safeFileName = fileRes.fileName
          .replace(/[\r\n"\\]/g, '_')
          .slice(0, 140);
        const asciiFallback =
          safeFileName.replace(/[^\x20-\x7E]/g, '_') || 'attachment.pdf';
        const disposition =
          forceDownload || !fileRes.allowInline ? 'attachment' : 'inline';

        res.setHeader('Content-Type', fileRes.contentType);
        res.setHeader('Content-Length', String(fileRes.buffer.byteLength));
        res.setHeader(
          'Content-Disposition',
          `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(
            safeFileName
          )}`
        );
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.status(200).send(fileRes.buffer);
      } catch {
        res.status(500).json({
          error: '첨부파일을 불러오는 중 서버 오류가 발생했습니다.',
        });
      }
    }
  );

  // 3. KOSIS industrial accident statistics proxy
  app.get('/api/safety-intel/stats', async (req, res) => {
    try {
      const startYear =
        typeof req.query.startYear === 'string' ? req.query.startYear : undefined;
      const endYear =
        typeof req.query.endYear === 'string' ? req.query.endYear : undefined;
      const forceRefresh =
        req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await queryKosisAccidentStats({
        startYear,
        endYear,
        forceRefresh,
      });
      res.status(200).json(data);
    } catch {
      res.status(500).json({
        error: 'KOSIS 산업재해 통계를 조회하는 중 오류가 발생했습니다.',
      });
    }
  });

  // 4-a. KOSHA Safety & Health Law Smart Search proxy (B552468/srch/smartSearch)
  app.get('/api/safety-intel/law-smart-search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category : '0';
      const pageNo = Number(req.query.pageNo ?? 1);
      const numOfRows = Number(req.query.numOfRows ?? 10);
      const data = await queryKoshaLawSmartSearch({
        q,
        category,
        pageNo: Number.isFinite(pageNo) ? pageNo : 1,
        numOfRows: Number.isFinite(numOfRows) ? numOfRows : 10,
      });
      res.status(200).json(data);
    } catch {
      res.status(500).json({
        error: '안전보건법령 스마트검색 중 오류가 발생했습니다.',
      });
    }
  });

  // 4-b. KOSHA GUIDE (기술지원규정) search proxy
  app.get('/api/safety-intel/kosha-search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category = 'guide';
      const pageNo = Number(req.query.pageNo ?? 1);
      const numOfRows = Number(req.query.numOfRows ?? 10);
      const data = await queryKoshaSmartLawSearch({
        q,
        category,
        pageNo: Number.isFinite(pageNo) ? pageNo : 1,
        numOfRows: Number.isFinite(numOfRows) ? numOfRows : 10,
      });
      res.status(200).json(data);
    } catch {
      res.status(500).json({
        error: '코샤가이드(KOSHA GUIDE) 검색 중 오류가 발생했습니다.',
      });
    }
  });

  // 4-b. KOSHA GUIDE PDF binary proxy (for in-app preview & download)
  app.get('/api/safety-intel/kosha-guide/:guideNo/file', async (req, res) => {
    const guideNo =
      typeof req.params.guideNo === 'string' ? req.params.guideNo.trim() : '';
    if (!KOSHA_GUIDE_NO_PATTERN.test(guideNo)) {
      res.status(400).json({ error: '유효하지 않은 코샤가이드 규정번호입니다.' });
      return;
    }

    const forceDownload =
      req.query.download === '1' || req.query.download === 'true';

    try {
      const fileRes = await fetchKoshaGuideFile({ guideNo });
      if (!fileRes.ok) {
        res.status(fileRes.statusCode).json({ error: fileRes.message });
        return;
      }

      const safeFileName = fileRes.fileName
        .replace(/[\r\n"\\]/g, '_')
        .slice(0, 140);
      const asciiFallback =
        safeFileName.replace(/[^\x20-\x7E]/g, '_') || `${guideNo}.pdf`;
      const disposition =
        forceDownload || !fileRes.allowInline ? 'attachment' : 'inline';

      res.setHeader('Content-Type', fileRes.contentType);
      res.setHeader('Content-Length', String(fileRes.buffer.byteLength));
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(
          safeFileName
        )}`
      );
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.status(200).send(fileRes.buffer);
    } catch {
      res.status(500).json({
        error: '코샤가이드 원문 파일을 불러오는 중 오류가 발생했습니다.',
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
