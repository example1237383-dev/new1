import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const nodeEnv = process.env.NODE_ENV || 'development';

/**
 * The session secret must survive restarts, otherwise every logged-in student is
 * signed out whenever the server reboots. We use JWT_SECRET when it is provided
 * (recommended for production) and otherwise generate one locally and persist it
 * with owner-only permissions. No secret is ever shipped in the client bundle.
 */
function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  const dir = path.join(root, 'data');
  const file = path.join(dir, '.jwt-secret');
  try {
    fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, 'utf8').trim();
      if (existing.length >= 16) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}

export const config = {
  root,
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT || 3000),
  host: '0.0.0.0',
  jwtSecret: resolveJwtSecret(),
  jwtTtl: '7d',
  cookieName: 'gvp_session',
  mongoUri: process.env.MONGODB_URI || '',
  storeDriver: String(
    process.env.STORE_DRIVER || (process.env.MONGODB_URI ? 'mongo' : 'json'),
  ).toLowerCase(),
  dataFile: process.env.DATA_FILE || path.join(root, 'data', 'store.json'),
  clientDist: path.join(root, 'client', 'dist'),
  lmsOrigin: 'https://gvpihlr-lms.in',
  defaultThreshold: 75,
  defaultSyncIntervalMinutes: 15,
  limits: {
    jsonBody: '3mb',
    loginAttempts: 12,
    loginWindowMs: 10 * 60 * 1000,
    maxImportRecords: 5000,
  },
};
