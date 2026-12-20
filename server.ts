import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI } from '@google/genai';
import { jsPDF } from 'jspdf';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET_KEY || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'carbontrack_session';

const ALLOWED_ROLES = new Set(['SME_ADMIN', 'BUYER']);
const ALLOWED_DATA_SOURCES = new Set(['MANUAL', 'AI_EXTRACTED']);

const DEFAULT_FACTORS = [
  { id: 'Road-Light Truck', mode: 'Road', vehicle: 'Light Truck', factor: 0.09, version: 'GLEC_v3', source: 'GLEC Framework / ISO 14083' },
  { id: 'Road-Heavy Truck', mode: 'Road', vehicle: 'Heavy Truck', factor: 0.08, version: 'GLEC_v3', source: 'GLEC Framework / ISO 14083' },
  { id: 'Rail-Rail Freight', mode: 'Rail', vehicle: 'Rail Freight', factor: 0.03, version: 'GLEC_v3', source: 'GLEC Framework / ISO 14083' },
  { id: 'Sea-Sea Freight', mode: 'Sea', vehicle: 'Sea Freight', factor: 0.016, version: 'GLEC_v3', source: 'GLEC Framework / ISO 14083' },
  { id: 'Air-Air Freight', mode: 'Air', vehicle: 'Air Freight', factor: 0.6, version: 'GLEC_v3', source: 'GLEC Framework / ISO 14083' },
];

interface JwtPayload {
  sub: string;
  organization_id: string;
  role: string;
  iat: number;
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: JwtPayload;
  authFromCookie?: boolean;
}

