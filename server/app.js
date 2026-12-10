import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { config } from './config.js';
import { attachUser } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import attendanceRoutes from './routes/attendance.js';
import aiRoutes from './routes/ai.js';
import settingsRoutes from './routes/settings.js';

export async function createApp({ store }) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: `${Math.ceil(config.limits.maxPayloadBytes / (1024 * 1024))}mb` }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  app.locals.store = async () => store;

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'GVP IHLR AI Student Attendance Dashboard',
      storeDriver: config.storeDriver,
      lmsOrigin: config.lmsOrigin,
      time: new Date().toISOString(),
    });
  });

  // The extension content script posts from the LMS origin, so this one endpoint
  // allows cross-origin writes. Authorisation is the per-user link token.
  app.options('/api/attendance/sync/extension', cors({ origin: true }));
  app.use(
    '/api/attendance/sync/extension',
    cors({ origin: true, methods: ['POST', 'OPTIONS'], allowedHeaders: ['Content-Type', 'X-Link-Token'] }),
  );

  app.use(attachUser);
  app.use('/api/auth', authRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/settings', settingsRoutes);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}` });
  });

  const clientDist = path.join(config.rootDir, 'client', 'dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    // SPA fallback for every non-API GET. Registered as middleware (not a
    // wildcard route) so it works on Express 4 and 5 alike.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res
        .status(200)
        .type('html')
        .send(
          `<!doctype html><html><body style="font-family:system-ui;background:#0b1020;color:#e8ecf8;padding:40px">
            <h1>GVP IHLR AI Student Attendance Dashboard</h1>
            <p>The API is running, but the client bundle has not been built yet.</p>
            <p>Run <code>npm run build</code> and restart the server.</p>
            <p><a style="color:#7dd3fc" href="/api/health">/api/health</a></p>
          </body></html>`,
        );
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error('[api error]', err);
    const message =
      status >= 500 ? 'Something went wrong on the server. Please retry in a moment.' : err.message;
    res.status(status).json({ error: message });
  });

  return app;
}
