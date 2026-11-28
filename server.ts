import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { eq, and, desc, gt } from 'drizzle-orm';
import { z } from 'zod';
import { db, pgClient } from './src/db/index.ts';
import {
  users,
  sessions,
  tkApps,
  tkScreens,
  tkActions,
  tkEntities,
  tkStructures,
  tkEntityRecords,
  tkQueries,
  tkRfSites,
  tkDeployments,
} from './src/db/schema.ts';
import { ensureDatabaseSchema } from './src/db/bootstrap.ts';
import { provisionStarterAppForUser } from './src/db/starterTemplate.ts';
import type {
  ActionParameter,
  LogicEdge,
  LogicNode,
  QueryFilter,
  QueryParameter,
  QuerySort,
  UserProfile,
} from './src/types/tanpakode.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface AuthedRequest extends Request {
  user?: UserProfile;
  tokenHash?: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getInitials(name: string): string {
  const tokens = name.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 'TK';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return `${tokens[0][0]}${tokens[tokens.length - 1][0]}`.toUpperCase();
}

async function createSessionForUser(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });
  return rawToken;
}

async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rawToken = authHeader.slice(7).trim();
    if (!rawToken) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const tHash = hashToken(rawToken);
    const rows = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        avatarInitials: users.avatarInitials,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (rows.length === 0) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }

    const row = rows[0];
    req.tokenHash = tHash;
    req.user = {
      id: row.userId,
      name: row.name,
      email: row.email,
      role: (row.role as UserProfile['role']) || 'developer',
      avatarInitials: row.avatarInitials,
    };
    next();
  } catch (err) {
    next(err);
  }
}

async function requireOwnedApp(appId: string, userId: string) {
  const found = await db
    .select()
    .from(tkApps)
    .where(and(eq(tkApps.id, appId), eq(tkApps.ownerId, userId)))
    .limit(1);
  return found[0] || null;
}

function resolveQueryRuntimeParams(
  declaredParams: QueryParameter[],
  runtimeInput: Record<string, unknown>
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const p of declaredParams) {
    const incoming = runtimeInput[p.name];
    const val =
      incoming !== undefined && incoming !== null
        ? String(incoming)
        : p.testValue !== undefined && p.testValue !== ''
        ? String(p.testValue)
        : String(p.defaultValue ?? '');
    resolved[p.name] = val;
  }
  for (const [k, v] of Object.entries(runtimeInput)) {
    if (!(k in resolved) && v !== undefined && v !== null) {
      resolved[k] = String(v);
    }
  }
  return resolved;
}