function initDatabase(): DatabaseSync {
  const dataDir = path.resolve(process.cwd(), '.carbontrack');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'carbontrack.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'SME_ADMIN',
      organization_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emission_factors (
      id TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      vehicle TEXT NOT NULL,
      factor REAL NOT NULL,
      version TEXT NOT NULL DEFAULT 'GLEC_v3',
      source TEXT NOT NULL DEFAULT 'GLEC Framework / ISO 14083'
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_hash TEXT NOT NULL UNIQUE,
      extracted_data TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      origin TEXT NOT NULL DEFAULT '',
      destination TEXT NOT NULL DEFAULT '',
      cost_inr REAL NOT NULL DEFAULT 0,
      distance_km REAL NOT NULL,
      weight_tons REAL NOT NULL,
      transport_mode TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      co2e REAL NOT NULL,
      uncertainty REAL NOT NULL DEFAULT 12.0,
      factor_version TEXT NOT NULL DEFAULT 'GLEC_v3',
      data_source TEXT NOT NULL DEFAULT 'MANUAL',
      document_id TEXT UNIQUE,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      report_hash TEXT NOT NULL UNIQUE,
      short_hash TEXT NOT NULL,
      period_start TEXT NOT NULL DEFAULT '',
      period_end TEXT NOT NULL DEFAULT '',
      total_co2e REAL NOT NULL DEFAULT 0,
      shipment_count INTEGER NOT NULL DEFAULT 0,
      ai_pct INTEGER NOT NULL DEFAULT 0,
      manual_pct INTEGER NOT NULL DEFAULT 100,
      factor_version TEXT NOT NULL DEFAULT 'GLEC_v3',
      anchor_shipment_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      shipment_id TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      from_mode TEXT NOT NULL,
      to_mode TEXT NOT NULL,
      co2_saved_kg REAL NOT NULL DEFAULT 0,
      cost_diff_inr REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS data_requests (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      buyer_email TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );
  `);

  const ensureColumn = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };
  ensureColumn('organizations', 'owner_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('organizations', 'notify_prefs', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('organizations', 'team_members', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('shipments', 'origin', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('shipments', 'destination', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('shipments', 'cost_inr', 'REAL NOT NULL DEFAULT 0');

  const upsertFactor = db.prepare(`
    INSERT INTO emission_factors (id, mode, vehicle, factor, version, source)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      mode = excluded.mode,
      vehicle = excluded.vehicle,
      factor = excluded.factor,
      version = excluded.version,
      source = excluded.source
  `);
  for (const item of DEFAULT_FACTORS) {
    upsertFactor.run(item.id, item.mode, item.vehicle, item.factor, item.version, item.source);
  }

  return db;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as JwtPayload;
    if (!decoded.sub || !decoded.organization_id) return null;
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.get('x-forwarded-proto');
  return req.secure || (xfProto ? xfProto.split(',')[0].trim() === 'https' : false);
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const https = isHttpsRequest(req);
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const attrs = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.get('authorization') || '';
  let token = '';
  let fromCookie = false;

  if (authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req.get('cookie'));
    if (cookies[COOKIE_NAME]) {
      token = cookies[COOKIE_NAME];
      fromCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ message: 'Authorization token required.' });
    return;
  }

  if (fromCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    const hasCustomHeader = Boolean(req.get('x-requested-with'));
    const origin = req.get('origin');
    const host = req.get('x-forwarded-host') || req.get('host');
    let originMatches = false;
    if (origin && host) {
      try {
        originMatches = new URL(origin).host === host;
      } catch {
        originMatches = false;
      }
    }
    if (!hasCustomHeader && !originMatches) {
      res.status(403).json({ message: 'Cross-site request blocked.' });
      return;
    }
  }

  const verified = verifyJwt(token);
  if (!verified) {
    res.status(401).json({ message: 'Invalid authorization token.' });
    return;
  }

  req.auth = verified;
  req.authFromCookie = fromCookie;
  next();
}

function parseMultipartFile(
  rawBody: Buffer,
  contentType: string
): { filename: string; mimeType: string; data: Buffer } | null {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) return null;
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);

  let start = rawBody.indexOf(boundaryBuf);
  while (start !== -1) {
    const partStart = start + boundaryBuf.length;
    if (rawBody.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) break;
    const headerStart = rawBody[partStart] === 0x0d && rawBody[partStart + 1] === 0x0a ? partStart + 2 : partStart;
    const nextBoundary = rawBody.indexOf(boundaryBuf, headerStart);
    if (nextBoundary === -1) break;

    const sepIdx = rawBody.indexOf(Buffer.from('\r\n\r\n'), headerStart);
    if (sepIdx !== -1 && sepIdx < nextBoundary) {
      const headersText = rawBody.subarray(headerStart, sepIdx).toString('utf8');
      if (/filename=/i.test(headersText)) {
        const filenameMatch = headersText.match(/filename="([^"]*)"/i);
        const typeMatch = headersText.match(/Content-Type:\s*([^\r\n;]+)/i);
        let endIdx = nextBoundary;
        if (rawBody[endIdx - 2] === 0x0d && rawBody[endIdx - 1] === 0x0a) {
          endIdx -= 2;
        }
        return {
          filename: path.basename(filenameMatch?.[1] || 'freight-document'),
          mimeType: (typeMatch?.[1] || 'application/octet-stream').trim(),
          data: rawBody.subarray(sepIdx + 4, endIdx),
        };
      }
    }
    start = nextBoundary;
  }
  return null;
}

function parseHeuristicReceipt(buffer: Buffer): {
  supplierName: string;
  weightTons: number;
  date: string;
  cost: number;
} {
  const text = buffer.subarray(0, 16384).toString('utf8');
  const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:tons?|tonnes?|mt)\b/i);
  const costMatch = text.match(/(?:₹|rs\.?|inr|usd|\$)\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  const dateMatch = text.match(/(\d{4}-\d{2}-\d{2})/);

  const parsedWeight = weightMatch ? Number(weightMatch[1]) : 1.0;
  const parsedCost = costMatch ? Number(costMatch[1].replace(/,/g, '')) : 0.0;
  return {
    supplierName: 'Carrier Pending Verification',
    weightTons: Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 1.0,
    date: dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10),
    cost: Number.isFinite(parsedCost) && parsedCost >= 0 ? parsedCost : 0.0,
  };
}

async function runGeminiDocumentExtraction(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<{
  extracted: { supplierName: string; weightTons: number; date: string; cost: number };
  provider: string;
  extractionStatus: string;
  sourceType: string;
}> {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = filename.toLowerCase();
  const isPdf = lowerMime.includes('pdf') || lowerName.endsWith('.pdf');
  const isImage = lowerMime.startsWith('image/') || /\.(png|jpg|jpeg|webp)$/i.test(lowerName);
  const sourceType = isImage ? 'image' : isPdf ? 'scanned_pdf' : 'digital_pdf';

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      extracted: parseHeuristicReceipt(buffer),
      provider: 'fallback',
      extractionStatus: 'FALLBACK',
      sourceType,
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const inputBlocks: Array<Record<string, unknown>> = [];
    const base64Data = buffer.toString('base64');

    if (isImage) {
      inputBlocks.push({
        type: 'image',
        mime_type: lowerMime.startsWith('image/') ? mimeType : 'image/png',
        data: base64Data,
      });
    } else if (isPdf) {
      inputBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: base64Data,
      });
    } else {
      inputBlocks.push({
        type: 'text',
        text: `Freight receipt (${filename}):\n${buffer.toString('utf8').slice(0, 12000)}`,
      });
    }

    inputBlocks.push({
      type: 'text',
      text:
        'Extract freight receipt fields as JSON with keys: supplierName (string), weightTons (number > 0), date (YYYY-MM-DD), cost (number >= 0). Do not calculate carbon emissions.',
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
      system_instruction: 'Extract structured freight invoice fields matching the JSON schema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            supplierName: { type: 'string' },
            weightTons: { type: 'number' },
            date: { type: 'string' },
            cost: { type: 'number' },
          },
          required: ['supplierName', 'weightTons', 'date', 'cost'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (rawText) {
      const parsed = JSON.parse(rawText) as {
        supplierName?: string;
        weightTons?: number;
        date?: string;
        cost?: number;
      };
      return {
        extracted: {
          supplierName: String(parsed.supplierName || 'Carrier Pending Verification').trim() || 'Carrier Pending Verification',
          weightTons: Number(parsed.weightTons) > 0 ? Number(parsed.weightTons) : 1.0,
          date: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.date || ''))
            ? String(parsed.date)
            : new Date().toISOString().slice(0, 10),
          cost: Number(parsed.cost) >= 0 ? Number(parsed.cost) : 0.0,
        },
        provider: 'gemini',
        extractionStatus: 'OK',
        sourceType,
      };
    }
  } catch {
    // Fall through to heuristic fallback
  }

  return {
    extracted: parseHeuristicReceipt(buffer),
    provider: 'fallback',
    extractionStatus: 'FALLBACK',
    sourceType,
  };
}

async function startServer() {
  const db = initDatabase();
  const app = express();
  app.set('trust proxy', 1);

  const jsonParser = express.json({ limit: '15mb' });
  app.use((req, res, next) => {
    const ct = req.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'ok', service: 'CarbonTrack', dbConfigured: true, dbDialect: 'sqlite' });
  });

  function serializeOrganization(org: {
    id: string;
    name: string;
    industry: string;
    location: string;
    owner_name?: string;
    notify_prefs?: string;
    team_members?: string;
  }) {
    const defaultNotify = { ai: true, reports: true, alerts: true, digest: false };
    let notifyPrefs = defaultNotify;
    if (org.notify_prefs) {
      try {
        notifyPrefs = { ...defaultNotify, ...(JSON.parse(org.notify_prefs) as Record<string, boolean>) };
      } catch {
        notifyPrefs = defaultNotify;
      }
    }
    let teamMembers: Array<{ name: string; email: string; role: string; hue: number; pending: boolean }> = [];
    if (org.team_members) {
      try {
        const parsed = JSON.parse(org.team_members);
        if (Array.isArray(parsed)) teamMembers = parsed;
      } catch {
        teamMembers = [];
      }
    }
    return {
      id: org.id,
      name: org.name,
      industry: org.industry || '',
      location: org.location || '',
      ownerName: org.owner_name || '',
      notifyPrefs,
      teamMembers,
    };
  }

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    let orgName = String(body.companyName || body.organizationName || '').trim();
    const industry = String(body.industry || '').trim();
    const location = String(body.location || '').trim();
    const ownerName = String(body.ownerName || '').trim();
    const role = String(body.role || 'SME_ADMIN').trim().toUpperCase();

    if (!email || !email.includes('@')) {
      res.status(400).json({ message: 'Valid email is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ message: 'Password must be at least 8 characters.' });
      return;
    }
    if (!orgName) orgName = email.split('@')[0];
    if (!ALLOWED_ROLES.has(role)) {
      res.status(400).json({ message: 'Invalid role.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ message: 'Email is already registered.' });
      return;
    }

    const orgId = crypto.randomUUID();
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passHash = hashPassword(password);
    const defaultOwner = ownerName || email.split('@')[0];
    const defaultTeam = JSON.stringify([
      { name: defaultOwner, email, role: 'Owner', hue: 152, pending: false },
    ]);

    db.exec('BEGIN');
    try {
      db.prepare(
        'INSERT INTO organizations (id, name, industry, location, owner_name, notify_prefs, team_members, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(orgId, orgName, industry, location, defaultOwner, '', defaultTeam, now);
      db.prepare(
        'INSERT INTO users (id, email, password_hash, role, organization_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(userId, email, passHash, role, orgId, now);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const orgRow = db
      .prepare('SELECT id, name, industry, location, owner_name, notify_prefs, team_members FROM organizations WHERE id = ?')
      .get(orgId) as {
      id: string;
      name: string;
      industry: string;
      location: string;
      owner_name: string;
      notify_prefs: string;
      team_members: string;
    };

    const token = signJwt({ sub: userId, organization_id: orgId, role });
    setSessionCookie(req, res, token);

    res.status(201).json({
      user: { id: userId, email, role, organizationId: orgId },
      organization: serializeOrganization(orgRow),
      token,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT id, email, password_hash, role, organization_id FROM users WHERE email = ?')
      .get(email) as
      | { id: string; email: string; password_hash: string; role: string; organization_id: string }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const org = db
      .prepare('SELECT id, name, industry, location, owner_name, notify_prefs, team_members FROM organizations WHERE id = ?')
      .get(user.organization_id) as
      | {
          id: string;
          name: string;
          industry: string;
          location: string;
          owner_name: string;
          notify_prefs: string;
          team_members: string;
        }
      | undefined;

    if (!org) {
      res.status(404).json({ message: 'Organization not found.' });
      return;
    }

    const token = signJwt({ sub: user.id, organization_id: org.id, role: user.role });
    setSessionCookie(req, res, token);

    res.json({
      user: { id: user.id, email: user.email, role: user.role, organizationId: org.id },
      organization: serializeOrganization(org),
      token,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const user = db
      .prepare('SELECT id, email, role, organization_id FROM users WHERE id = ? AND organization_id = ?')
      .get(auth.sub, auth.organization_id) as
      | { id: string; email: string; role: string; organization_id: string }
      | undefined;

    if (!user) {
      res.status(404).json({ message: 'User not found.' });
      return;
    }

    const org = db
      .prepare('SELECT id, name, industry, location, owner_name, notify_prefs, team_members FROM organizations WHERE id = ?')
      .get(user.organization_id) as
      | {
          id: string;
          name: string;
          industry: string;
          location: string;
          owner_name: string;
          notify_prefs: string;
          team_members: string;
        }
      | undefined;

    if (!org) {
      res.status(404).json({ message: 'Organization not found.' });
      return;
    }

    const token = signJwt({ sub: user.id, organization_id: org.id, role: user.role });
    res.json({
      user: { id: user.id, email: user.email, role: user.role, organizationId: org.id },
      organization: serializeOrganization(org),
      token,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/organization', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const current = db
      .prepare('SELECT id, name, industry, location, owner_name, notify_prefs, team_members FROM organizations WHERE id = ?')
      .get(orgId) as
      | {
          id: string;
          name: string;
          industry: string;
          location: string;
          owner_name: string;
          notify_prefs: string;
          team_members: string;
        }
      | undefined;

    if (!current) {
      res.status(404).json({ message: 'Organization not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = body.companyName !== undefined ? String(body.companyName).trim() : current.name;
    const industry = body.industry !== undefined ? String(body.industry).trim() : current.industry;
    const location = body.location !== undefined ? String(body.location).trim() : current.location;
    const ownerName = body.ownerName !== undefined ? String(body.ownerName).trim() : current.owner_name;

    if (!name) {
      res.status(400).json({ message: 'Company name cannot be empty.' });
      return;
    }

    let notifyStr = current.notify_prefs;
    if (body.notifyPrefs && typeof body.notifyPrefs === 'object') {
      const n = body.notifyPrefs as Record<string, unknown>;
      notifyStr = JSON.stringify({
        ai: Boolean(n.ai),
        reports: Boolean(n.reports),
        alerts: Boolean(n.alerts),
        digest: Boolean(n.digest),
      });
    }

    let teamStr = current.team_members;
    if (Array.isArray(body.teamMembers)) {
      const cleanTeam = body.teamMembers
        .slice(0, 50)
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m) => ({
          name: String(m.name || '').trim().slice(0, 120),
          email: String(m.email || '').trim().toLowerCase().slice(0, 160),
          role: String(m.role || 'Logistics Manager').trim().slice(0, 80),
          hue: Number.isFinite(Number(m.hue)) ? Number(m.hue) : 152,
          pending: Boolean(m.pending),
        }))
        .filter((m) => m.email.includes('@'));
      teamStr = JSON.stringify(cleanTeam);
    }

    db.prepare(
      'UPDATE organizations SET name = ?, industry = ?, location = ?, owner_name = ?, notify_prefs = ?, team_members = ? WHERE id = ?'
    ).run(name, industry, location, ownerName, notifyStr, teamStr, orgId);

    const updated = db
      .prepare('SELECT id, name, industry, location, owner_name, notify_prefs, team_members FROM organizations WHERE id = ?')
      .get(orgId) as typeof current;

    res.json({ organization: serializeOrganization(updated) });
  });

  // --- Shipments Routes ---
  app.get('/api/shipments', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const rows = db
      .prepare(
        `SELECT s.id, s.organization_id, s.supplier_name, s.origin, s.destination, s.cost_inr,
                s.distance_km, s.weight_tons, s.transport_mode, s.vehicle_type, s.co2e,
                s.uncertainty, s.factor_version, s.data_source, s.document_id, s.date, s.created_at,
                d.file_url
         FROM shipments s
         LEFT JOIN documents d ON s.document_id = d.id
         WHERE s.organization_id = ?
         ORDER BY s.created_at DESC`
      )
      .all(orgId) as Array<Record<string, unknown>>;

    res.json({
      shipments: rows.map((s) => ({
        id: s.id,
        organizationId: s.organization_id,
        supplierName: s.supplier_name,
        origin: s.origin || '',
        destination: s.destination || '',
        costInr: Number(s.cost_inr || 0),
        distanceKm: Number(s.distance_km),
        weightTons: Number(s.weight_tons),
        mode: s.transport_mode,
        vehicle: s.vehicle_type,
        co2eKg: Number(s.co2e),
        uncertainty: Number(s.uncertainty),
        factorVersion: s.factor_version,
        dataSource: s.data_source,
        documentId: s.document_id,
        invoiceFileName: s.file_url ? path.basename(String(s.file_url)) : undefined,
        date: s.date,
        createdAt: s.created_at,
      })),
    });
  });

  app.post('/api/shipments', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const body = (req.body || {}) as Record<string, unknown>;

    const supplierName = String(body.supplierName || '').trim();
    const origin = String(body.origin || '').trim();
    const destination = String(body.destination || '').trim();
    const costInr = body.costInr !== undefined ? Number(body.costInr) : 0;
    const mode = String(body.mode || '').trim();
    const vehicle = String(body.vehicle || '').trim();
    const dataSource = String(body.dataSource || 'MANUAL').trim().toUpperCase();
    const documentId = body.documentId ? String(body.documentId).trim() : null;
    const distanceKm = Number(body.distanceKm);
    const weightTons = Number(body.weightTons);
    const shipDate = String(body.date || new Date().toISOString().slice(0, 10)).trim();

    if (!supplierName) {
      res.status(400).json({ message: 'supplierName is required.' });
      return;
    }
    if (!Number.isFinite(costInr) || costInr < 0) {
      res.status(400).json({ message: 'costInr must be zero or greater.' });
      return;
    }
    if (!ALLOWED_DATA_SOURCES.has(dataSource)) {
      res.status(400).json({ message: 'dataSource must be MANUAL or AI_EXTRACTED.' });
      return;
    }
    if (!Number.isFinite(distanceKm) || !Number.isFinite(weightTons) || distanceKm <= 0 || weightTons <= 0) {
      res.status(400).json({ message: 'distanceKm and weightTons must be greater than zero.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(shipDate)) {
      res.status(400).json({ message: 'date must be YYYY-MM-DD.' });
      return;
    }

    const factorRow = db
      .prepare('SELECT id, mode, vehicle, factor, version FROM emission_factors WHERE mode = ? AND vehicle = ?')
      .get(mode, vehicle) as
      | { id: string; mode: string; vehicle: string; factor: number; version: string }
      | undefined;

    if (!factorRow) {
      res.status(400).json({ message: `Unsupported mode/vehicle: ${mode} / ${vehicle}.` });
      return;
    }

    let invoiceFileName: string | undefined;
    if (documentId) {
      const doc = db
        .prepare('SELECT id, file_url FROM documents WHERE id = ? AND organization_id = ?')
        .get(documentId, orgId) as { id: string; file_url: string } | undefined;
      if (!doc) {
        res.status(404).json({ message: 'Referenced document not found for organization.' });
        return;
      }
      const linked = db.prepare('SELECT id FROM shipments WHERE document_id = ?').get(documentId);
      if (linked) {
        res.status(409).json({ message: 'Document is already linked to a shipment.' });
        return;
      }
      invoiceFileName = doc.file_url ? path.basename(doc.file_url) : undefined;
    }

    const co2e = Math.round(weightTons * distanceKm * Number(factorRow.factor) * 100) / 100;
    const shipmentId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO shipments (
        id, organization_id, supplier_name, origin, destination, cost_inr, distance_km, weight_tons,
        transport_mode, vehicle_type, co2e, uncertainty, factor_version,
        data_source, document_id, date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      shipmentId,
      orgId,
      supplierName,
      origin,
      destination,
      costInr,
      distanceKm,
      weightTons,
      factorRow.mode,
      factorRow.vehicle,
      co2e,
      12.0,
      factorRow.version,
      dataSource,
      documentId,
      shipDate,
      createdAt
    );

    res.status(201).json({
      shipment: {
        id: shipmentId,
        organizationId: orgId,
        supplierName,
        origin,
        destination,
        costInr,
        distanceKm,
        weightTons,
        mode: factorRow.mode,
        vehicle: factorRow.vehicle,
        co2eKg: co2e,
        uncertainty: 12.0,
        factorVersion: factorRow.version,
        dataSource,
        documentId,
        invoiceFileName,
        date: shipDate,
        createdAt,
      },
    });
  });

  // --- Scenarios Routes ---
  app.get('/api/scenarios', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const rows = db
      .prepare(
        `SELECT id, shipment_id, supplier_name, from_mode, to_mode, co2_saved_kg, cost_diff_inr, created_at
         FROM scenarios WHERE organization_id = ? ORDER BY created_at DESC LIMIT 50`
      )
      .all(orgId) as Array<Record<string, unknown>>;

    res.json({
      scenarios: rows.map((r) => ({
        id: r.id,
        shipmentId: r.shipment_id,
        supplier: r.supplier_name,
        fromMode: r.from_mode,
        toMode: r.to_mode,
        co2SavedKg: Number(r.co2_saved_kg),
        costDiffInr: Number(r.cost_diff_inr),
        savedAt: r.created_at,
      })),
    });
  });

  app.post('/api/scenarios', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const body = (req.body || {}) as Record<string, unknown>;
    const shipmentId = String(body.shipmentId || '').trim();
    const supplier = String(body.supplier || '').trim();
    const fromMode = String(body.fromMode || '').trim();
    const toMode = String(body.toMode || '').trim();
    const co2SavedKg = Number(body.co2SavedKg || 0);
    const costDiffInr = Number(body.costDiffInr || 0);

    if (!shipmentId || !fromMode || !toMode) {
      res.status(400).json({ message: 'shipmentId, fromMode, and toMode are required.' });
      return;
    }

    const id = `SCN-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO scenarios (id, organization_id, shipment_id, supplier_name, from_mode, to_mode, co2_saved_kg, cost_diff_inr, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, orgId, shipmentId, supplier, fromMode, toMode, co2SavedKg, costDiffInr, now);

    res.status(201).json({
      scenario: { id, shipmentId, supplier, fromMode, toMode, co2SavedKg, costDiffInr, savedAt: now },
    });
  });

  // --- Document Extraction Route (multipart/form-data) ---
  app.post(
    '/api/documents/extract',
    express.raw({ type: 'multipart/form-data', limit: '15mb' }),
    requireAuth,
    async (req: AuthedRequest, res) => {
      const orgId = req.auth!.organization_id;
      const contentType = req.get('content-type') || '';
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const parsedFile = parseMultipartFile(rawBody, contentType);

      if (!parsedFile || parsedFile.data.length === 0) {
        res.status(400).json({ message: 'Uploaded file is required.' });
        return;
      }

      const fileHash = crypto.createHash('sha256').update(parsedFile.data).digest('hex');
      const existing = db
        .prepare('SELECT id, organization_id, file_hash, extracted_data FROM documents WHERE file_hash = ?')
        .get(fileHash) as
        | { id: string; organization_id: string; file_hash: string; extracted_data: string | null }
        | undefined;

      if (existing) {
        if (existing.organization_id !== orgId) {
          res.status(409).json({ message: 'Document hash already registered.' });
          return;
        }
        const savedMeta = existing.extracted_data ? (JSON.parse(existing.extracted_data) as Record<string, unknown>) : {};
        res.status(200).json({
          documentId: existing.id,
          fileHash: existing.file_hash,
          extracted: savedMeta.extracted || savedMeta,
          provider: savedMeta.provider || 'fallback',
          extractionStatus: savedMeta.extractionStatus || 'FALLBACK',
          sourceType: savedMeta.sourceType || 'digital_pdf',
          duplicate: true,
        });
        return;
      }

      const result = await runGeminiDocumentExtraction(parsedFile.data, parsedFile.mimeType, parsedFile.filename);
      const docId = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      db.prepare(
        'INSERT INTO documents (id, organization_id, file_url, file_hash, extracted_data, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        docId,
        orgId,
        `uploads/${orgId}/${parsedFile.filename}`,
        fileHash,
        JSON.stringify(result),
        createdAt
      );

      res.status(201).json({
        documentId: docId,
        fileHash,
        extracted: result.extracted,
        provider: result.provider,
        extractionStatus: result.extractionStatus,
        sourceType: result.sourceType,
      });
    }
  );

  // --- PDF Report Route ---
  app.get('/api/reports/:shipmentId', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const shipmentId = String(req.params.shipmentId || '');
    const shipment = db
      .prepare('SELECT * FROM shipments WHERE id = ? AND organization_id = ?')
      .get(shipmentId, orgId) as Record<string, unknown> | undefined;

    if (!shipment) {
      res.status(404).json({ message: 'Shipment not found.' });
      return;
    }

    const org = db
      .prepare('SELECT name FROM organizations WHERE id = ?')
      .get(orgId) as { name: string } | undefined;
    const docRow = shipment.document_id
      ? (db
          .prepare('SELECT file_hash FROM documents WHERE id = ?')
          .get(String(shipment.document_id)) as { file_hash: string } | undefined)
      : undefined;

    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text('CarbonTrack Traceable Scope 3 Disclosure', 14, 20);
    pdf.setFontSize(11);
    pdf.text(`Organization: ${org?.name || 'Organization'}`, 14, 34);
    pdf.text(`Supplier: ${String(shipment.supplier_name || '')}`, 14, 42);
    pdf.text(`Shipment ID: ${String(shipment.id)}`, 14, 50);
    pdf.text(`Date: ${String(shipment.date || '')}`, 14, 58);
    pdf.text(`Mode / Vehicle: ${String(shipment.transport_mode)} / ${String(shipment.vehicle_type)}`, 14, 66);
    pdf.text(`Weight: ${Number(shipment.weight_tons)} tons · Distance: ${Number(shipment.distance_km)} km`, 14, 74);
    pdf.text(`Computed Emissions: ${Number(shipment.co2e).toFixed(2)} kg CO2e (+/-${Number(shipment.uncertainty)}%)`, 14, 82);
    pdf.text(`Methodology: ${String(shipment.factor_version)} · Provenance: ${String(shipment.data_source)}`, 14, 90);
    if (docRow?.file_hash) {
      pdf.text(`Document SHA-256: ${docRow.file_hash}`, 14, 98);
    }

    const pdfBuf = Buffer.from(pdf.output('arraybuffer'));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="carbontrack-report-${shipmentId.slice(0, 8)}.pdf"`
    );
    res.send(pdfBuf);
  });

  // --- Sealed Period Reports Routes ---
  app.get('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const org = db
      .prepare('SELECT name, industry FROM organizations WHERE id = ?')
      .get(orgId) as { name: string; industry: string } | undefined;
    const rows = db
      .prepare(
        `SELECT id, report_hash, short_hash, period_start, period_end, total_co2e,
                shipment_count, ai_pct, manual_pct, factor_version, anchor_shipment_id, created_at
         FROM reports WHERE organization_id = ? ORDER BY created_at DESC LIMIT 50`
      )
      .all(orgId) as Array<Record<string, unknown>>;

    res.json({
      reports: rows.map((r) => ({
        id: r.id,
        hash: r.report_hash,
        shortHash: r.short_hash,
        organization: org?.name || '',
        industry: org?.industry || '',
        periodStart: r.period_start,
        periodEnd: r.period_end,
        totalCo2eKg: Number(r.total_co2e),
        shipmentCount: Number(r.shipment_count),
        aiPct: Number(r.ai_pct),
        manualPct: Number(r.manual_pct),
        factorVersion: r.factor_version,
        uploadDate: r.created_at,
        shipmentId: r.anchor_shipment_id,
      })),
    });
  });

  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const orgId = req.auth!.organization_id;
    const body = (req.body || {}) as Record<string, unknown>;
    const periodStart = String(body.periodStart || '').trim();
    const periodEnd = String(body.periodEnd || '').trim();

    const org = db
      .prepare('SELECT id, name, industry FROM organizations WHERE id = ?')
      .get(orgId) as { id: string; name: string; industry: string } | undefined;
    if (!org) {
      res.status(404).json({ message: 'Organization not found.' });
      return;
    }

    const allShipments = db
      .prepare(
        `SELECT id, co2e, data_source, date, factor_version
         FROM shipments WHERE organization_id = ? ORDER BY date DESC, created_at DESC`
      )
      .all(orgId) as Array<{ id: string; co2e: number; data_source: string; date: string; factor_version: string }>;

    if (allShipments.length === 0) {
      res.status(400).json({ message: 'Add at least one shipment before sealing a report.' });
      return;
    }

    const matching =
      periodStart && periodEnd
        ? allShipments.filter((s) => s.date >= periodStart && s.date <= periodEnd)
        : allShipments;
    const included = matching.length > 0 ? matching : allShipments;

    const totalCo2e = Math.round(included.reduce((acc, s) => acc + Number(s.co2e || 0), 0) * 10) / 10;
    const aiCount = included.filter((s) => s.data_source === 'AI_EXTRACTED').length;
    const aiPct = Math.round((aiCount / included.length) * 100);
    const manualPct = 100 - aiPct;
    const dates = included.map((s) => s.date).filter(Boolean).sort();
    const resolvedStart = periodStart || dates[0] || new Date().toISOString().slice(0, 10);
    const resolvedEnd = periodEnd || dates[dates.length - 1] || new Date().toISOString().slice(0, 10);
    const factorVersion = included[0]?.factor_version || 'GLEC_v3';
    const anchorShipmentId = included[0]?.id || '';
    const reportId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const canonical = JSON.stringify({
      reportId,
      orgId,
      orgName: org.name,
      periodStart: resolvedStart,
      periodEnd: resolvedEnd,
      totalCo2e,
      shipmentIds: included.map((s) => s.id),
      createdAt,
    });
    const reportHash = crypto.createHash('sha256').update(canonical).digest('hex');
    const shortHash = reportHash.slice(0, 12);

    db.prepare(
      `INSERT INTO reports (
        id, organization_id, report_hash, short_hash, period_start, period_end,
        total_co2e, shipment_count, ai_pct, manual_pct, factor_version, anchor_shipment_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      reportId,
      orgId,
      reportHash,
      shortHash,
      resolvedStart,
      resolvedEnd,
      totalCo2e,
      included.length,
      aiPct,
      manualPct,
      factorVersion,
      anchorShipmentId,
      createdAt
    );

    res.status(201).json({
      report: {
        id: reportId,
        hash: reportHash,
        shortHash,
        organization: org.name,
        industry: org.industry,
        periodStart: resolvedStart,
        periodEnd: resolvedEnd,
        totalCo2eKg: totalCo2e,
        shipmentCount: included.length,
        aiPct,
        manualPct,
        factorVersion,
        uploadDate: createdAt,
        shipmentId: anchorShipmentId,
      },
    });
  });

  // --- Public Directory & Verify Routes ---
  function summarizeOrg(
    org: { id: string; name: string; industry: string; location: string; created_at?: string },
    includeSeries = false
  ) {
    const rows = db
      .prepare('SELECT co2e, weight_tons, data_source, date FROM shipments WHERE organization_id = ?')
      .all(org.id) as Array<{ co2e: number; weight_tons: number; data_source: string; date: string }>;
    const reportRows = db
      .prepare('SELECT id, created_at FROM reports WHERE organization_id = ? ORDER BY created_at DESC')
      .all(org.id) as Array<{ id: string; created_at: string }>;

    const totalCo2 = rows.reduce((acc, s) => acc + Number(s.co2e || 0), 0);
    const totalTons = rows.reduce((acc, s) => acc + Number(s.weight_tons || 0), 0);
    const aiCount = rows.filter((s) => s.data_source === 'AI_EXTRACTED').length;
    const count = rows.length;
    const intensity = totalTons > 0 ? Math.round((totalCo2 / totalTons) * 100) / 100 : 0;
    const aiPct = count > 0 ? Math.round((aiCount / count) * 100) : 0;
    const score =
      count > 0
        ? Math.max(20, Math.min(98, Math.round(92 - intensity / 8 + aiPct * 0.1)))
        : null;
    const rankLabel =
      score == null
        ? 'No shipments logged'
        : score >= 80
          ? 'Top Performer'
          : score >= 60
            ? 'Above Peer Median'
            : 'Developing Baseline';
    const verifiedDocsCount = reportRows.length + aiCount;
    const latestShipDate = rows.map((r) => r.date).filter(Boolean).sort().pop() || '';
    const lastVerifiedAt = reportRows[0]?.created_at || latestShipDate || org.created_at || '';

    let intensitySeries: Array<{ label: string; value: number; isHighlight: boolean }> = [];
    if (includeSeries && count > 0) {
      const now = new Date();
      intensitySeries = Array.from({ length: 4 }, (_, idx) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (3 - idx), 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        const monthRows = rows.filter((r) => (r.date || '').startsWith(key));
        const mCo2 = monthRows.reduce((a, r) => a + Number(r.co2e || 0), 0);
        const mTons = monthRows.reduce((a, r) => a + Number(r.weight_tons || 0), 0);
        return {
          label,
          value: mTons > 0 ? Math.round((mCo2 / mTons) * 10) / 10 : 0,
          isHighlight: idx === 3,
        };
      });
    }

    return {
      id: org.id,
      name: org.name,
      industry: org.industry || 'Logistics',
      location: org.location || '—',
      peerCohort: `${org.industry || 'Logistics'} SMEs`,
      shipmentCount: count,
      totalCo2eKg: Math.round(totalCo2 * 100) / 100,
      totalTons: Math.round(totalTons * 100) / 100,
      intensityKgPerTon: intensity,
      aiVerifiedPct: aiPct,
      score,
      rankLabel,
      verifiedDocsCount,
      lastVerifiedAt,
      verificationStatus: verifiedDocsCount > 0 ? 'Verified' : 'Self-reported',
      ...(includeSeries ? { intensitySeries } : {}),
    };
  }

  app.get('/api/directory', (req, res) => {
    const industry = String(req.query.industry || '').trim();
    const orgs =
      industry && industry.toLowerCase() !== 'all'
        ? (db
            .prepare(
              'SELECT id, name, industry, location, created_at FROM organizations WHERE LOWER(industry) LIKE ? ORDER BY created_at DESC'
            )
            .all(`%${industry.toLowerCase()}%`) as Array<{
            id: string;
            name: string;
            industry: string;
            location: string;
            created_at: string;
          }>)
        : (db
            .prepare('SELECT id, name, industry, location, created_at FROM organizations ORDER BY created_at DESC')
            .all() as Array<{ id: string; name: string; industry: string; location: string; created_at: string }>);

    res.json({ companies: orgs.map((o) => summarizeOrg(o, false)) });
  });

  app.get('/api/company/:orgId', (req, res) => {
    const org = db
      .prepare('SELECT id, name, industry, location, created_at FROM organizations WHERE id = ?')
      .get(String(req.params.orgId || '')) as
      | { id: string; name: string; industry: string; location: string; created_at: string }
      | undefined;

    if (!org) {
      res.status(404).json({ message: 'Company not found.' });
      return;
    }
    res.json({ company: summarizeOrg(org, true) });
  });

  app.post('/api/company/:orgId/request', (req, res) => {
    const orgId = String(req.params.orgId || '').trim();
    const org = db.prepare('SELECT id, name FROM organizations WHERE id = ?').get(orgId) as
      | { id: string; name: string }
      | undefined;
    if (!org) {
      res.status(404).json({ message: 'Supplier organization not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const buyerEmail = String(body.buyerEmail || '').trim().toLowerCase();
    const note = String(body.note || '').trim().slice(0, 1000);
    if (!buyerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(buyerEmail)) {
      res.status(400).json({ message: 'Valid procurement email is required.' });
      return;
    }

    const reqId = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO data_requests (id, organization_id, buyer_email, note, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(reqId, orgId, buyerEmail, note, now);

    res.status(201).json({ ok: true, requestId: reqId, supplierName: org.name });
  });

  const SAMPLE_VERIFIED_REPORTS = [
    {
      id: 'sample-rep-kaveri-2026q3',
      organizationId: 'sample-org-kaveri',
      organization: 'Kaveri Auto Components Pvt Ltd',
      industry: 'Automotive Components',
      location: 'Pune, IN',
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
      totalCo2eKg: 18420.5,
      shipmentCount: 42,
      aiPct: 86,
      manualPct: 14,
      factorVersion: 'GLEC_v3',
      shipmentId: 'SHP-KAV-2026-042',
      createdAt: '2026-10-04T09:15:00.000Z',
    },
    {
      id: 'sample-rep-sahyadri-2026q3',
      organizationId: 'sample-org-sahyadri',
      organization: 'Sahyadri Timber & Crates LLP',
      industry: 'Furniture & Wood',
      location: 'Bengaluru, IN',
      periodStart: '2026-07-01',
      periodEnd: '2026-09-30',
      totalCo2eKg: 9840.2,
      shipmentCount: 29,
      aiPct: 79,
      manualPct: 21,
      factorVersion: 'GLEC_v3',
      shipmentId: 'SHP-SAH-2026-029',
      createdAt: '2026-10-06T11:40:00.000Z',
    },
  ].map((s) => {
    const canonical = JSON.stringify({
      reportId: s.id,
      organization: s.organization,
      periodStart: s.periodStart,
      periodEnd: s.periodEnd,
      totalCo2eKg: s.totalCo2eKg,
      shipmentCount: s.shipmentCount,
      factorVersion: s.factorVersion,
      createdAt: s.createdAt,
    });
    const hash = crypto.createHash('sha256').update(canonical).digest('hex');
    return { ...s, hash, shortHash: hash.slice(0, 12), canonical };
  });

  app.get('/api/verify/samples', (_req, res) => {
    res.json({
      samples: SAMPLE_VERIFIED_REPORTS.map((s) => ({
        id: s.id,
        hash: s.hash,
        shortHash: s.shortHash,
        organization: s.organization,
        industry: s.industry,
        location: s.location,
        periodStart: s.periodStart,
        periodEnd: s.periodEnd,
        totalCo2eKg: s.totalCo2eKg,
        shipmentCount: s.shipmentCount,
        aiPct: s.aiPct,
        manualPct: s.manualPct,
        factorVersion: s.factorVersion,
        createdAt: s.createdAt,
      })),
    });
  });

  app.get('/api/verify/:fileHash', (req, res) => {
    const cleaned = String(req.params.fileHash || '').trim().toLowerCase();
    if (!cleaned) {
      res.status(400).json({ verified: false, message: 'Hash parameter is required.' });
      return;
    }

    // Check sealed PDF reports first (exact hash or 12-char short hash)
    const report = db
      .prepare(
        `SELECT id, organization_id, report_hash, short_hash, period_start, period_end,
                total_co2e, shipment_count, ai_pct, manual_pct, factor_version, anchor_shipment_id, created_at
         FROM reports
         WHERE LOWER(report_hash) = ? OR LOWER(short_hash) = ?
         LIMIT 1`
      )
      .get(cleaned, cleaned) as Record<string, unknown> | undefined;

    if (report) {
      const org = db
        .prepare('SELECT id, name FROM organizations WHERE id = ?')
        .get(String(report.organization_id)) as { id: string; name: string } | undefined;

      res.json({
        verified: true,
        recordType: 'report',
        document: {
          id: report.id,
          fileHash: report.report_hash,
          createdAt: report.created_at,
        },
        organization: {
          id: org?.id || report.organization_id,
          name: org?.name || 'Verified Organization',
        },
        report: {
          id: report.id,
          hash: report.report_hash,
          shortHash: report.short_hash,
          periodStart: report.period_start,
          periodEnd: report.period_end,
          totalCo2eKg: Number(report.total_co2e),
          shipmentCount: Number(report.shipment_count),
          aiPct: Number(report.ai_pct),
          manualPct: Number(report.manual_pct),
          factorVersion: report.factor_version,
          shipmentId: report.anchor_shipment_id,
        },
        shipment: report.anchor_shipment_id
          ? {
              id: report.anchor_shipment_id,
              factorVersion: report.factor_version,
            }
          : null,
      });
      return;
    }

    // Fallback to uploaded freight document hash
    const doc = db
      .prepare('SELECT id, organization_id, file_hash, created_at FROM documents WHERE LOWER(file_hash) = ?')
      .get(cleaned) as
      | { id: string; organization_id: string; file_hash: string; created_at: string }
      | undefined;

    if (!doc) {
      const sample = SAMPLE_VERIFIED_REPORTS.find(
        (s) => s.hash.toLowerCase() === cleaned || s.shortHash.toLowerCase() === cleaned
      );
      if (sample) {
        res.json({
          verified: true,
          sample: true,
          recordType: 'report',
          document: {
            id: sample.id,
            fileHash: sample.hash,
            createdAt: sample.createdAt,
          },
          organization: {
            id: sample.organizationId,
            name: sample.organization,
          },
          report: {
            id: sample.id,
            hash: sample.hash,
            shortHash: sample.shortHash,
            periodStart: sample.periodStart,
            periodEnd: sample.periodEnd,
            totalCo2eKg: sample.totalCo2eKg,
            shipmentCount: sample.shipmentCount,
            aiPct: sample.aiPct,
            manualPct: sample.manualPct,
            factorVersion: sample.factorVersion,
            shipmentId: sample.shipmentId,
          },
          shipment: {
            id: sample.shipmentId,
            factorVersion: sample.factorVersion,
          },
        });
        return;
      }
      res.status(404).json({ verified: false, message: 'No matching report or document hash found.' });
      return;
    }

    const org = db
      .prepare('SELECT id, name FROM organizations WHERE id = ?')
      .get(doc.organization_id) as { id: string; name: string } | undefined;
    const shipment = db
      .prepare('SELECT id, co2e, uncertainty, factor_version, data_source FROM shipments WHERE document_id = ?')
      .get(doc.id) as
      | { id: string; co2e: number; uncertainty: number; factor_version: string; data_source: string }
      | undefined;

    res.json({
      verified: true,
      recordType: 'document',
      document: {
        id: doc.id,
        fileHash: doc.file_hash,
        createdAt: doc.created_at,
      },
      organization: {
        id: org?.id || doc.organization_id,
        name: org?.name || 'Unknown',
      },
      shipment: shipment
        ? {
            id: shipment.id,
            co2eKg: Number(shipment.co2e),
            uncertainty: Number(shipment.uncertainty),
            factorVersion: shipment.factor_version,
            dataSource: shipment.data_source,
          }
        : null,
    });
  });

  // Legacy direct Gemini JSON extraction route
  app.post('/api/extract-receipt', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable live AI receipt extraction.',
      });
      return;
    }

    const { fileData, mimeType, fileName } = req.body as {
      fileData?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!fileData || !mimeType) {
      res.status(400).json({ error: 'Missing fileData or mimeType in request body.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const base64Clean = fileData.includes(',') ? fileData.split(',')[1] : fileData;

      const extractionPrompt =
        `Extract freight logistics shipment details from this invoice or receipt (${fileName || 'uploaded_invoice'}). ` +
        'Return accurate values for supplier name, shipment date (YYYY-MM-DD), freight weight in metric tons, ' +
        'freight cost in INR (numeric), transport mode (Truck, Train, Ship, or Plane), vehicle type ' +
        '(Light Truck, Heavy Truck, Rail Freight, Sea Freight, or Air Freight), origin pickup location, ' +
        'destination delivery location, and estimated route distance in kilometers. ' +
        'If a field is ambiguous or missing, provide the most reasonable logistics estimate based on the document.';

      const inputBlocks: Array<Record<string, unknown>> = [];

      if (mimeType.startsWith('image/')) {
        inputBlocks.push({
          type: 'image',
          mime_type: mimeType,
          data: base64Clean,
        });
      } else if (mimeType === 'application/pdf') {
        inputBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: base64Clean,
        });
      } else {
        const textContent = Buffer.from(base64Clean, 'base64').toString('utf8').slice(0, 16000);
        inputBlocks.push({
          type: 'text',
          text: `Document contents (${fileName || 'receipt'}):\n${textContent}`,
        });
      }

      inputBlocks.push({
        type: 'text',
        text: extractionPrompt,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputBlocks as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction:
          'You are a freight logistics document parser for CarbonTrack. Extract structured Scope 3 logistics fields strictly matching the JSON schema.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              supplier: { type: 'string', description: 'Carrier or freight supplier company name' },
              shipmentDate: { type: 'string', description: 'Shipment date in YYYY-MM-DD format' },
              weightTons: { type: 'number', description: 'Cargo weight in metric tons' },
              costInr: { type: 'number', description: 'Freight invoice cost in INR' },
              transportMode: {
                type: 'string',
                enum: ['Truck', 'Train', 'Ship', 'Plane'],
                description: 'Primary transport mode',
              },
              vehicleType: {
                type: 'string',
                enum: ['Light Truck', 'Heavy Truck', 'Rail Freight', 'Sea Freight', 'Air Freight'],
                description: 'GLEC vehicle classification',
              },
              origin: { type: 'string', description: 'Origin pickup hub or city' },
              destination: { type: 'string', description: 'Destination warehouse or city' },
              distanceKm: { type: 'number', description: 'Route distance in kilometers' },
            },
            required: [
              'supplier',
              'shipmentDate',
              'weightTons',
              'costInr',
              'transportMode',
              'vehicleType',
              'origin',
              'destination',
              'distanceKm',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model returned an empty extraction response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ extracted: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to extract invoice fields.';
      console.error('Receipt extraction error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CarbonTrack server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CarbonTrack server:', err);
  process.exit(1);
});