function applyQueryFiltersAndSort(
  rows: Record<string, unknown>[],
  filters: QueryFilter[],
  sorts: QuerySort[],
  maxRecords: number,
  resolvedParams: Record<string, string> = {},
  maxRecordsParam?: string | null
): Record<string, unknown>[] {
  let result = rows.filter((row) => {
    for (const f of filters) {
      const isParamMode = f.valueMode === 'parameter' && Boolean(f.paramName);
      const target = isParamMode
        ? resolvedParams[f.paramName!] ?? ''
        : f.value;

      if (isParamMode && f.ignoreIfEmpty !== false && target.trim() === '') {
        continue;
      }

      const rawVal = row[f.field];
      const numVal = Number(rawVal);
      const numTarget = Number(target);
      const bothNum =
        rawVal !== undefined &&
        rawVal !== '' &&
        target !== '' &&
        !Number.isNaN(numVal) &&
        !Number.isNaN(numTarget);

      switch (f.operator) {
        case '=':
          if (String(rawVal ?? '').toLowerCase() !== target.toLowerCase())
            return false;
          break;
        case '!=':
          if (String(rawVal ?? '').toLowerCase() === target.toLowerCase())
            return false;
          break;
        case '>':
          if (bothNum ? !(numVal > numTarget) : !(String(rawVal ?? '') > target))
            return false;
          break;
        case '<':
          if (bothNum ? !(numVal < numTarget) : !(String(rawVal ?? '') < target))
            return false;
          break;
        case '>=':
          if (bothNum ? !(numVal >= numTarget) : !(String(rawVal ?? '') >= target))
            return false;
          break;
        case '<=':
          if (bothNum ? !(numVal <= numTarget) : !(String(rawVal ?? '') <= target))
            return false;
          break;
        case 'LIKE':
          if (
            !String(rawVal ?? '')
              .toLowerCase()
              .includes(target.toLowerCase())
          )
            return false;
          break;
      }
    }
    return true;
  });

  if (sorts.length > 0) {
    result = [...result].sort((a, b) => {
      for (const s of sorts) {
        const av = a[s.field];
        const bv = b[s.field];
        const an = Number(av);
        const bn = Number(bv);
        let cmp = 0;
        if (!Number.isNaN(an) && !Number.isNaN(bn) && av !== '' && bv !== '') {
          cmp = an - bn;
        } else {
          cmp = String(av ?? '').localeCompare(String(bv ?? ''));
        }
        if (cmp !== 0) {
          return s.direction === 'DESC' ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  let effectiveLimit = maxRecords || 50;
  if (maxRecordsParam && resolvedParams[maxRecordsParam] !== undefined && resolvedParams[maxRecordsParam] !== '') {
    const parsedLimit = Number(resolvedParams[maxRecordsParam]);
    if (!Number.isNaN(parsedLimit) && parsedLimit > 0) {
      effectiveLimit = parsedLimit;
    }
  }

  return result.slice(0, Math.max(1, Math.min(200, Math.round(effectiveLimit))));
}

async function runStoredQueryForApp(
  appId: string,
  queryId: string,
  runtimeInput: Record<string, unknown>
) {
  const [q] = await db
    .select()
    .from(tkQueries)
    .where(and(eq(tkQueries.id, queryId), eq(tkQueries.appId, appId)))
    .limit(1);
  if (!q) return null;

  const [entity] = await db
    .select()
    .from(tkEntities)
    .where(eq(tkEntities.id, q.sourceEntityId))
    .limit(1);
  if (!entity) return null;

  const resolvedParams = resolveQueryRuntimeParams(q.parametersJson || [], runtimeInput);

  let rawRows: Record<string, unknown>[] = [];
  if (entity.name === 'RfSite' || entity.tableName === 'tk_rf_sites') {
    const sites = await db.select().from(tkRfSites).where(eq(tkRfSites.appId, appId));
    rawRows = sites.map((s) => ({
      Id: s.id,
      SiteCode: s.siteCode,
      SiteName: s.siteName,
      Region: s.region,
      Technology: s.technology,
      Latitude: s.latitude,
      Longitude: s.longitude,
      FrequencyMhz: s.frequencyMhz,
      TxPowerDbm: s.txPowerDbm,
      AntennaGainDbi: s.antennaGainDbi,
      CableLossDb: s.cableLossDb,
      AntennaHeightM: s.antennaHeightM,
      AzimuthDeg: s.azimuthDeg,
      BeamwidthDeg: s.beamwidthDeg,
      ClutterType: s.clutterType,
      Status: s.status,
      TrafficLoadPct: s.trafficLoadPct,
    }));
  } else {
    const recs = await db
      .select()
      .from(tkEntityRecords)
      .where(eq(tkEntityRecords.entityId, entity.id));
    rawRows = recs.map((r) => ({ Id: r.id, ...r.dataJson }));
  }

  const rows = applyQueryFiltersAndSort(
    rawRows,
    q.filtersJson,
    q.sortsJson,
    q.maxRecords,
    resolvedParams,
    q.maxRecordsParam
  );
  return { query: q, entity, resolvedParams, rows };
}

function serverResolvePath(expr: string, vars: Record<string, unknown>): { found: boolean; value: unknown } {
  if (expr in vars) return { found: true, value: vars[expr] };
  const parts = expr.split('.');
  if (parts.length < 2) return { found: false, value: undefined };
  for (let i = parts.length - 1; i >= 1; i--) {
    const prefix = parts.slice(0, i).join('.');
    if (prefix in vars) {
      let cur: unknown = vars[prefix];
      let ok = true;
      for (let j = i; j < parts.length; j++) {
        if (cur && typeof cur === 'object' && parts[j] in (cur as Record<string, unknown>)) {
          cur = (cur as Record<string, unknown>)[parts[j]];
        } else {
          ok = false;
          break;
        }
      }
      if (ok) return { found: true, value: cur };
    }
  }
  return { found: false, value: undefined };
}

function serverSetVarPath(target: string, val: unknown, vars: Record<string, unknown>) {
  vars[target] = val;
  const parts = target.split('.');
  if (parts.length === 2) {
    const [root, field] = parts;
    if (!vars[root] || typeof vars[root] !== 'object' || Array.isArray(vars[root])) {
      vars[root] = {};
    }
    (vars[root] as Record<string, unknown>)[field] = val;
  }
}

function serverEvalValue(expr: string, vars: Record<string, unknown>): unknown {
  const trimmed = (expr || '').trim();
  if (trimmed === 'True' || trimmed === 'true') return true;
  if (trimmed === 'False' || trimmed === 'false') return false;
  if (trimmed === '""' || trimmed === "''") return '';
  if (trimmed === 'crypto.randomUUID()') return crypto.randomUUID();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  const r = serverResolvePath(trimmed, vars);
  return r.found ? r.value : trimmed;
}

function serverEvalCond(cond: string, vars: Record<string, unknown>): boolean {
  const expr = (cond || '').trim();
  if (!expr) return true;
  if (expr.includes('&&')) return expr.split('&&').every((p) => serverEvalCond(p, vars));
  const eqMatch = expr.match(/^([A-Za-z0-9_.]+)\s*={1,2}\s*(.+)$/);
  if (eqMatch) {
    const r = serverResolvePath(eqMatch[1], vars);
    const left = r.found ? r.value : '';
    const right = eqMatch[2].trim().replace(/^["']|["']$/g, '');
    if (right.toLowerCase() === 'true') return Boolean(left) === true;
    if (right.toLowerCase() === 'false') return Boolean(left) === false;
    return String(left ?? '') === right;
  }
  const cmpMatch = expr.match(/^([A-Za-z0-9_.]+)\s*(>=|<=|!=|>|<)\s*(.+)$/);
  if (cmpMatch) {
    const [, varName, op, rawVal] = cmpMatch;
    const r = serverResolvePath(varName, vars);
    const leftVal = r.found ? r.value : undefined;
    const cleanRight = rawVal.trim().replace(/^["']|["']$/g, '');
    const ln = Number(leftVal);
    const rn = Number(cleanRight);
    const bothNum = !Number.isNaN(ln) && !Number.isNaN(rn);
    if (op === '!=') return String(leftVal ?? '') !== cleanRight;
    if (bothNum) {
      if (op === '>=') return ln >= rn;
      if (op === '<=') return ln <= rn;
      if (op === '>') return ln > rn;
      if (op === '<') return ln < rn;
    }
  }
  const direct = serverResolvePath(expr, vars);
  return Boolean(direct.found ? direct.value : false);
}

function buildQueryPreviewCode(
  queryName: string,
  entityName: string,
  tableName: string,
  parameters: QueryParameter[],
  filters: QueryFilter[],
  sorts: QuerySort[],
  maxRecords: number,
  maxRecordsParam: string | null | undefined,
  resolvedParams: Record<string, string>
): { drizzleCode: string; sqlCode: string } {
  const boundValues: string[] = [];
  const activeFilters = filters.filter((f) => {
    if (f.valueMode === 'parameter' && f.paramName) {
      const val = resolvedParams[f.paramName] ?? '';
      if (f.ignoreIfEmpty !== false && val.trim() === '') return false;
    }
    return true;
  });

  const whereClauses = activeFilters.map((f) => {
    const isParam = f.valueMode === 'parameter' && f.paramName;
    const rawVal = isParam ? resolvedParams[f.paramName!] ?? '' : f.value;
    boundValues.push(`$${boundValues.length + 1} = ${JSON.stringify(rawVal)}${isParam ? ` (@${f.paramName})` : ''}`);
    return `${f.field} ${f.operator === 'LIKE' ? 'ILIKE' : f.operator} $${boundValues.length}`;
  });
  const orderClauses = sorts.map((s) => `${s.field} ${s.direction}`);

  const limitSource =
    maxRecordsParam && resolvedParams[maxRecordsParam]
      ? Number(resolvedParams[maxRecordsParam]) || maxRecords
      : maxRecords;
  boundValues.push(`$${boundValues.length + 1} = ${limitSource}${maxRecordsParam ? ` (@${maxRecordsParam})` : ''}`);

  const sqlParts = [`SELECT * FROM ${tableName}`];
  if (whereClauses.length > 0) {
    sqlParts.push(`WHERE ${whereClauses.join(' AND ')}`);
  }
  if (orderClauses.length > 0) {
    sqlParts.push(`ORDER BY ${orderClauses.join(', ')}`);
  }
  sqlParts.push(`LIMIT $${boundValues.length};`);
  sqlParts.push(`-- Bound Params: ${boundValues.join(', ')}`);

  const paramSig = parameters.length > 0
    ? `params: { ${parameters.map((p) => `${p.name}?: ${p.dataType === 'Integer' || p.dataType === 'Decimal' ? 'number' : 'string'}`).join('; ')} }`
    : '';

  const drizzleWhere =
    activeFilters.length > 0
      ? `.where(and(${activeFilters
          .map((f) => {
            const opMap: Record<string, string> = {
              '=': 'eq',
              '!=': 'ne',
              '>': 'gt',
              '<': 'lt',
              '>=': 'gte',
              '<=': 'lte',
              LIKE: 'ilike',
            };
            const fn = opMap[f.operator] || 'eq';
            const arg =
              f.valueMode === 'parameter' && f.paramName
                ? `params.${f.paramName}`
                : JSON.stringify(f.value);
            return `${fn}(${entityName}.${f.field}, ${arg})`;
          })
          .join(', ')}))`
      : '';
  const drizzleOrder =
    sorts.length > 0
      ? `.orderBy(${sorts
          .map(
            (s) =>
              `${s.direction.toLowerCase()}(${entityName}.${s.field})`
          )
          .join(', ')})`
      : '';
  const limitExpr = maxRecordsParam ? `params.${maxRecordsParam} ?? ${maxRecords}` : String(maxRecords);

  const drizzleCode = `export async function ${queryName}(${paramSig}) {\n  return db\n    .select()\n    .from(${entityName})${drizzleWhere ? `\n    ${drizzleWhere}` : ''}${drizzleOrder ? `\n    ${drizzleOrder}` : ''}\n    .limit(${limitExpr});\n}`;

  return { drizzleCode, sqlCode: sqlParts.join('\n') };
}

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
});

const rfSiteSchema = z.object({
  siteCode: z.string().trim().min(2).max(32),
  siteName: z.string().trim().min(2).max(120),
  region: z.string().trim().min(2).max(80),
  technology: z.enum(['4G LTE', '5G NR', 'LoRaWAN']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  frequencyMhz: z.number().min(100).max(60000),
  txPowerDbm: z.number().min(0).max(70),
  antennaGainDbi: z.number().min(0).max(45),
  cableLossDb: z.number().min(0).max(20),
  antennaHeightM: z.number().min(3).max(300),
  azimuthDeg: z.number().min(0).max(360),
  beamwidthDeg: z.number().min(15).max(360),
  clutterType: z.enum(['Urban', 'Suburban', 'Rural']),
  status: z.enum(['Active', 'Maintenance', 'Planned']),
  trafficLoadPct: z.number().min(0).max(100),
});

async function startServer() {
  await ensureDatabaseSchema();
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Health Check
  app.get('/api/health', async (_req, res) => {
    try {
      await pgClient`SELECT 1`;
      res.json({ status: 'ok', database: 'postgresql' });
    } catch {
      res.status(500).json({ status: 'error', database: 'unreachable' });
    }
  });

  // Auth Routes
  app.post('/api/auth/register', async (req, res, next) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid registration details.', issues: parsed.error.issues });
        return;
      }
      const { name, email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (existing.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      // First registered user becomes admin, subsequent users become developer
      const anyUser = await db.select({ id: users.id }).from(users).limit(1);
      const role = anyUser.length === 0 ? 'admin' : 'developer';

      const [created] = await db
        .insert(users)
        .values({
          name,
          email: normalizedEmail,
          passwordHash: hashPassword(password),
          role,
          avatarInitials: getInitials(name),
        })
        .returning();

      await provisionStarterAppForUser(created.id, created.name);
      const token = await createSessionForUser(created.id);

      res.status(201).json({
        token,
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: created.role,
          avatarInitials: created.avatarInitials,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please provide a valid email and password.' });
        return;
      }
      const { email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();

      const found = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);

      if (found.length === 0 || !verifyPassword(password, found[0].passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const user = found[0];
      await provisionStarterAppForUser(user.id, user.name);
      const token = await createSessionForUser(user.id);

      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatarInitials: user.avatarInitials,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      if (req.tokenHash) {
        await db.delete(sessions).where(eq(sessions.tokenHash, req.tokenHash));
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'New password must be at least 6 characters.' });
        return;
      }
      const [u] = await db
        .select()
        .from(users)
        .where(eq(users.id, req.user!.id))
        .limit(1);

      if (!u || !verifyPassword(parsed.data.currentPassword, u.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }

      await db
        .update(users)
        .set({ passwordHash: hashPassword(parsed.data.newPassword) })
        .where(eq(users.id, u.id));

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Apps Routes
  app.get('/api/apps', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appsList = await db
        .select()
        .from(tkApps)
        .where(eq(tkApps.ownerId, req.user!.id))
        .orderBy(desc(tkApps.updatedAt));

      if (appsList.length === 0) {
        await provisionStarterAppForUser(req.user!.id, req.user!.name);
        const seeded = await db
          .select()
          .from(tkApps)
          .where(eq(tkApps.ownerId, req.user!.id))
          .orderBy(desc(tkApps.updatedAt));
        res.json({ apps: seeded });
        return;
      }
      res.json({ apps: appsList });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/apps', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2).max(60),
        description: z.string().max(240).optional(),
        iconCode: z.string().trim().min(1).max(3).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid application name.' });
        return;
      }

      const { name, description, iconCode } = parsed.data;
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const [created] = await db
        .insert(tkApps)
        .values({
          ownerId: req.user!.id,
          name,
          slug,
          iconCode: iconCode || name.slice(0, 2),
          description: description || 'Custom TanpaKode application.',
          publishedVersion: 1,
          status: 'Draft',
        })
        .returning();

      await db.insert(tkScreens).values({
        appId: created.id,
        flowName: 'MainFlow',
        name: 'Home',
        screenType: 'blank',
        layoutBlock: 'LayoutTopMenu',
        variablesJson: [],
        widgetsJson: [],
      });

      res.status(201).json({ app: created });
    } catch (err) {
      next(err);
    }
  });

  // Full Workspace Loader
  app.get('/api/apps/:appId/workspace', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      const [
        allApps,
        screensRows,
        actionsRows,
        entitiesRows,
        structuresRows,
        queriesRows,
        rfSitesRows,
        deploymentsRows,
      ] = await Promise.all([
        db.select().from(tkApps).where(eq(tkApps.ownerId, req.user!.id)).orderBy(desc(tkApps.updatedAt)),
        db.select().from(tkScreens).where(eq(tkScreens.appId, appId)),
        db.select().from(tkActions).where(eq(tkActions.appId, appId)),
        db.select().from(tkEntities).where(eq(tkEntities.appId, appId)),
        db.select().from(tkStructures).where(eq(tkStructures.appId, appId)),
        db.select().from(tkQueries).where(eq(tkQueries.appId, appId)),
        db.select().from(tkRfSites).where(eq(tkRfSites.appId, appId)),
        db
          .select()
          .from(tkDeployments)
          .where(eq(tkDeployments.appId, appId))
          .orderBy(desc(tkDeployments.version)),
      ]);

      const recordsByEntity: Record<string, unknown[]> = {};
      for (const ent of entitiesRows) {
        const recs = await db
          .select()
          .from(tkEntityRecords)
          .where(eq(tkEntityRecords.entityId, ent.id))
          .orderBy(desc(tkEntityRecords.createdAt));
        recordsByEntity[ent.id] = recs.map((r) => ({
          id: r.id,
          entityId: r.entityId,
          data: r.dataJson,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        }));
      }

      res.json({
        app: owned,
        apps: allApps,
        screens: screensRows.map((s) => ({
          id: s.id,
          appId: s.appId,
          flowName: s.flowName,
          name: s.name,
          screenType: s.screenType,
          layoutBlock: s.layoutBlock,
          variables: s.variablesJson,
          widgets: s.widgetsJson,
          updatedAt: s.updatedAt,
        })),
        actions: actionsRows.map((a) => ({
          id: a.id,
          appId: a.appId,
          screenId: a.screenId,
          scope: a.scope,
          name: a.name,
          description: a.description,
          isPublic: a.isPublic,
          isFunction: a.isFunction,
          parameters: a.parametersJson,
          nodes: a.nodesJson,
          edges: a.edgesJson,
          updatedAt: a.updatedAt,
        })),
        entities: entitiesRows.map((e) => ({
          id: e.id,
          appId: e.appId,
          name: e.name,
          tableName: e.tableName,
          description: e.description,
          diagramX: e.diagramX,
          diagramY: e.diagramY,
          attributes: e.attributesJson,
          updatedAt: e.updatedAt,
        })),
        structures: structuresRows.map((st) => ({
          id: st.id,
          appId: st.appId,
          name: st.name,
          description: st.description,
          attributes: st.attributesJson,
          updatedAt: st.updatedAt,
        })),
        recordsByEntity,
        queries: queriesRows.map((q) => ({
          id: q.id,
          appId: q.appId,
          name: q.name,
          description: q.description,
          sourceEntityId: q.sourceEntityId,
          parameters: q.parametersJson || [],
          joins: q.joinsJson,
          filters: q.filtersJson,
          sorts: q.sortsJson,
          maxRecords: q.maxRecords,
          maxRecordsParam: q.maxRecordsParam ?? null,
          updatedAt: q.updatedAt,
        })),
        rfSites: rfSitesRows,
        deployments: deploymentsRows,
      });
    } catch (err) {
      next(err);
    }
  });

  // Screens CRUD
  app.post('/api/apps/:appId/screens', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const schema = z.object({
        name: z.string().trim().min(1).max(60),
        flowName: z.string().trim().min(1).max(40).default('MainFlow'),
        screenType: z.enum(['dashboard', 'list', 'detail', 'map', 'auth', 'blank']).default('blank'),
        layoutBlock: z.enum(['LayoutTopMenu', 'LayoutSideMenu', 'Blank']).default('LayoutTopMenu'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid screen parameters.' });
        return;
      }

      const [created] = await db
        .insert(tkScreens)
        .values({
          appId,
          flowName: parsed.data.flowName,
          name: parsed.data.name,
          screenType: parsed.data.screenType,
          layoutBlock: parsed.data.layoutBlock,
          variablesJson: [],
          widgetsJson: [],
        })
        .returning();

      res.status(201).json({
        screen: {
          id: created.id,
          appId: created.appId,
          flowName: created.flowName,
          name: created.name,
          screenType: created.screenType,
          layoutBlock: created.layoutBlock,
          variables: created.variablesJson,
          widgets: created.widgetsJson,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/screens/:screenId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const screenId = String(req.params.screenId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const schema = z.object({
        name: z.string().trim().min(1).max(60).optional(),
        layoutBlock: z.enum(['LayoutTopMenu', 'LayoutSideMenu', 'Blank']).optional(),
        variables: z.array(z.any()).optional(),
        widgets: z.array(z.any()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid screen payload.' });
        return;
      }

      const updateObj: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.name !== undefined) updateObj.name = parsed.data.name;
      if (parsed.data.layoutBlock !== undefined) updateObj.layoutBlock = parsed.data.layoutBlock;
      if (parsed.data.variables !== undefined) updateObj.variablesJson = parsed.data.variables;
      if (parsed.data.widgets !== undefined) updateObj.widgetsJson = parsed.data.widgets;

      const [updated] = await db
        .update(tkScreens)
        .set(updateObj)
        .where(and(eq(tkScreens.id, screenId), eq(tkScreens.appId, appId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Screen not found.' });
        return;
      }

      res.json({
        screen: {
          id: updated.id,
          appId: updated.appId,
          flowName: updated.flowName,
          name: updated.name,
          screenType: updated.screenType,
          layoutBlock: updated.layoutBlock,
          variables: updated.variablesJson,
          widgets: updated.widgetsJson,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/apps/:appId/screens/:screenId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const screenId = String(req.params.screenId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      await db
        .delete(tkScreens)
        .where(and(eq(tkScreens.id, screenId), eq(tkScreens.appId, appId)));
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Actions (Client / Server / Process Logic)
  app.post('/api/apps/:appId/actions', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const schema = z.object({
        name: z.string().trim().min(1).max(80),
        scope: z.enum(['client', 'server', 'process', 'fetch_data']).default('client'),
        screenId: z.string().uuid().nullable().optional(),
        description: z.string().max(240).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid action fields.' });
        return;
      }

      const startId = crypto.randomUUID();
      const endId = crypto.randomUUID();
      const defaultParams: ActionParameter[] =
        parsed.data.scope === 'fetch_data'
          ? [
              {
                id: crypto.randomUUID(),
                name: 'DataList',
                direction: 'output',
                dataType: 'RecordList',
                typeSpec: { kind: 'record_list' },
              },
              {
                id: crypto.randomUUID(),
                name: 'TotalCount',
                direction: 'output',
                dataType: 'Integer',
                typeSpec: { kind: 'primitive', primitive: 'Integer' },
                defaultValue: '0',
              },
            ]
          : [];

      const [created] = await db
        .insert(tkActions)
        .values({
          appId,
          screenId: parsed.data.screenId ?? null,
          scope: parsed.data.scope,
          name: parsed.data.name,
          description: parsed.data.description || '',
          isPublic: parsed.data.scope === 'server',
          isFunction: false,
          parametersJson: defaultParams,
          nodesJson: [
            { id: startId, type: 'start', label: 'Start', x: 260, y: 60, config: {} },
            { id: endId, type: 'end', label: 'End', x: 260, y: 280, config: {} },
          ],
          edgesJson: [{ id: crypto.randomUUID(), sourceId: startId, targetId: endId }],
        })
        .returning();

      res.status(201).json({
        action: {
          id: created.id,
          appId: created.appId,
          screenId: created.screenId,
          scope: created.scope,
          name: created.name,
          description: created.description,
          isPublic: created.isPublic,
          isFunction: created.isFunction,
          parameters: created.parametersJson,
          nodes: created.nodesJson,
          edges: created.edgesJson,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/actions/:actionId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const actionId = String(req.params.actionId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const schema = z.object({
        name: z.string().trim().min(1).max(80).optional(),
        description: z.string().max(240).optional(),
        isPublic: z.boolean().optional(),
        isFunction: z.boolean().optional(),
        parameters: z.array(z.any()).optional(),
        nodes: z.array(z.any()).optional(),
        edges: z.array(z.any()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid action payload.' });
        return;
      }

      const updateObj: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.name !== undefined) updateObj.name = parsed.data.name;
      if (parsed.data.description !== undefined) updateObj.description = parsed.data.description;
      if (parsed.data.isPublic !== undefined) updateObj.isPublic = parsed.data.isPublic;
      if (parsed.data.isFunction !== undefined) updateObj.isFunction = parsed.data.isFunction;
      if (parsed.data.parameters !== undefined) updateObj.parametersJson = parsed.data.parameters;
      if (parsed.data.nodes !== undefined) updateObj.nodesJson = parsed.data.nodes;
      if (parsed.data.edges !== undefined) updateObj.edgesJson = parsed.data.edges;

      const [updated] = await db
        .update(tkActions)
        .set(updateObj)
        .where(and(eq(tkActions.id, actionId), eq(tkActions.appId, appId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Action not found.' });
        return;
      }

      res.json({
        action: {
          id: updated.id,
          appId: updated.appId,
          screenId: updated.screenId,
          scope: updated.scope,
          name: updated.name,
          description: updated.description,
          isPublic: updated.isPublic,
          isFunction: updated.isFunction,
          parameters: updated.parametersJson,
          nodes: updated.nodesJson,
          edges: updated.edgesJson,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Execute Server Action / FetchData on PostgreSQL
  async function executeServerActionFlow(
    appId: string,
    action: typeof tkActions.$inferSelect,
    incomingBody: Record<string, unknown>,
    depth = 0
  ): Promise<Record<string, unknown>> {
    if (action.name === 'NewGuid') {
      return { Guid: crypto.randomUUID() };
    }

    if (action.name === 'ComputeClusterCoverage') {
      const sites = await db
        .select()
        .from(tkRfSites)
        .where(eq(tkRfSites.appId, appId));
      const activeSites = sites.filter((s) => s.status === 'Active');
      const meanEirp =
        activeSites.length > 0
          ? activeSites.reduce(
              (acc, s) => acc + (s.txPowerDbm + s.antennaGainDbi - s.cableLossDb),
              0
            ) / activeSites.length
          : 0;
      return {
        ActiveCount: activeSites.length,
        TotalCount: sites.length,
        AvgEirpDbm: Number(meanEirp.toFixed(2)),
        ExecutedAt: new Date().toISOString(),
      };
    }

    if (depth > 4) {
      return { Error: 'Max nested Server Action depth exceeded' };
    }

    const paramsList = (action.parametersJson || []) as ActionParameter[];
    const nodesList = (action.nodesJson || []) as LogicNode[];
    const edgesList = (action.edgesJson || []) as LogicEdge[];
    const vars: Record<string, unknown> = { ...incomingBody };
    for (const p of paramsList) {
      if (!(p.name in vars)) {
        if (p.defaultValue !== undefined && p.defaultValue !== '') {
          vars[p.name] = serverEvalValue(p.defaultValue, vars);
        } else if (
          p.typeSpec?.kind === 'list' ||
          p.typeSpec?.kind === 'record_list' ||
          p.dataType === 'RecordList' ||
          p.dataType === 'List'
        ) {
          vars[p.name] = [];
        } else if (
          p.typeSpec?.kind === 'record' ||
          p.typeSpec?.kind === 'structure' ||
          p.dataType === 'Record' ||
          p.dataType === 'Structure'
        ) {
          vars[p.name] = {};
        }
      }
    }

    const nodeMap = new Map<string, LogicNode>(nodesList.map((n) => [n.id, n]));
    const edgesBySource = new Map<string, LogicEdge[]>();
    for (const ed of edgesList) {
      const arr = edgesBySource.get(ed.sourceId) || [];
      arr.push(ed);
      edgesBySource.set(ed.sourceId, arr);
    }

    let cur = nodesList.find((n) => n.type === 'start');
    let guard = 0;
    while (cur && guard < 40) {
      guard++;
      let branchLabel: string | undefined;
      if (cur.type === 'assign') {
        for (const a of cur.config.assignments || []) {
          if (a.variable) {
            serverSetVarPath(a.variable, serverEvalValue(a.value, vars), vars);
          }
        }
      } else if (cur.type === 'if' || cur.type === 'switch') {
        branchLabel = serverEvalCond(cur.config.condition || '', vars) ? 'True' : 'False';
      } else if (cur.type === 'run_server_action' && cur.config.targetActionId) {
        const [subAction] = await db
          .select()
          .from(tkActions)
          .where(and(eq(tkActions.id, cur.config.targetActionId), eq(tkActions.appId, appId)))
          .limit(1);
        if (subAction) {
          const mappings = cur.config.parameterMappings || {};
          const subPayload: Record<string, unknown> = { ...vars };
          for (const [k, expr] of Object.entries(mappings)) {
            if (expr !== undefined && String(expr).trim() !== '') {
              subPayload[k] = serverEvalValue(expr, vars);
            }
          }
          const subRes = await executeServerActionFlow(appId, subAction, subPayload, depth + 1);
          Object.assign(vars, subRes);
          const prefix = cur.config.targetActionName || cur.label;
          vars[prefix] = subRes;
          for (const [k, v] of Object.entries(subRes)) {
            vars[`${prefix}.${k}`] = v;
          }
        }
      } else if ((cur.type === 'aggregate' || cur.type === 'refresh_data') && cur.config.targetQueryId) {
        const mappings = cur.config.parameterMappings || {};
        const resolvedArgs = Object.fromEntries(
          Object.entries(mappings)
            .filter(([, expr]) => expr !== undefined && String(expr).trim() !== '')
            .map(([k, expr]) => [k, serverEvalValue(expr, vars)])
        );
        const qRun = await runStoredQueryForApp(appId, cur.config.targetQueryId, resolvedArgs);
        if (qRun) {
          const aggObj = {
            List: qRun.rows,
            Count: qRun.rows.length,
            IsEmpty: qRun.rows.length === 0,
            Current: qRun.rows[0] ?? null,
          };
          vars[cur.label] = aggObj;
          vars[`${cur.label}.List`] = qRun.rows;
          vars[`${cur.label}.Count`] = aggObj.Count;
          vars[`${cur.label}.IsEmpty`] = aggObj.IsEmpty;
          vars[`${cur.label}.Current`] = aggObj.Current;
        }
      } else if (cur.type === 'end') {
        break;
      }
      const outgoing = edgesBySource.get(cur.id) || [];
      if (outgoing.length === 0) break;
      const nextEdge = branchLabel
        ? outgoing.find((e) => (e.label || '').toLowerCase() === branchLabel!.toLowerCase()) || outgoing[0]
        : outgoing[0];
      cur = nodeMap.get(nextEdge.targetId);
    }

    const outputs: Record<string, unknown> = {};
    for (const p of paramsList) {
      if (p.direction === 'output') {
        outputs[p.name] = vars[p.name];
      }
    }

    return Object.keys(outputs).length > 0
      ? outputs
      : {
          ExecutedAction: action.name,
          Scope: action.scope,
          Timestamp: new Date().toISOString(),
        };
  }

  app.post('/api/apps/:appId/actions/:actionId/execute', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const actionId = String(req.params.actionId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const [action] = await db
        .select()
        .from(tkActions)
        .where(and(eq(tkActions.id, actionId), eq(tkActions.appId, appId)))
        .limit(1);

      if (!action) {
        res.status(404).json({ error: 'Server Action not found.' });
        return;
      }

      const incomingBody =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const result = await executeServerActionFlow(appId, action, incomingBody);
      res.json({ result });
    } catch (err) {
      next(err);
    }
  });

  // Entities & Records
  app.post('/api/apps/:appId/entities', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(60),
        description: z.string().max(240).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid entity name.' });
        return;
      }
      const cleanName = parsed.data.name.replace(/\s+/g, '');
      const tableName = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');

      const [created] = await db
        .insert(tkEntities)
        .values({
          appId,
          name: cleanName,
          tableName,
          description: parsed.data.description || '',
          diagramX: 160,
          diagramY: 180,
          attributesJson: [
            {
              id: crypto.randomUUID(),
              name: 'Id',
              dataType: 'Identifier',
              isPrimaryKey: true,
              isMandatory: true,
            },
            {
              id: crypto.randomUUID(),
              name: 'Label',
              dataType: 'Text',
              isMandatory: true,
              length: 100,
            },
          ],
        })
        .returning();

      res.status(201).json({
        entity: {
          id: created.id,
          appId: created.appId,
          name: created.name,
          tableName: created.tableName,
          description: created.description,
          diagramX: created.diagramX,
          diagramY: created.diagramY,
          attributes: created.attributesJson,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/entities/:entityId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const entityId = String(req.params.entityId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(60).optional(),
        description: z.string().max(240).optional(),
        diagramX: z.number().optional(),
        diagramY: z.number().optional(),
        attributes: z.array(z.any()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid entity update payload.' });
        return;
      }

      const updateObj: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.name !== undefined) updateObj.name = parsed.data.name;
      if (parsed.data.description !== undefined) updateObj.description = parsed.data.description;
      if (parsed.data.diagramX !== undefined) updateObj.diagramX = Math.round(parsed.data.diagramX);
      if (parsed.data.diagramY !== undefined) updateObj.diagramY = Math.round(parsed.data.diagramY);
      if (parsed.data.attributes !== undefined) updateObj.attributesJson = parsed.data.attributes;

      const [updated] = await db
        .update(tkEntities)
        .set(updateObj)
        .where(and(eq(tkEntities.id, entityId), eq(tkEntities.appId, appId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Entity not found.' });
        return;
      }

      res.json({
        entity: {
          id: updated.id,
          appId: updated.appId,
          name: updated.name,
          tableName: updated.tableName,
          description: updated.description,
          diagramX: updated.diagramX,
          diagramY: updated.diagramY,
          attributes: updated.attributesJson,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Structures CRUD (DTO / Composite Data Abstractions)
  app.post('/api/apps/:appId/structures', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(60),
        description: z.string().max(240).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid structure name.' });
        return;
      }
      const cleanName = parsed.data.name.replace(/\s+/g, '');
      const [created] = await db
        .insert(tkStructures)
        .values({
          appId,
          name: cleanName,
          description: parsed.data.description || '',
          attributesJson: [
            {
              id: crypto.randomUUID(),
              name: 'Value',
              dataType: 'Text',
              typeSpec: { kind: 'primitive', primitive: 'Text' },
              isMandatory: false,
            },
          ],
        })
        .returning();

      res.status(201).json({
        structure: {
          id: created.id,
          appId: created.appId,
          name: created.name,
          description: created.description,
          attributes: created.attributesJson,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/structures/:structureId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const structureId = String(req.params.structureId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(60).optional(),
        description: z.string().max(240).optional(),
        attributes: z.array(z.any()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid structure update.' });
        return;
      }
      const updateObj: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.name !== undefined) updateObj.name = parsed.data.name;
      if (parsed.data.description !== undefined) updateObj.description = parsed.data.description;
      if (parsed.data.attributes !== undefined) updateObj.attributesJson = parsed.data.attributes;

      const [updated] = await db
        .update(tkStructures)
        .set(updateObj)
        .where(and(eq(tkStructures.id, structureId), eq(tkStructures.appId, appId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Structure not found.' });
        return;
      }

      res.json({
        structure: {
          id: updated.id,
          appId: updated.appId,
          name: updated.name,
          description: updated.description,
          attributes: updated.attributesJson,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/apps/:appId/structures/:structureId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const structureId = String(req.params.structureId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      await db
        .delete(tkStructures)
        .where(and(eq(tkStructures.id, structureId), eq(tkStructures.appId, appId)));
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/apps/:appId/entities/:entityId/records', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const entityId = String(req.params.entityId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const [ent] = await db
        .select()
        .from(tkEntities)
        .where(and(eq(tkEntities.id, entityId), eq(tkEntities.appId, appId)))
        .limit(1);
      if (!ent) {
        res.status(404).json({ error: 'Entity not found.' });
        return;
      }

      const data = z.record(z.string(), z.unknown()).safeParse(req.body.data);
      if (!data.success) {
        res.status(400).json({ error: 'Invalid record data.' });
        return;
      }

      const [created] = await db
        .insert(tkEntityRecords)
        .values({
          entityId,
          dataJson: data.data,
          createdBy: req.user!.id,
        })
        .returning();

      res.status(201).json({
        record: {
          id: created.id,
          entityId: created.entityId,
          data: created.dataJson,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put(
    '/api/apps/:appId/entities/:entityId/records/:recordId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const appId = String(req.params.appId);
        const entityId = String(req.params.entityId);
        const recordId = String(req.params.recordId);
        const owned = await requireOwnedApp(appId, req.user!.id);
        if (!owned) {
          res.status(404).json({ error: 'App not found.' });
          return;
        }

        const [ent] = await db
          .select()
          .from(tkEntities)
          .where(and(eq(tkEntities.id, entityId), eq(tkEntities.appId, appId)))
          .limit(1);
        if (!ent) {
          res.status(404).json({ error: 'Entity not found.' });
          return;
        }

        const data = z.record(z.string(), z.unknown()).safeParse(req.body.data);
        if (!data.success) {
          res.status(400).json({ error: 'Invalid record data.' });
          return;
        }

        const [updated] = await db
          .update(tkEntityRecords)
          .set({ dataJson: data.data, updatedAt: new Date() })
          .where(
            and(eq(tkEntityRecords.id, recordId), eq(tkEntityRecords.entityId, entityId))
          )
          .returning();

        if (!updated) {
          res.status(404).json({ error: 'Record not found.' });
          return;
        }

        res.json({
          record: {
            id: updated.id,
            entityId: updated.entityId,
            data: updated.dataJson,
            createdAt: updated.createdAt,
            updatedAt: updated.updatedAt,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/apps/:appId/entities/:entityId/records/:recordId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const appId = String(req.params.appId);
        const entityId = String(req.params.entityId);
        const recordId = String(req.params.recordId);
        const owned = await requireOwnedApp(appId, req.user!.id);
        if (!owned) {
          res.status(404).json({ error: 'App not found.' });
          return;
        }
        await db
          .delete(tkEntityRecords)
          .where(
            and(
              eq(tkEntityRecords.id, recordId),
              eq(tkEntityRecords.entityId, entityId)
            )
          );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  // Queries (Visual Aggregate Builder + Drizzle/SQL Execution)
  app.post('/api/apps/:appId/queries', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(80),
        sourceEntityId: z.string().uuid(),
        description: z.string().max(240).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid query configuration.' });
        return;
      }

      const [created] = await db
        .insert(tkQueries)
        .values({
          appId,
          name: parsed.data.name,
          description: parsed.data.description || '',
          sourceEntityId: parsed.data.sourceEntityId,
          parametersJson: [],
          joinsJson: [],
          filtersJson: [],
          sortsJson: [],
          maxRecords: 50,
          maxRecordsParam: null,
        })
        .returning();

      res.status(201).json({
        query: {
          id: created.id,
          appId: created.appId,
          name: created.name,
          description: created.description,
          sourceEntityId: created.sourceEntityId,
          parameters: created.parametersJson || [],
          joins: created.joinsJson,
          filters: created.filtersJson,
          sorts: created.sortsJson,
          maxRecords: created.maxRecords,
          maxRecordsParam: created.maxRecordsParam ?? null,
          updatedAt: created.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/queries/:queryId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const queryId = String(req.params.queryId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const schema = z.object({
        name: z.string().trim().min(1).max(80).optional(),
        description: z.string().max(240).optional(),
        sourceEntityId: z.string().uuid().optional(),
        parameters: z.array(z.any()).optional(),
        joins: z.array(z.any()).optional(),
        filters: z.array(z.any()).optional(),
        sorts: z.array(z.any()).optional(),
        maxRecords: z.number().int().min(1).max(200).optional(),
        maxRecordsParam: z.string().max(60).nullable().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid query update.' });
        return;
      }

      const updateObj: Record<string, unknown> = { updatedAt: new Date() };
      if (parsed.data.name !== undefined) updateObj.name = parsed.data.name;
      if (parsed.data.description !== undefined) updateObj.description = parsed.data.description;
      if (parsed.data.sourceEntityId !== undefined) updateObj.sourceEntityId = parsed.data.sourceEntityId;
      if (parsed.data.parameters !== undefined) updateObj.parametersJson = parsed.data.parameters;
      if (parsed.data.joins !== undefined) updateObj.joinsJson = parsed.data.joins;
      if (parsed.data.filters !== undefined) updateObj.filtersJson = parsed.data.filters;
      if (parsed.data.sorts !== undefined) updateObj.sortsJson = parsed.data.sorts;
      if (parsed.data.maxRecords !== undefined) updateObj.maxRecords = parsed.data.maxRecords;
      if (parsed.data.maxRecordsParam !== undefined) updateObj.maxRecordsParam = parsed.data.maxRecordsParam;

      const [updated] = await db
        .update(tkQueries)
        .set(updateObj)
        .where(and(eq(tkQueries.id, queryId), eq(tkQueries.appId, appId)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Query not found.' });
        return;
      }

      res.json({
        query: {
          id: updated.id,
          appId: updated.appId,
          name: updated.name,
          description: updated.description,
          sourceEntityId: updated.sourceEntityId,
          parameters: updated.parametersJson || [],
          joins: updated.joinsJson,
          filters: updated.filtersJson,
          sorts: updated.sortsJson,
          maxRecords: updated.maxRecords,
          maxRecordsParam: updated.maxRecordsParam ?? null,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/apps/:appId/queries/:queryId/execute', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const queryId = String(req.params.queryId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }

      const runtimeInput =
        req.body && typeof req.body.params === 'object' && req.body.params !== null
          ? (req.body.params as Record<string, unknown>)
          : {};
      const qRun = await runStoredQueryForApp(appId, queryId, runtimeInput);
      if (!qRun) {
        res.status(404).json({ error: 'Query or source entity not found.' });
        return;
      }

      const { drizzleCode, sqlCode } = buildQueryPreviewCode(
        qRun.query.name,
        qRun.entity.name,
        qRun.entity.tableName,
        qRun.query.parametersJson || [],
        qRun.query.filtersJson,
        qRun.query.sortsJson,
        qRun.query.maxRecords,
        qRun.query.maxRecordsParam,
        qRun.resolvedParams
      );

      res.json({
        rows: qRun.rows,
        count: qRun.rows.length,
        resolvedParams: qRun.resolvedParams,
        drizzleCode,
        sqlCode,
      });
    } catch (err) {
      next(err);
    }
  });

  // RF Sites CRUD (Real PostgreSQL Geospatial & Link-Budget Table)
  app.get('/api/apps/:appId/rf-sites', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const sites = await db
        .select()
        .from(tkRfSites)
        .where(eq(tkRfSites.appId, appId));
      res.json({ rfSites: sites });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/apps/:appId/rf-sites', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const parsed = rfSiteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid RF site parameters.', issues: parsed.error.issues });
        return;
      }
      const [created] = await db
        .insert(tkRfSites)
        .values({
          appId,
          ...parsed.data,
        })
        .returning();
      res.status(201).json({ rfSite: created });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/apps/:appId/rf-sites/:siteId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const siteId = String(req.params.siteId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const parsed = rfSiteSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid RF site update.', issues: parsed.error.issues });
        return;
      }
      const [updated] = await db
        .update(tkRfSites)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(and(eq(tkRfSites.id, siteId), eq(tkRfSites.appId, appId)))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'RF site not found.' });
        return;
      }
      res.json({ rfSite: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/apps/:appId/rf-sites/:siteId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const siteId = String(req.params.siteId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      await db
        .delete(tkRfSites)
        .where(and(eq(tkRfSites.id, siteId), eq(tkRfSites.appId, appId)));
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // 1-Click Publish Route
  app.post('/api/apps/:appId/publish', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const appId = String(req.params.appId);
      const owned = await requireOwnedApp(appId, req.user!.id);
      if (!owned) {
        res.status(404).json({ error: 'App not found.' });
        return;
      }
      const nextVersion = owned.publishedVersion + 1;
      const notes =
        typeof req.body?.notes === 'string' && req.body.notes.trim()
          ? req.body.notes.trim()
          : `Published v${nextVersion} from TanpaKode Studio`;

      const [screensCount, actionsCount, entitiesCount, sitesCount] = await Promise.all([
        db.select({ id: tkScreens.id }).from(tkScreens).where(eq(tkScreens.appId, appId)),
        db.select({ id: tkActions.id }).from(tkActions).where(eq(tkActions.appId, appId)),
        db.select({ id: tkEntities.id }).from(tkEntities).where(eq(tkEntities.appId, appId)),
        db.select({ id: tkRfSites.id }).from(tkRfSites).where(eq(tkRfSites.appId, appId)),
      ]);

      const [updatedApp] = await db
        .update(tkApps)
        .set({
          publishedVersion: nextVersion,
          status: 'Published',
          updatedAt: new Date(),
        })
        .where(eq(tkApps.id, appId))
        .returning();

      const [deployment] = await db
        .insert(tkDeployments)
        .values({
          appId,
          version: nextVersion,
          publishedBy: req.user!.id,
          publishedByName: req.user!.name,
          notes,
          snapshotJson: {
            screens: screensCount.length,
            actions: actionsCount.length,
            entities: entitiesCount.length,
            rfSites: sitesCount.length,
          },
        })
        .returning();

      res.json({ app: updatedApp, deployment });
    } catch (err) {
      next(err);
    }
  });

  // Global API Error Handler
  app.use('/api', (err: Error & { cause?: unknown }, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err.message, err.cause ?? '');
    res.status(500).json({ error: 'Internal server error.' });
  });

  // Vite / Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TanpaKode Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TanpaKode server:', err);
  process.exit(1);
});
