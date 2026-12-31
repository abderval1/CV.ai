import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import dns from 'dns/promises';
import net from 'net';
import dotenv from 'dotenv';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import Stripe from 'stripe';
import mammoth from 'mammoth';
import nodemailer, { type Transporter } from 'nodemailer';
import type { WebSocket } from 'ws';
import firebaseAppletConfig from './firebase-applet-config.json';
import {
  resolveCountryEntry,
  buildCountryMatchHints,
  extractProvinceSearchTerm,
  getCountrySpecificPortals,
  normalizeLocationToken
} from './src/data/worldLocations.ts';
import {
  ALL_SITE_LANGS,
  buildRobotsTxt,
  buildSitemapXml,
  renderRouteSeoHtml,
  getTabFromPathname,
  type SeoJobPostingItem
} from './src/utils/seoManager.ts';
import {
  getSeoHubPageBySlug,
  renderSeoGuidesIndexHtml,
  renderSeoHubArticleHtml
} from './src/data/seoHubPages.ts';
import {
  buildWelcomeEmailTemplate,
  buildPlanActivatedEmailTemplate,
  buildResumeDownloadedEmailTemplate,
  buildLifecycleEmailTemplate,
  buildAdminBroadcastEmailTemplate,
  buildJobAlertDigestEmailTemplate,
  resolveEmailLang as resolveSharedEmailLang,
  type EmailLangCode as SharedEmailLangCode,
  type LifecycleEmailKind,
  type JobDigestPreviewItem
} from './server/emailTemplates.ts';

dotenv.config();

const SERVER_ROOT_DIR = (() => {
  try {
    if (typeof __dirname === 'string' && __dirname) {
      return __dirname;
    }
  } catch {
    // ignore in strict ESM where __dirname is not defined
  }
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // ignore if compiled without import.meta.url
  }
  return process.cwd();
})();

const isProduction = process.env.NODE_ENV === 'production';

// -------------------------------------------------------------
// INTERNAL REAL-TIME ERROR MONITORING (ZERO EXTERNAL KEYS NEEDED)
// -------------------------------------------------------------
interface ServerMonitoringContext {
  route?: string;
  method?: string;
  statusCode?: number;
  source?: string;
  userEmail?: string;
  extra?: Record<string, unknown>;
}

let serverErrorStoreSink: ((entry: Record<string, any>) => void) | null = null;
let processHooksRegistered = false;

function scrubMonitorText(input: unknown, maxLen = 900): string {
  return String(input ?? '')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED]')
    .replace(/sk_(?:live|test)_[0-9A-Za-z]{12,}/g, '[REDACTED]')
    .replace(/rk_(?:live|test)_[0-9A-Za-z]{12,}/g, '[REDACTED]')
    .replace(/(password|secret|token|cookie|authorization)=[^&\s]+/gi, '$1=[REDACTED]')
    .slice(0, maxLen);
}

export async function captureServerException(
  error: unknown,
  context: ServerMonitoringContext = {}
): Promise<void> {
  const errObj = error instanceof Error ? error : new Error(String(error || 'Unknown server error'));
  const errType = scrubMonitorText(errObj.name || 'Error', 60);
  const errMsg = scrubMonitorText(errObj.message || 'Erro interno no servidor', 600);
  const stackStr = scrubMonitorText(errObj.stack || '', 1500);
  const route = scrubMonitorText(context.route || 'unknown', 180);
  const method = scrubMonitorText(context.method || 'SERVER', 16);
  const statusCode = Number(context.statusCode) || 500;
  const source = scrubMonitorText(context.source || 'express_backend', 80);
  const environment = process.env.VERCEL_ENV || process.env.NODE_ENV || 'production';

  console.error(
    JSON.stringify({
      level: 'error',
      tag: 'ERROR_MONITOR',
      timestamp: new Date().toISOString(),
      source,
      environment,
      runtime: process.env.VERCEL || process.env.VERCEL_ENV ? 'vercel-serverless' : 'node-server',
      region: process.env.VERCEL_REGION || 'local',
      method,
      route,
      statusCode,
      errorType: errType,
      message: errMsg,
      stack: stackStr.split('\n').slice(0, 6).join(' | ')
    })
  );

  if (serverErrorStoreSink) {
    try {
      serverErrorStoreSink({
        id: `err_srv_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        timestamp: new Date().toISOString(),
        userEmail: scrubMonitorText(context.userEmail || 'system', 180),
        operationType: `${source}:${method} ${route}`.slice(0, 80),
        errorMessage: scrubMonitorText(
          `${errType}: ${errMsg}${stackStr ? ' | ' + stackStr.split('\n').slice(0, 3).join(' ') : ''}`,
          950
        ),
        modelUsed: 'internal-server-monitor',
        resolved: false
      });
    } catch {
      // never fail inside monitor sink
    }
  }
}

if (!processHooksRegistered && typeof process !== 'undefined') {
  processHooksRegistered = true;
  process.on('unhandledRejection', (reason) => {
    void captureServerException(reason, { source: 'process_unhandled_rejection', statusCode: 500 });
  });
  process.on('uncaughtException', (err) => {
    void captureServerException(err, { source: 'process_uncaught_exception', statusCode: 500 });
  });
}

function parseCliFlag(names: string[]): string | undefined {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    for (const name of names) {
      if (arg === name && i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        return argv[i + 1];
      }
      if (arg.startsWith(`${name}=`)) {
        return arg.slice(name.length + 1);
      }
    }
  }
  return undefined;
}

const cliPortRaw = parseCliFlag(['--port', '-p']);
const cliHostRaw = parseCliFlag(['--host', '-h']);
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;

const PORT = (() => {
  const fromCli = Number(cliPortRaw);
  if (Number.isInteger(fromCli) && fromCli > 0 && fromCli <= 65535) {
    return fromCli;
  }
  // Avoid colliding with the reverse proxy (nginx on NGINX_PORT) when running `npm run dev` in container shells
  if (!isProduction && Number.isInteger(nginxPort) && envPort === nginxPort) {
    return defaultAppPort;
  }
  if (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535) {
    return envPort;
  }
  return defaultAppPort;
})();

const HOST = (cliHostRaw || process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Automatic real-time HTTP 5xx diagnostic capture for every API response
  app.use((req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 500 && !(res as any).__errorCaptured && !req.originalUrl?.includes('/api/error-logs')) {
        void captureServerException(new Error(`HTTP ${res.statusCode} emitted by route ${req.method} ${req.originalUrl}`), {
          route: req.originalUrl || req.path,
          method: req.method,
          statusCode: res.statusCode,
          source: 'express_http_5xx'
        });
      }
    });
    next();
  });

  // Security HTTP headers (iframe-compatible for AI Studio preview, allows Stripe, Firebase Auth, Google Sign-In & GTM)
  const CONTENT_SECURITY_POLICY = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com",
    "form-action 'self' https://checkout.stripe.com https://accounts.google.com https://*.google.com https://*.firebaseapp.com https://*.web.app",
    "script-src 'self' 'unsafe-inline' https://js.stripe.com https://apis.google.com https://www.gstatic.com https://*.gstatic.com https://accounts.google.com https://www.google.com https://*.google.com https://*.firebaseapp.com https://www.googletagmanager.com https://*.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.gstatic.com",
    "font-src 'self' data: https://fonts.gstatic.com https://*.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://r.stripe.com https://m.stripe.network https://*.googleapis.com https://*.gstatic.com https://*.firebaseio.com https://*.firebaseapp.com https://*.web.app wss://*.firebaseio.com https://accounts.google.com https://*.google.com https://*.googleusercontent.com https://www.googletagmanager.com https://*.googletagmanager.com https://*.google-analytics.com https://analytics.google.com",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://accounts.google.com https://*.google.com https://*.firebaseapp.com https://*.web.app https://www.googletagmanager.com",
    "child-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://accounts.google.com https://*.google.com https://*.firebaseapp.com https://*.web.app https://www.googletagmanager.com blob:",
    "worker-src 'self' blob:"
  ].join('; ');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), geolocation=(), payment=(self "https://js.stripe.com" "https://checkout.stripe.com"), usb=()'
    );
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    if (isProduction || req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // CSRF Defense for state-changing /api/* requests authenticated via ambient ce_session cookie
  app.use('/api', (req, res, next) => {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next();
    }
    if (
      req.path === '/stripe/webhook' ||
      req.path === '/jobs/match' ||
      req.path === '/extract-document' ||
      req.path === '/telemetry/event' ||
      req.path === '/auth/sync-firebase'
    ) {
      return next();
    }
    const authHeader = String(req.headers.authorization || '').trim();
    const firebaseHeader = String(req.headers['x-firebase-id-token'] || '').trim();
    const hasExplicitBearer = authHeader.startsWith('Bearer ') && authHeader.length > 10;
    const hasFirebaseHeader = firebaseHeader.length > 10;
    const rawCookie = String(req.headers.cookie || '');
    const usesSessionCookieOnly = !hasExplicitBearer && !hasFirebaseHeader && /\bce_session=/.test(rawCookie);

    if (!usesSessionCookieOnly) {
      return next();
    }

    const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (secFetchSite === 'cross-site') {
      return res.status(403).json({ error: 'Origem da solicitação não autorizada (CSRF).' });
    }
    if (secFetchSite === 'same-origin') {
      return next();
    }

    const allowedHosts = new Set<string>();
    const addHostCandidate = (raw: string | undefined) => {
      if (!raw) return;
      const clean = String(raw).split(',')[0].trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      if (!clean) return;
      const noPort = clean.replace(/:\d+$/, '');
      const noWww = noPort.replace(/^www\./, '');
      allowedHosts.add(clean);
      allowedHosts.add(noPort);
      allowedHosts.add(noWww);
      if (noWww.startsWith('ais-dev-')) {
        allowedHosts.add(noWww.replace(/^ais-dev-/, 'ais-pre-'));
      } else if (noWww.startsWith('ais-pre-')) {
        allowedHosts.add(noWww.replace(/^ais-pre-/, 'ais-dev-'));
      }
    };
    addHostCandidate(req.get('x-forwarded-host'));
    addHostCandidate(req.get('host'));
    addHostCandidate(process.env.APP_URL);
    addHostCandidate(process.env.VERCEL_PROJECT_PRODUCTION_URL);
    addHostCandidate(process.env.VERCEL_URL);

    const originHeader = String(req.headers.origin || '').trim();
    const refererHeader = String(req.headers.referer || '').trim();
    const sourceUrl = originHeader || refererHeader;
    if (sourceUrl) {
      try {
        const parsed = new URL(sourceUrl);
        const sourceHost = parsed.host.toLowerCase();
        const sourceHostname = parsed.hostname.toLowerCase();
        const sourceNoWww = sourceHostname.replace(/^www\./, '');
        if (!allowedHosts.has(sourceHost) && !allowedHosts.has(sourceHostname) && !allowedHosts.has(sourceNoWww)) {
          return res.status(403).json({ error: 'Origem da solicitação não corresponde ao domínio do site.' });
        }
      } catch {
        return res.status(403).json({ error: 'Cabeçalho de origem inválido.' });
      }
    } else if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site') {
      return res.status(403).json({ error: 'Origem da solicitação não autorizada (CSRF).' });
    }
    next();
  });

  // Strict per-endpoint JSON body limits: raw buffer for Stripe webhook signature verification,
  // 14mb allowed on /api/extract-document, 6mb on proof/comprovativo upload endpoints (<2MB binary base64), 2mb default elsewhere.
  const webhookRawParser = express.raw({ type: 'application/json', limit: '2mb' });
  const defaultJsonParser = express.json({ limit: '2mb' });
  const proofUploadJsonParser = express.json({ limit: '6mb' });
  const uploadJsonParser = express.json({ limit: '14mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/stripe/webhook') {
      return webhookRawParser(req, res, next);
    }
    if (req.path === '/api/extract-document') {
      return uploadJsonParser(req, res, next);
    }
    if (
      req.path === '/api/payments/pix/submit' ||
      req.path === '/api/payments/manual/submit' ||
      req.path === '/api/support-chat/messages' ||
      /^\/api\/orders\/[^/]+\/receipt$/.test(req.path)
    ) {
      return proofUploadJsonParser(req, res, next);
    }
    return defaultJsonParser(req, res, next);
  });

  // Recursive sanitizer against prototype pollution keys (__proto__, constructor, prototype) in JSON request bodies
  const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  function stripPrototypePollution(value: any, depth = 0): any {
    if (!value || typeof value !== 'object' || depth > 12) return value;
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        value[i] = stripPrototypePollution(value[i], depth + 1);
      }
      return value;
    }
    if (Buffer.isBuffer(value)) return value;
    for (const key of Object.keys(value)) {
      if (DANGEROUS_PROTO_KEYS.has(key)) {
        delete value[key];
      } else {
        value[key] = stripPrototypePollution(value[key], depth + 1);
      }
    }
    return value;
  }

  // Global per-IP rate limiter for /api/* routes (basic DoS, flooding, and scraping defense)
  const globalApiRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const GLOBAL_API_WINDOW_MS = 60 * 1000;
  const GLOBAL_API_MAX_REQUESTS = 240;

  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path === '/stripe/webhook') {
      return next();
    }
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      stripPrototypePollution(req.body);
    }
    const now = Date.now();
    if (globalApiRateBuckets.size > 10000) {
      for (const [k, v] of globalApiRateBuckets.entries()) {
        if (now > v.resetAt) globalApiRateBuckets.delete(k);
      }
      if (globalApiRateBuckets.size > 10000) globalApiRateBuckets.clear();
    }
    const clientKey = String(req.headers['x-forwarded-for'] || req.ip || req.socket.remoteAddress || 'local')
      .split(',')[0]
      .trim()
      .slice(0, 64);
    const entry = globalApiRateBuckets.get(clientKey);
    if (!entry || now > entry.resetAt) {
      globalApiRateBuckets.set(clientKey, { count: 1, resetAt: now + GLOBAL_API_WINDOW_MS });
      return next();
    }
    entry.count += 1;
    if (entry.count > GLOBAL_API_MAX_REQUESTS) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({
        error: 'Demasiados pedidos num curto período. Por favor, aguarde um minuto antes de tentar novamente.'
      });
    }
    next();
  });

  let publicConfigHydrateFn: ((force?: boolean) => Promise<void>) | null = null;
  app.use('/api', (req, _res, next) => {
    if (req.path === '/health' || req.path === '/public/config' || !publicConfigHydrateFn) {
      return next();
    }
    void publicConfigHydrateFn(false)
      .catch(() => {})
      .finally(() => next());
  });

  // -------------------------------------------------------------
  // SECURITY HELPERS: RATE LIMITING, SSRF GUARD & REDIRECT CHECKS
  // -------------------------------------------------------------
  function getClientIp(req: express.Request): string {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const cfIp = String(req.headers['cf-connecting-ip'] || '').trim();
    const realIp = String(req.headers['x-real-ip'] || '').trim();
    const raw = xff || cfIp || realIp || String(req.ip || req.socket.remoteAddress || 'local');
    const clean = raw.replace(/^::ffff:/i, '').replace(/[^0-9a-fA-F:.,]/g, '').trim();
    return (clean || 'local').slice(0, 64);
  }

  function isPublicRoutableIp(ip: string): boolean {
    const s = String(ip || '').trim().toLowerCase();
    if (!s || s === 'local' || s === 'localhost' || s === '::1' || s === 'desconhecido') return false;
    if (s.startsWith('127.') || s.startsWith('10.') || s.startsWith('192.168.') || s.startsWith('169.254.')) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(s)) return false;
    if (s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80:')) return false;
    return true;
  }

  interface GeoIpResolved {
    country: string;
    countrySource: 'geoip' | 'header' | 'timezone' | 'unknown';
    region: string;
    city: string;
    postal: string;
    latitude?: number;
    longitude?: number;
    timezone: string;
    isp: string;
    org: string;
    asn: string;
  }

  const geoIpCache = new Map<string, { data: GeoIpResolved; expiresAtMs: number }>();
  const geoIpInflight = new Map<string, Promise<GeoIpResolved | null>>();
  const GEOIP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  function cleanGeoStr(val: unknown, maxLen: number): string {
    if (val == null) return '';
    let s = String(val).trim();
    try {
      s = decodeURIComponent(s);
    } catch {
      // keep raw
    }
    return s.replace(/[<>"'`]/g, '').trim().slice(0, maxLen);
  }

  function getCachedIpGeo(ip: string): GeoIpResolved | null {
    const hit = geoIpCache.get(ip);
    if (!hit) return null;
    if (Date.now() > hit.expiresAtMs) {
      geoIpCache.delete(ip);
      return null;
    }
    return hit.data;
  }

  async function lookupIpGeoCached(ip: string): Promise<GeoIpResolved | null> {
    if (!isPublicRoutableIp(ip)) return null;
    const cached = getCachedIpGeo(ip);
    if (cached) return cached;
    const existing = geoIpInflight.get(ip);
    if (existing) return existing;

    const promise = (async (): Promise<GeoIpResolved | null> => {
      // Provider 1: ipwho.is (HTTPS, returns region, city, postal, coords, timezone, isp, org, asn)
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1600);
        const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
          signal: ctrl.signal,
          headers: { Accept: 'application/json' }
        });
        clearTimeout(timer);
        if (r.ok) {
          const j: any = await r.json();
          if (j && j.success !== false && typeof j.country_code === 'string' && /^[A-Z]{2}$/i.test(j.country_code)) {
            const conn = j.connection || {};
            const tzObj = j.timezone || {};
            const parsed: GeoIpResolved = {
              country: j.country_code.toUpperCase(),
              countrySource: 'geoip',
              region: cleanGeoStr(j.region, 80),
              city: cleanGeoStr(j.city, 100),
              postal: cleanGeoStr(j.postal, 32),
              latitude: typeof j.latitude === 'number' && Number.isFinite(j.latitude) ? Number(j.latitude.toFixed(4)) : undefined,
              longitude: typeof j.longitude === 'number' && Number.isFinite(j.longitude) ? Number(j.longitude.toFixed(4)) : undefined,
              timezone: cleanGeoStr(typeof tzObj === 'string' ? tzObj : tzObj?.id, 64),
              isp: cleanGeoStr(conn.isp || j.isp, 120),
              org: cleanGeoStr(conn.org || j.org, 120),
              asn: conn.asn ? cleanGeoStr(`AS${String(conn.asn).replace(/^AS/i, '')}`, 48) : ''
            };
            if (geoIpCache.size > 4000) {
              const firstKey = geoIpCache.keys().next().value;
              if (firstKey) geoIpCache.delete(firstKey);
            }
            geoIpCache.set(ip, { data: parsed, expiresAtMs: Date.now() + GEOIP_CACHE_TTL_MS });
            return parsed;
          }
        }
      } catch {
        // try fallback
      }

      // Provider 2: ip-api.com (server-side fallback)
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1600);
        const r = await fetch(
          `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,regionName,city,zip,lat,lon,timezone,isp,org,as`,
          { signal: ctrl.signal, headers: { Accept: 'application/json' } }
        );
        clearTimeout(timer);
        if (r.ok) {
          const j: any = await r.json();
          if (j && j.status === 'success' && typeof j.countryCode === 'string' && /^[A-Z]{2}$/i.test(j.countryCode)) {
            const asMatch = String(j.as || '').match(/^(AS\d+)/i);
            const parsed: GeoIpResolved = {
              country: j.countryCode.toUpperCase(),
              countrySource: 'geoip',
              region: cleanGeoStr(j.regionName, 80),
              city: cleanGeoStr(j.city, 100),
              postal: cleanGeoStr(j.zip, 32),
              latitude: typeof j.lat === 'number' && Number.isFinite(j.lat) ? Number(j.lat.toFixed(4)) : undefined,
              longitude: typeof j.lon === 'number' && Number.isFinite(j.lon) ? Number(j.lon.toFixed(4)) : undefined,
              timezone: cleanGeoStr(j.timezone, 64),
              isp: cleanGeoStr(j.isp, 120),
              org: cleanGeoStr(j.org, 120),
              asn: cleanGeoStr(asMatch ? asMatch[1] : j.as, 48)
            };
            if (geoIpCache.size > 4000) {
              const firstKey = geoIpCache.keys().next().value;
              if (firstKey) geoIpCache.delete(firstKey);
            }
            geoIpCache.set(ip, { data: parsed, expiresAtMs: Date.now() + GEOIP_CACHE_TTL_MS });
            return parsed;
          }
        }
      } catch {
        // ignore
      }
      return null;
    })().finally(() => {
      geoIpInflight.delete(ip);
    });

    geoIpInflight.set(ip, promise);
    return promise;
  }

  function resolveClientGeo(
    req: express.Request,
    tzCountryHint?: unknown,
    clientTimezone?: unknown,
    ipGeo?: GeoIpResolved | null
  ): GeoIpResolved {
    const headerCountryRaw = String(
      req.headers['x-vercel-ip-country'] ||
        req.headers['cf-ipcountry'] ||
        req.headers['x-appengine-country'] ||
        req.headers['x-geo-country'] ||
        req.headers['x-country-code'] ||
        ''
    )
      .trim()
      .toUpperCase();
    const headerRegion = cleanGeoStr(
      req.headers['x-vercel-ip-country-region'] ||
        req.headers['cf-region'] ||
        req.headers['x-appengine-region'] ||
        '',
      80
    );
    const headerCity = cleanGeoStr(
      req.headers['x-vercel-ip-city'] ||
        req.headers['cf-ipcity'] ||
        req.headers['x-appengine-city'] ||
        '',
      100
    );
    const headerPostal = cleanGeoStr(
      req.headers['x-vercel-ip-postal-code'] || req.headers['cf-postal-code'] || '',
      32
    );
    const headerLatNum = Number(req.headers['x-vercel-ip-latitude'] || req.headers['cf-iplatitude']);
    const headerLonNum = Number(req.headers['x-vercel-ip-longitude'] || req.headers['cf-iplongitude']);
    const headerTz = cleanGeoStr(req.headers['x-vercel-ip-timezone'] || req.headers['cf-timezone'] || clientTimezone || '', 64);

    const hasHeaderCountry = /^[A-Z]{2}$/.test(headerCountryRaw) && !['XX', 'T1', 'ZZ'].includes(headerCountryRaw);
    const hint = String(tzCountryHint || '').trim().toUpperCase();
    const hasHintCountry = /^[A-Z]{2}$/.test(hint) && !['XX', 'T1', 'ZZ'].includes(hint);

    if (ipGeo) {
      return {
        country: ipGeo.country || (hasHeaderCountry ? headerCountryRaw : hasHintCountry ? hint : 'XX'),
        countrySource: ipGeo.country ? 'geoip' : hasHeaderCountry ? 'header' : hasHintCountry ? 'timezone' : 'unknown',
        region: ipGeo.region || headerRegion,
        city: ipGeo.city || headerCity,
        postal: ipGeo.postal || headerPostal,
        latitude: ipGeo.latitude ?? (Number.isFinite(headerLatNum) ? headerLatNum : undefined),
        longitude: ipGeo.longitude ?? (Number.isFinite(headerLonNum) ? headerLonNum : undefined),
        timezone: ipGeo.timezone || headerTz,
        isp: ipGeo.isp,
        org: ipGeo.org,
        asn: ipGeo.asn
      };
    }

    if (hasHeaderCountry) {
      return {
        country: headerCountryRaw,
        countrySource: 'header',
        region: headerRegion,
        city: headerCity,
        postal: headerPostal,
        latitude: Number.isFinite(headerLatNum) ? headerLatNum : undefined,
        longitude: Number.isFinite(headerLonNum) ? headerLonNum : undefined,
        timezone: headerTz,
        isp: '',
        org: '',
        asn: ''
      };
    }

    const SERVER_TZ_HINTS: Record<string, string> = {
      'Africa/Luanda': 'AO',
      'Europe/Lisbon': 'PT',
      'Atlantic/Azores': 'PT',
      'Atlantic/Madeira': 'PT',
      'America/Sao_Paulo': 'BR',
      'America/Fortaleza': 'BR',
      'America/Recife': 'BR',
      'America/Bahia': 'BR',
      'America/Manaus': 'BR',
      'America/Belem': 'BR',
      'Africa/Maputo': 'MZ',
      'Atlantic/Cape_Verde': 'CV',
      'Europe/London': 'GB',
      'Europe/Belfast': 'GB',
      'Europe/Paris': 'FR',
      'Europe/Madrid': 'ES',
      'Europe/Berlin': 'DE',
      'Europe/Rome': 'IT',
      'Europe/Zurich': 'CH',
      'Europe/Brussels': 'BE',
      'Europe/Amsterdam': 'NL',
      'Europe/Dublin': 'IE',
      'Europe/Luxembourg': 'LU',
      'Europe/Vienna': 'AT',
      'Europe/Warsaw': 'PL',
      'Europe/Stockholm': 'SE',
      'Europe/Oslo': 'NO',
      'Europe/Copenhagen': 'DK',
      'Europe/Helsinki': 'FI',
      'America/New_York': 'US',
      'America/Chicago': 'US',
      'America/Denver': 'US',
      'America/Los_Angeles': 'US',
      'America/Phoenix': 'US',
      'America/Detroit': 'US',
      'America/Anchorage': 'US',
      'Pacific/Honolulu': 'US',
      'America/Toronto': 'CA',
      'America/Vancouver': 'CA',
      'America/Montreal': 'CA',
      'America/Edmonton': 'CA',
      'America/Winnipeg': 'CA',
      'America/Halifax': 'CA',
      'America/Regina': 'CA',
      'America/Mexico_City': 'MX',
      'America/Bogota': 'CO',
      'America/Santiago': 'CL',
      'America/Lima': 'PE',
      'Asia/Jerusalem': 'IL',
      'Asia/Tel_Aviv': 'IL',
      'Asia/Taipei': 'TW',
      'Asia/Dubai': 'AE',
      'Asia/Tokyo': 'JP',
      'Asia/Seoul': 'KR',
      'Asia/Singapore': 'SG',
      'Asia/Kolkata': 'IN',
      'Asia/Shanghai': 'CN',
      'Asia/Hong_Kong': 'HK',
      'Asia/Macau': 'MO',
      'Africa/Johannesburg': 'ZA',
      'Africa/Lagos': 'NG',
      'Africa/Nairobi': 'KE',
      'Africa/Cairo': 'EG',
      'Africa/Casablanca': 'MA',
      'Pacific/Auckland': 'NZ'
    };
    const tzName = String(clientTimezone || headerTz || '').trim();
    const tzCountry =
      SERVER_TZ_HINTS[tzName] ||
      (tzName.startsWith('America/Argentina/')
        ? 'AR'
        : tzName.startsWith('Australia/')
        ? 'AU'
        : tzName.startsWith('Canada/')
        ? 'CA'
        : tzName.startsWith('US/') || tzName.startsWith('America/Indiana/')
        ? 'US'
        : '');
    const effectiveHint = hasHintCountry ? hint : tzCountry;

    if (effectiveHint) {
      return {
        country: effectiveHint,
        countrySource: 'timezone',
        region: headerRegion,
        city: headerCity,
        postal: headerPostal,
        latitude: Number.isFinite(headerLatNum) ? headerLatNum : undefined,
        longitude: Number.isFinite(headerLonNum) ? headerLonNum : undefined,
        timezone: headerTz,
        isp: '',
        org: '',
        asn: ''
      };
    }

    return {
      country: 'XX',
      countrySource: 'unknown',
      region: headerRegion,
      city: headerCity,
      postal: headerPostal,
      latitude: Number.isFinite(headerLatNum) ? headerLatNum : undefined,
      longitude: Number.isFinite(headerLonNum) ? headerLonNum : undefined,
      timezone: headerTz,
      isp: '',
      org: '',
      asn: ''
    };
  }

  function classifyTrafficSource(referrerRaw?: unknown, utmSourceRaw?: unknown): string {
    const utm = String(utmSourceRaw || '').trim().toLowerCase().replace(/[^a-z0-9_.\-]/g, '').slice(0, 40);
    if (utm) return `utm:${utm}`;
    const ref = String(referrerRaw || '').trim().toLowerCase();
    if (!ref) return 'Direto';
    try {
      const host = new URL(ref).hostname.replace(/^www\./, '');
      if (!host) return 'Direto';
      if (host.includes('google.')) return 'Google';
      if (host.includes('bing.')) return 'Bing';
      if (host.includes('youtube.') || host === 'youtu.be') return 'YouTube';
      if (host.includes('instagram.') || host === 'l.instagram.com') return 'Instagram';
      if (host.includes('facebook.') || host === 'fb.com' || host === 'l.facebook.com' || host === 'm.facebook.com') return 'Facebook';
      if (host.includes('whatsapp.') || host === 'wa.me') return 'WhatsApp';
      if (host.includes('linkedin.') || host === 'lnkd.in') return 'LinkedIn';
      if (host.includes('tiktok.')) return 'TikTok';
      if (host.includes('t.me') || host.includes('telegram.')) return 'Telegram';
      if (host.includes('twitter.') || host === 'x.com' || host === 't.co') return 'X / Twitter';
      if (host.includes('chatgpt.') || host.includes('openai.') || host.includes('perplexity.')) return 'IA Search';
      return host.slice(0, 40);
    } catch {
      return 'Direto';
    }
  }

  function createRateLimiter(maxRequests: number, windowMs: number) {
    const store = new Map<string, { count: number; resetAt: number }>();
    return (req: express.Request): boolean => {
      const now = Date.now();
      if (store.size > 5000) {
        for (const [k, v] of store.entries()) {
          if (now > v.resetAt) store.delete(k);
        }
        if (store.size > 5000) store.clear();
      }
      const ip = getClientIp(req);
      const cur = store.get(ip);
      if (!cur || now > cur.resetAt) {
        store.set(ip, { count: 1, resetAt: now + windowMs });
        return true;
      }
      cur.count += 1;
      return cur.count <= maxRequests;
    };
  }

  const checkAiRateLimit = createRateLimiter(35, 60_000);
  const checkUploadRateLimit = createRateLimiter(15, 60_000);
  const checkOcrRateLimit = createRateLimiter(12, 60 * 60 * 1000);
  const checkProxyRateLimit = createRateLimiter(45, 60_000);
  const checkPaymentRateLimit = createRateLimiter(25, 60_000);
  const checkVerifySessionRateLimit = createRateLimiter(60, 60_000);
  const checkTelemetryRateLimit = createRateLimiter(180, 60_000);
  const checkJobsRateLimit = createRateLimiter(30, 60_000);

  function aiRateLimitMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
    if (!checkAiRateLimit(req)) {
      return res.status(429).json({
        error: 'Demasiados pedidos de IA em pouco tempo. Aguarde um minuto antes de tentar novamente.',
        fallback: true
      });
    }
    next();
  }

  function isPrivateOrReservedIpv4(ipv4: string): boolean {
    const parts = ipv4.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // Link-local / Cloud Metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true; // Multicast & Reserved
    return false;
  }

  function isPrivateOrReservedIp(ip: string): boolean {
    const clean = ip.trim().toLowerCase().split('%')[0];
    if (!clean) return true;
    if (net.isIPv4(clean)) return isPrivateOrReservedIpv4(clean);
    if (!net.isIPv6(clean)) return true;
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
      return true;
    }
    // Block link-local (fe80::/10), ULA (fc00::/7), multicast (ff00::/8)
    const firstWordHex = clean.split(':')[0] || '0';
    const firstWord = parseInt(firstWordHex, 16);
    if (Number.isNaN(firstWord)) return true;
    if ((firstWord & 0xfe00) === 0xfc00) return true; // fc00::/7
    if ((firstWord & 0xffc0) === 0xfe80) return true; // fe80::/10
    if ((firstWord & 0xff00) === 0xff00) return true; // ff00::/8
    return false;
  }

  async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error('URL inválida');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Protocolo não permitido');
    }
    if (parsed.username || parsed.password) {
      throw new Error('Credenciais na URL não permitidas');
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Destino interno bloqueado');
    }
    if (net.isIP(host)) {
      if (isPrivateOrReservedIp(host)) {
        throw new Error('Endereço IP privado ou reservado bloqueado');
      }
      return parsed;
    }
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved || resolved.length === 0) {
      throw new Error('Falha ao resolver domínio externo');
    }
    for (const entry of resolved) {
      if (isPrivateOrReservedIp(entry.address)) {
        throw new Error('Endereço IP interno resolvido bloqueado');
      }
    }
    return parsed;
  }

  function stripBinaryFromCvData(cvData: any): any {
    if (!cvData || typeof cvData !== 'object') return cvData;
    const copy = { ...cvData };
    if (copy.personalDetails && typeof copy.personalDetails === 'object') {
      const { photoUrl: _omitPhoto, ...restPersonal } = copy.personalDetails;
      copy.personalDetails = restPersonal;
    }
    return copy;
  }

  function isOversizedJsonPayload(value: unknown, maxBytes = 90_000): boolean {
    try {
      const serialized = JSON.stringify(value);
      return typeof serialized === 'string' && Buffer.byteLength(serialized, 'utf8') > maxBytes;
    } catch {
      return true;
    }
  }

  async function readBoundedResponseText(resp: Response, maxBytes = 1_048_576): Promise<string> {
    if (!resp.body) {
      const txt = await resp.text();
      return txt.slice(0, maxBytes);
    }
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const remaining = maxBytes - total;
          if (remaining <= 0) break;
          if (value.byteLength > remaining) {
            chunks.push(value.subarray(0, remaining));
            total += remaining;
            break;
          }
          chunks.push(value);
          total += value.byteLength;
        }
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel errors
      }
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  function resolveSafeAppRedirectUrl(req: express.Request, candidate?: string): string {
    const rawForwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const hostHeader = rawForwardedHost || req.get('host') || '';
    const rawProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(hostHeader);
    const proto =
      rawProto === 'https' || req.secure || (isVercelEnv && !isLocalHost)
        ? 'https'
        : rawProto === 'http' || isLocalHost
        ? 'http'
        : req.protocol || 'http';

    const rawAppUrl = String(process.env.APP_URL || '').trim().replace(/^["']|["']$/g, '');
    let validEnvAppOrigin = '';
    if (/^https?:\/\//i.test(rawAppUrl)) {
      try {
        validEnvAppOrigin = new URL(rawAppUrl).origin;
      } catch {
        validEnvAppOrigin = '';
      }
    }

    const requestOrigin = hostHeader ? `${proto}://${hostHeader}` : '';
    const vercelProdHost = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '')
      .trim()
      .replace(/^https?:\/\//i, '');
    const vercelProdOrigin = vercelProdHost ? `https://${vercelProdHost}` : '';

    const fallbackOrigin = requestOrigin || validEnvAppOrigin || vercelProdOrigin || `http://localhost:${PORT}`;
    if (!candidate || typeof candidate !== 'string') return fallbackOrigin;

    try {
      const target = new URL(candidate);
      if (target.protocol !== 'http:' && target.protocol !== 'https:') return fallbackOrigin;
      const allowedOrigins = new Set<string>();
      if (validEnvAppOrigin) allowedOrigins.add(validEnvAppOrigin);
      if (vercelProdOrigin) allowedOrigins.add(vercelProdOrigin);
      if (hostHeader) {
        allowedOrigins.add(`https://${hostHeader}`);
        allowedOrigins.add(`http://${hostHeader}`);
      }
      if (req.get('host')) {
        const directHost = String(req.get('host')).trim();
        allowedOrigins.add(`https://${directHost}`);
        allowedOrigins.add(`http://${directHost}`);
      }
      if (req.headers.origin) {
        try {
          const reqOrig = new URL(String(req.headers.origin));
          if (
            reqOrig.host === hostHeader ||
            reqOrig.host === vercelProdHost ||
            reqOrig.hostname.endsWith('.run.app') ||
            reqOrig.hostname.endsWith('.vercel.app') ||
            reqOrig.hostname === 'localhost'
          ) {
            allowedOrigins.add(reqOrig.origin);
          }
        } catch { /* ignore */ }
      }
      if (
        allowedOrigins.has(target.origin) ||
        (target.protocol === 'https:' &&
          (target.host === hostHeader ||
            target.hostname.endsWith('.run.app') ||
            target.hostname.endsWith('.vercel.app')))
      ) {
        const cleanPath = target.pathname && target.pathname !== '//' ? target.pathname : '/';
        return `${target.origin}${cleanPath}`;
      }
      return fallbackOrigin;
    } catch {
      return fallbackOrigin;
    }
  }

  function sanitizeTelemetryText(input: unknown, maxLen = 1000): string {
    return String(input || '')
      .replace(/Bearer\s+[A-Za-z0-9\-_.~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(/sk_(live|test)_[A-Za-z0-9]+/gi, '[STRIPE_KEY_REDACTED]')
      .replace(/rk_(live|test)_[A-Za-z0-9]+/gi, '[STRIPE_KEY_REDACTED]')
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[API_KEY_REDACTED]')
      .slice(0, maxLen);
  }

  function sanitizeAiErrorMessage(err: any, fallbackMsg: string): string {
    const raw = sanitizeTelemetryText(err?.message || '', 300);
    if (!raw) return fallbackMsg;
    if (/api[_-]?key|credential|token|secret|permission|quota|429|resource_exhausted/i.test(raw)) {
      return fallbackMsg;
    }
    return raw;
  }

  type TelemetryDeviceType = 'mobile' | 'desktop' | 'tablet';

  interface TelemetryFunnelSteps {
    home: number;
    rawImport: number;
    step1Personal: number;
    step2Experience: number;
    step3Education: number;
    step4Finish: number;
    completed: number;
    wordExported: number;
    pdfExported: number;
    authOpened: number;
    checkoutOpened: number;
  }

  interface TelemetryUxFeedbackItem {
    id: string;
    rating: number;
    category: string;
    comment: string;
    device: TelemetryDeviceType;
    stage: string;
    createdAt: string;
    userType: 'visitor' | 'free' | 'paid';
  }

  interface TelemetryCountryStat {
    code: string;
    visits: number;
    uniqueVisitors: number;
    guests: number;
    registered: number;
    checkouts: number;
    exports: number;
    lastVisitAt: string;
    topCity?: string;
  }

  interface TelemetryClickAggregate {
    count: number;
    category: string;
    label: string;
    lastClickedAt: string;
  }

  interface TelemetryClickEvent {
    id: string;
    timestamp: string;
    sessionId: string;
    visitorId: string;
    userType: 'guest' | 'free' | 'paid' | 'admin';
    userEmail?: string;
    ip: string;
    country: string;
    city?: string;
    target: string;
    category: string;
    page: string;
    label: string;
  }

  interface TelemetryTimeBucket {
    visits: number;
    clicks: number;
    guests: number;
    registered: number;
    checkouts?: number;
    exports?: number;
  }

  interface BlockedUploadAttempt {
    id: string;
    timestamp: string;
    ip: string;
    country: string;
    reason: string;
    mimeType: string;
    fileName?: string;
  }

  interface TelemetrySessionSummary {
    sessionId: string;
    visitorId: string;
    userType?: 'guest' | 'free' | 'paid' | 'admin';
    userEmail?: string;
    userName?: string;
    ip?: string;
    country?: string;
    countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown';
    region?: string;
    city?: string;
    postal?: string;
    latitude?: number;
    longitude?: number;
    timezone?: string;
    isp?: string;
    org?: string;
    asn?: string;
    connectionType?: string;
    screenResolution?: string;
    language?: string;
    source?: string;
    referrer?: string;
    utmCampaign?: string;
    device: TelemetryDeviceType;
    os: string;
    browser: string;
    startedAt: string;
    lastActiveAt: string;
    lastStage: string;
    currentPage?: string;
    lastAction?: string;
    stagesReached?: string[];
    pageViewsCount?: number;
    clicksCount?: number;
    recentClicks?: string[];
    registered: boolean;
    startedCv: boolean;
    completedCv: boolean;
    exportedWord: boolean;
    exportedPdf: boolean;
    openedCheckout?: boolean;
    abandoned: boolean;
    dropOffReason?: string;
    durationSec: number;
    isOnline?: boolean;
  }

  interface ServerTelemetryData {
    resumesStartedCount: number;
    resumesCompletedCount: number;
    resumesAbandonedCount: number;
    checkoutOpenedCount: number;
    wordExportsCount: number;
    pdfExportsCount: number;
    siteVisitsCount: number;
    uniqueVisitorsCount: number;
    guestSessionsCount?: number;
    registeredSessionsCount?: number;
    totalClicksCount?: number;
    aiCallsCount: number;
    todayAiCallsDate?: string;
    todayAiCallsCount?: number;
    estimatedTokensUsed: number;
    templateSelections: Record<string, number>;
    languageSelections: Record<string, number>;
    devices: {
      mobile: number;
      desktop: number;
      tablet: number;
    };
    operatingSystems: Record<string, number>;
    browsers: Record<string, number>;
    countries?: Record<string, TelemetryCountryStat>;
    topRegions?: Record<string, number>;
    topCities?: Record<string, number>;
    topIsps?: Record<string, number>;
    connectionTypes?: Record<string, number>;
    trafficSources?: Record<string, number>;
    utmCampaigns?: Record<string, number>;
    pageViews?: Record<string, number>;
    clickEvents?: Record<string, TelemetryClickAggregate>;
    recentClicks?: TelemetryClickEvent[];
    hourlyTraffic?: Record<string, TelemetryTimeBucket>;
    dailyTraffic?: Record<string, TelemetryTimeBucket>;
    blockedMaliciousUploads?: number;
    recentBlockedUploads?: BlockedUploadAttempt[];
    funnelSteps: TelemetryFunnelSteps;
    dropOffReasons: Record<string, number>;
    sessionDurationsSec: {
      totalSec: number;
      count: number;
    };
    uxFeedback: {
      totalRatings: number;
      sumRatings: number;
      ratingDistribution: Record<string, number>;
      positiveCount: number;
      negativeCount: number;
      recentComments: TelemetryUxFeedbackItem[];
    };
    recentSessions: TelemetrySessionSummary[];
    featureUsage: {
      aiTailor: number;
      atsRadar: number;
      coverLetter: number;
      interviewSim: number;
      rawImport: number;
    };
    lastUpdated: string;
  }

  const ONLINE_WINDOW_MS = 3 * 60 * 1000;
  const activeVisitorsMap = new Map<string, TelemetrySessionSummary & { lastSeenMs: number }>();

  function buildLivePresenceSnapshot() {
    const nowMs = Date.now();
    for (const [sid, entry] of activeVisitorsMap.entries()) {
      if (nowMs - entry.lastSeenMs > ONLINE_WINDOW_MS) {
        activeVisitorsMap.delete(sid);
      }
    }
    const activeVisitors = Array.from(activeVisitorsMap.values())
      .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
      .slice(0, 100)
      .map(({ lastSeenMs: _ignored, ...rest }) => ({ ...rest, isOnline: true }));
    let onlineGuests = 0;
    let onlineFree = 0;
    let onlinePaid = 0;
    let onlineAdmins = 0;
    const onlineByCountry: Record<string, number> = {};
    const onlineByPage: Record<string, number> = {};
    for (const v of activeVisitors) {
      if (v.userType === 'admin') onlineAdmins += 1;
      else if (v.userType === 'paid') onlinePaid += 1;
      else if ((v.userType === 'free' || v.registered) && v.userEmail) onlineFree += 1;
      else onlineGuests += 1;
      const cc = v.country && v.country !== 'XX' ? v.country : 'XX';
      onlineByCountry[cc] = (onlineByCountry[cc] || 0) + 1;
      const pg = v.currentPage || v.lastStage || 'home';
      onlineByPage[pg] = (onlineByPage[pg] || 0) + 1;
    }
    return {
      onlineNow: activeVisitors.length,
      onlineGuests,
      onlineFree,
      onlinePaid,
      onlineAdmins,
      onlineByCountry,
      onlineByPage,
      activeVisitors,
      updatedAt: new Date(nowMs).toISOString()
    };
  }

  function createEmptyTelemetry(): ServerTelemetryData {
    return {
      resumesStartedCount: 0,
      resumesCompletedCount: 0,
      resumesAbandonedCount: 0,
      checkoutOpenedCount: 0,
      wordExportsCount: 0,
      pdfExportsCount: 0,
      siteVisitsCount: 0,
      uniqueVisitorsCount: 0,
      guestSessionsCount: 0,
      registeredSessionsCount: 0,
      totalClicksCount: 0,
      aiCallsCount: 0,
      todayAiCallsDate: new Date().toISOString().slice(0, 10),
      todayAiCallsCount: 0,
      estimatedTokensUsed: 0,
      templateSelections: {},
      languageSelections: {},
      devices: {
        mobile: 0,
        desktop: 0,
        tablet: 0
      },
      operatingSystems: {},
      browsers: {},
      countries: {},
      topCities: {},
      trafficSources: {},
      utmCampaigns: {},
      pageViews: {},
      clickEvents: {},
      recentClicks: [],
      hourlyTraffic: {},
      dailyTraffic: {},
      blockedMaliciousUploads: 0,
      recentBlockedUploads: [],
      funnelSteps: {
        home: 0,
        rawImport: 0,
        step1Personal: 0,
        step2Experience: 0,
        step3Education: 0,
        step4Finish: 0,
        completed: 0,
        wordExported: 0,
        pdfExported: 0,
        authOpened: 0,
        checkoutOpened: 0
      },
      dropOffReasons: {},
      sessionDurationsSec: {
        totalSec: 0,
        count: 0
      },
      uxFeedback: {
        totalRatings: 0,
        sumRatings: 0,
        ratingDistribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
        positiveCount: 0,
        negativeCount: 0,
        recentComments: []
      },
      recentSessions: [],
      featureUsage: {
        aiTailor: 0,
        atsRadar: 0,
        coverLetter: 0,
        interviewSim: 0,
        rawImport: 0
      },
      lastUpdated: new Date().toISOString()
    };
  }

  function ensureServerTelemetry(): ServerTelemetryData {
    const empty = createEmptyTelemetry();
    if (!authStore.telemetry || typeof authStore.telemetry !== 'object') {
      authStore.telemetry = empty;
    }
    const t = authStore.telemetry as ServerTelemetryData;
    t.resumesStartedCount = Number(t.resumesStartedCount) || 0;
    t.resumesCompletedCount = Number(t.resumesCompletedCount) || 0;
    t.resumesAbandonedCount = Number(t.resumesAbandonedCount) || 0;
    t.checkoutOpenedCount = Number(t.checkoutOpenedCount) || 0;
    t.wordExportsCount = Number(t.wordExportsCount) || 0;
    t.pdfExportsCount = Number(t.pdfExportsCount) || 0;
    t.siteVisitsCount = Number(t.siteVisitsCount) || 0;
    t.uniqueVisitorsCount = Number(t.uniqueVisitorsCount) || 0;
    t.guestSessionsCount = Number(t.guestSessionsCount) || 0;
    t.registeredSessionsCount = Number(t.registeredSessionsCount) || 0;
    t.totalClicksCount = Number(t.totalClicksCount) || 0;
    t.blockedMaliciousUploads = Number(t.blockedMaliciousUploads) || 0;
    t.aiCallsCount = Number(t.aiCallsCount) || 0;
    t.estimatedTokensUsed = Number(t.estimatedTokensUsed) || 0;
    if (!t.templateSelections || typeof t.templateSelections !== 'object') t.templateSelections = {};
    if (!t.languageSelections || typeof t.languageSelections !== 'object') t.languageSelections = {};
    if (!t.devices || typeof t.devices !== 'object') t.devices = { ...empty.devices };
    t.devices.mobile = Number(t.devices.mobile) || 0;
    t.devices.desktop = Number(t.devices.desktop) || 0;
    t.devices.tablet = Number(t.devices.tablet) || 0;
    if (!t.operatingSystems || typeof t.operatingSystems !== 'object') t.operatingSystems = {};
    if (!t.browsers || typeof t.browsers !== 'object') t.browsers = {};
    if (!t.countries || typeof t.countries !== 'object') t.countries = {};
    if (!t.topCities || typeof t.topCities !== 'object') t.topCities = {};
    if (!t.trafficSources || typeof t.trafficSources !== 'object') t.trafficSources = {};
    if (!t.utmCampaigns || typeof t.utmCampaigns !== 'object') t.utmCampaigns = {};
    if (!t.pageViews || typeof t.pageViews !== 'object') t.pageViews = {};
    if (!t.clickEvents || typeof t.clickEvents !== 'object') t.clickEvents = {};
    if (!Array.isArray(t.recentClicks)) t.recentClicks = [];
    if (!t.hourlyTraffic || typeof t.hourlyTraffic !== 'object') t.hourlyTraffic = {};
    if (!t.dailyTraffic || typeof t.dailyTraffic !== 'object') t.dailyTraffic = {};
    if (!Array.isArray(t.recentBlockedUploads)) t.recentBlockedUploads = [];
    if (!t.funnelSteps || typeof t.funnelSteps !== 'object') {
      t.funnelSteps = { ...empty.funnelSteps };
    } else {
      t.funnelSteps = { ...empty.funnelSteps, ...t.funnelSteps };
    }
    if (!t.dropOffReasons || typeof t.dropOffReasons !== 'object') t.dropOffReasons = {};
    if (!t.sessionDurationsSec || typeof t.sessionDurationsSec !== 'object') {
      t.sessionDurationsSec = { ...empty.sessionDurationsSec };
    }
    if (!t.uxFeedback || typeof t.uxFeedback !== 'object') {
      t.uxFeedback = { ...empty.uxFeedback };
    } else {
      t.uxFeedback = {
        ...empty.uxFeedback,
        ...t.uxFeedback,
        ratingDistribution: {
          ...empty.uxFeedback.ratingDistribution,
          ...(t.uxFeedback.ratingDistribution || {})
        },
        recentComments: Array.isArray(t.uxFeedback.recentComments) ? t.uxFeedback.recentComments : []
      };
    }
    if (!Array.isArray(t.recentSessions)) t.recentSessions = [];
    if (!t.featureUsage || typeof t.featureUsage !== 'object') {
      t.featureUsage = { ...empty.featureUsage };
    } else {
      t.featureUsage = { ...empty.featureUsage, ...t.featureUsage };
    }
    const todayYmd = new Date().toISOString().slice(0, 10);
    if (t.todayAiCallsDate !== todayYmd) {
      t.todayAiCallsDate = todayYmd;
      t.todayAiCallsCount = 0;
    }
    return t;
  }

  function buildTelemetrySnapshotWithPresence() {
    const tel = ensureServerTelemetry();
    const livePresence = buildLivePresenceSnapshot();
    const enrichedSessions = tel.recentSessions.map((s) => ({
      ...s,
      isOnline: activeVisitorsMap.has(s.sessionId)
    }));
    return {
      ...tel,
      recentSessions: enrichedSessions,
      livePresence
    };
  }

  function recordBlockedUploadAttempt(
    req: express.Request | null,
    info: { reason: string; mimeType: string; fileName?: string }
  ) {
    try {
      const tel = ensureServerTelemetry();
      const ip = req ? getClientIp(req) : 'unknown';
      const geo = req ? resolveClientGeo(req) : { country: 'XX', countrySource: 'unknown' as const, city: '' };
      const nowIso = new Date().toISOString();
      tel.blockedMaliciousUploads = (tel.blockedMaliciousUploads || 0) + 1;
      tel.recentBlockedUploads = [
        {
          id: `blk_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          timestamp: nowIso,
          ip,
          country: geo.country,
          reason: String(info.reason || 'Ficheiro suspeito bloqueado').slice(0, 200),
          mimeType: String(info.mimeType || 'unknown').slice(0, 60),
          fileName: info.fileName ? String(info.fileName).slice(0, 100) : undefined
        },
        ...(tel.recentBlockedUploads || [])
      ].slice(0, 25);
      tel.lastUpdated = nowIso;
      persistAuthStore();
      if (req) {
        appendServerAuditLog(req, {
          actorUserId: 'upload_guard',
          actorEmail: 'anonymous',
          actorRole: 'anonymous',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: 'proof_upload_scanner',
          details: `Comprovativo suspeito bloqueado pelo antivírus: ${info.reason} (${info.mimeType}, país=${geo.country}).`,
          metadata: {
            mimeType: String(info.mimeType || '').slice(0, 40),
            country: geo.country,
            fileName: String(info.fileName || '').slice(0, 60)
          }
        });
      }
    } catch {
      // non-blocking
    }
  }

  function parseUserAgentFallback(uaRaw: string): { device: TelemetryDeviceType; os: string; browser: string } {
    const ua = String(uaRaw || '');
    const isTablet = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua);
    const isMobile = !isTablet && /Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const device: TelemetryDeviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';
    let os = 'Outro';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    let browser = 'Outro';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
    else if (/Chrome\//i.test(ua) && !/Chromium|Edg\//i.test(ua)) browser = 'Chrome';
    else if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) browser = 'Safari';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    return { device, os, browser };
  }

  function mapStageToAutoDropReason(stageRaw: string): string {
    const stage = String(stageRaw || '').trim();
    if (stage === 'auth_abandoned' || stage === 'authOpened') return 'drop_auth_gate';
    if (stage === 'pricing_abandoned' || stage === 'checkoutOpened') return 'drop_pricing_paywall';
    if (stage === 'rawImport') return 'drop_raw_import';
    if (stage === 'step1Personal') return 'drop_step1_personal';
    if (stage === 'step2Experience') return 'drop_step2_experience';
    if (stage === 'step3Education') return 'drop_step3_education';
    if (stage === 'step4Finish') return 'drop_step4_finish';
    return 'drop_home_before_start';
  }

  function touchTimeBuckets(tel: ServerTelemetryData, kind: 'visit' | 'click' | 'checkout' | 'export', isRegistered: boolean) {
    const now = new Date();
    const hourKey = now.toISOString().slice(0, 13); // YYYY-MM-DDTHH
    const dayKey = now.toISOString().slice(0, 10); // YYYY-MM-DD
    if (!tel.hourlyTraffic) tel.hourlyTraffic = {};
    if (!tel.dailyTraffic) tel.dailyTraffic = {};
    const h = tel.hourlyTraffic[hourKey] || { visits: 0, clicks: 0, guests: 0, registered: 0, checkouts: 0, exports: 0 };
    const d = tel.dailyTraffic[dayKey] || { visits: 0, clicks: 0, guests: 0, registered: 0, checkouts: 0, exports: 0 };
    if (kind === 'visit') {
      h.visits += 1;
      d.visits += 1;
      if (isRegistered) {
        h.registered += 1;
        d.registered += 1;
      } else {
        h.guests += 1;
        d.guests += 1;
      }
    } else if (kind === 'click') {
      h.clicks += 1;
      d.clicks += 1;
    } else if (kind === 'checkout') {
      h.checkouts = (h.checkouts || 0) + 1;
      d.checkouts = (d.checkouts || 0) + 1;
    } else if (kind === 'export') {
      h.exports = (h.exports || 0) + 1;
      d.exports = (d.exports || 0) + 1;
    }
    tel.hourlyTraffic[hourKey] = h;
    tel.dailyTraffic[dayKey] = d;
    // Prune older buckets to keep authStore compact
    const hourKeys = Object.keys(tel.hourlyTraffic).sort();
    if (hourKeys.length > 48) {
      for (const old of hourKeys.slice(0, hourKeys.length - 48)) delete tel.hourlyTraffic[old];
    }
    const dayKeys = Object.keys(tel.dailyTraffic).sort();
    if (dayKeys.length > 35) {
      for (const old of dayKeys.slice(0, dayKeys.length - 35)) delete tel.dailyTraffic[old];
    }
  }

  function touchCountryStat(
    tel: ServerTelemetryData,
    countryCode: string | undefined,
    city: string | undefined,
    visitorId: string | undefined,
    kind: 'visit' | 'registered' | 'checkout' | 'export',
    isGuest: boolean
  ) {
    const code = countryCode && /^[A-Z]{2}$/.test(countryCode) ? countryCode : 'XX';
    if (!tel.countries) tel.countries = {};
    const nowIso = new Date().toISOString();
    const cur = tel.countries[code] || {
      code,
      visits: 0,
      uniqueVisitors: 0,
      guests: 0,
      registered: 0,
      checkouts: 0,
      exports: 0,
      lastVisitAt: nowIso
    };
    cur.lastVisitAt = nowIso;
    if (kind === 'visit') {
      cur.visits += 1;
      if (isGuest) cur.guests += 1;
      else cur.registered += 1;
      if (visitorId) {
        if (!authStore.telemetryCountryVisitors) authStore.telemetryCountryVisitors = {};
        const arr = authStore.telemetryCountryVisitors[code] || [];
        if (!arr.includes(visitorId)) {
          cur.uniqueVisitors += 1;
          arr.push(visitorId);
          authStore.telemetryCountryVisitors[code] = arr.slice(-1500);
        }
      }
      if (city) {
        if (!tel.topCities) tel.topCities = {};
        const cityKey = `${city}, ${code}`;
        tel.topCities[cityKey] = (tel.topCities[cityKey] || 0) + 1;
        cur.topCity = city;
      }
    } else if (kind === 'registered') {
      cur.registered += 1;
    } else if (kind === 'checkout') {
      cur.checkouts += 1;
    } else if (kind === 'export') {
      cur.exports += 1;
    }
    tel.countries[code] = cur;
  }

  function upsertTelemetrySession(
    tel: ServerTelemetryData,
    sessionIdRaw: string,
    defaults: Partial<TelemetrySessionSummary>
  ): TelemetrySessionSummary {
    const sid = String(sessionIdRaw || '').trim().slice(0, 80);
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    let idx = tel.recentSessions.findIndex((s) => s.sessionId === sid);
    let session: TelemetrySessionSummary;
    if (idx === -1) {
      session = {
        sessionId: sid,
        visitorId: String(defaults.visitorId || 'anon').slice(0, 80),
        userType: defaults.userType || (defaults.registered ? 'free' : 'guest'),
        userEmail: defaults.userEmail ? String(defaults.userEmail).slice(0, 120) : undefined,
        userName: defaults.userName ? String(defaults.userName).slice(0, 80) : undefined,
        ip: defaults.ip ? String(defaults.ip).slice(0, 64) : undefined,
        country: defaults.country ? String(defaults.country).slice(0, 4) : 'XX',
        countrySource: defaults.countrySource || 'unknown',
        region: defaults.region ? String(defaults.region).slice(0, 80) : undefined,
        city: defaults.city ? String(defaults.city).slice(0, 100) : undefined,
        postal: defaults.postal ? String(defaults.postal).slice(0, 32) : undefined,
        latitude: typeof defaults.latitude === 'number' ? defaults.latitude : undefined,
        longitude: typeof defaults.longitude === 'number' ? defaults.longitude : undefined,
        timezone: defaults.timezone ? String(defaults.timezone).slice(0, 64) : undefined,
        isp: defaults.isp ? String(defaults.isp).slice(0, 120) : undefined,
        org: defaults.org ? String(defaults.org).slice(0, 120) : undefined,
        asn: defaults.asn ? String(defaults.asn).slice(0, 48) : undefined,
        connectionType: defaults.connectionType ? String(defaults.connectionType).slice(0, 32) : undefined,
        screenResolution: defaults.screenResolution ? String(defaults.screenResolution).slice(0, 32) : undefined,
        language: defaults.language ? String(defaults.language).slice(0, 16) : undefined,
        source: defaults.source ? String(defaults.source).slice(0, 48) : undefined,
        referrer: defaults.referrer ? String(defaults.referrer).slice(0, 180) : undefined,
        utmCampaign: defaults.utmCampaign ? String(defaults.utmCampaign).slice(0, 64) : undefined,
        device: defaults.device || 'desktop',
        os: String(defaults.os || 'Outro').slice(0, 32),
        browser: String(defaults.browser || 'Outro').slice(0, 32),
        startedAt: nowIso,
        lastActiveAt: nowIso,
        lastStage: String(defaults.lastStage || 'home').slice(0, 48),
        currentPage: String(defaults.currentPage || defaults.lastStage || 'home').slice(0, 48),
        lastAction: defaults.lastAction ? String(defaults.lastAction).slice(0, 80) : undefined,
        stagesReached: Array.isArray(defaults.stagesReached) ? defaults.stagesReached : ['home'],
        pageViewsCount: Number(defaults.pageViewsCount) || 1,
        clicksCount: Number(defaults.clicksCount) || 0,
        recentClicks: Array.isArray(defaults.recentClicks) ? defaults.recentClicks : [],
        registered: Boolean(defaults.registered),
        startedCv: Boolean(defaults.startedCv),
        completedCv: Boolean(defaults.completedCv),
        exportedWord: Boolean(defaults.exportedWord),
        exportedPdf: Boolean(defaults.exportedPdf),
        openedCheckout: Boolean(defaults.openedCheckout),
        abandoned: Boolean(defaults.abandoned),
        durationSec: Math.max(0, Number(defaults.durationSec) || 0)
      };
      tel.recentSessions = [session, ...tel.recentSessions].slice(0, 1500);
    } else {
      session = tel.recentSessions[idx];
      const prevCountry = session.country || 'XX';
      session.lastActiveAt = nowIso;
      if (defaults.userType && (defaults.userType !== 'guest' || !session.registered)) {
        session.userType = defaults.userType;
      }
      if (defaults.userEmail) session.userEmail = String(defaults.userEmail).slice(0, 120);
      if (defaults.userName) session.userName = String(defaults.userName).slice(0, 80);
      if (defaults.ip && defaults.ip !== 'local') session.ip = String(defaults.ip).slice(0, 64);
      else if (!session.ip && defaults.ip) session.ip = String(defaults.ip).slice(0, 64);
      if (defaults.country && defaults.country !== 'XX' && defaults.country !== 'ZZ') {
        const srcRank = (s?: string) => (s === 'geoip' ? 4 : s === 'header' ? 3 : s === 'timezone' ? 2 : 1);
        const nextCode = String(defaults.country).toUpperCase().slice(0, 4);
        if (!session.country || session.country === 'XX' || session.country === 'ZZ' || srcRank(defaults.countrySource) >= srcRank(session.countrySource)) {
          session.country = nextCode;
          if (defaults.countrySource) session.countrySource = defaults.countrySource;
          if (nextCode !== prevCountry && !tel.countries?.[nextCode]) {
            touchCountryStat(tel, nextCode, defaults.city || session.city, session.visitorId, 'visit', !session.registered);
          }
        }
      }
      if (defaults.region) session.region = String(defaults.region).slice(0, 80);
      if (defaults.city) session.city = String(defaults.city).slice(0, 100);
      if (defaults.postal) session.postal = String(defaults.postal).slice(0, 32);
      if (typeof defaults.latitude === 'number') session.latitude = defaults.latitude;
      if (typeof defaults.longitude === 'number') session.longitude = defaults.longitude;
      if (defaults.timezone) session.timezone = String(defaults.timezone).slice(0, 64);
      if (defaults.isp) session.isp = String(defaults.isp).slice(0, 120);
      if (defaults.org) session.org = String(defaults.org).slice(0, 120);
      if (defaults.asn) session.asn = String(defaults.asn).slice(0, 48);
      if (defaults.connectionType) session.connectionType = String(defaults.connectionType).slice(0, 32);
      if (defaults.screenResolution) session.screenResolution = String(defaults.screenResolution).slice(0, 32);
      if (defaults.language) session.language = String(defaults.language).slice(0, 16);
      if (defaults.source && !session.source) session.source = String(defaults.source).slice(0, 48);
      if (defaults.referrer && !session.referrer) session.referrer = String(defaults.referrer).slice(0, 180);
      if (defaults.utmCampaign && !session.utmCampaign) session.utmCampaign = String(defaults.utmCampaign).slice(0, 64);
      if (defaults.device) session.device = defaults.device;
      if (defaults.os) session.os = String(defaults.os).slice(0, 32);
      if (defaults.browser) session.browser = String(defaults.browser).slice(0, 32);
      if (defaults.lastStage) session.lastStage = String(defaults.lastStage).slice(0, 48);
      if (defaults.currentPage) session.currentPage = String(defaults.currentPage).slice(0, 48);
      if (defaults.lastAction) session.lastAction = String(defaults.lastAction).slice(0, 80);
      if (defaults.registered) {
        session.registered = true;
        if (!session.userType || session.userType === 'guest') session.userType = 'free';
      }
      if (defaults.startedCv) session.startedCv = true;
      if (defaults.completedCv) session.completedCv = true;
      if (defaults.exportedWord) session.exportedWord = true;
      if (defaults.exportedPdf) session.exportedPdf = true;
      if (defaults.openedCheckout) session.openedCheckout = true;
      if (typeof defaults.durationSec === 'number' && defaults.durationSec > session.durationSec) {
        session.durationSec = Math.min(86400, Math.round(defaults.durationSec));
      }
      if (defaults.dropOffReason) session.dropOffReason = String(defaults.dropOffReason).slice(0, 64);
      if (defaults.abandoned !== undefined) session.abandoned = defaults.abandoned;
    }
    if (sid) {
      activeVisitorsMap.set(sid, { ...session, lastSeenMs: nowMs });
      if (activeVisitorsMap.size > 600) {
        const oldestKey = activeVisitorsMap.keys().next().value;
        if (oldestKey) activeVisitorsMap.delete(oldestKey);
      }
    }
    return session;
  }

  function recordServerTelemetry(
    event:
      | {
          type: 'visit';
          visitorId?: string;
          sessionId?: string;
          device?: TelemetryDeviceType;
          os?: string;
          browser?: string;
          ip?: string;
          country?: string;
          countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown';
          region?: string;
          city?: string;
          postal?: string;
          latitude?: number;
          longitude?: number;
          timezone?: string;
          isp?: string;
          org?: string;
          asn?: string;
          connectionType?: string;
          screenResolution?: string;
          language?: string;
          source?: string;
          referrer?: string;
          utmCampaign?: string;
          currentPage?: string;
          userType?: 'guest' | 'free' | 'paid' | 'admin';
          userEmail?: string;
          userName?: string;
        }
      | {
          type: 'heartbeat';
          visitorId?: string;
          sessionId?: string;
          device?: TelemetryDeviceType;
          os?: string;
          browser?: string;
          ip?: string;
          country?: string;
          countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown';
          region?: string;
          city?: string;
          postal?: string;
          latitude?: number;
          longitude?: number;
          timezone?: string;
          isp?: string;
          org?: string;
          asn?: string;
          connectionType?: string;
          screenResolution?: string;
          language?: string;
          currentPage?: string;
          durationSec?: number;
          userType?: 'guest' | 'free' | 'paid' | 'admin';
          userEmail?: string;
          userName?: string;
        }
      | {
          type: 'page_view';
          visitorId?: string;
          sessionId?: string;
          page: string;
          ip?: string;
          country?: string;
          countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown';
          region?: string;
          city?: string;
          isp?: string;
          userType?: 'guest' | 'free' | 'paid' | 'admin';
          userEmail?: string;
          userName?: string;
        }
      | {
          type: 'click';
          visitorId?: string;
          sessionId?: string;
          target: string;
          category?: string;
          page?: string;
          label?: string;
          ip?: string;
          country?: string;
          city?: string;
          userType?: 'guest' | 'free' | 'paid' | 'admin';
          userEmail?: string;
        }
      | { type: 'stage'; sessionId?: string; visitorId?: string; stage: string; startedCv?: boolean; completedCv?: boolean; registered?: boolean; ip?: string; country?: string; city?: string; userType?: 'guest' | 'free' | 'paid' | 'admin'; userEmail?: string }
      | { type: 'session_registered'; sessionId?: string; visitorId?: string; ip?: string; country?: string; countrySource?: 'geoip' | 'header' | 'timezone' | 'unknown'; region?: string; city?: string; isp?: string; org?: string; asn?: string; userType?: 'guest' | 'free' | 'paid' | 'admin'; userEmail?: string; userName?: string }
      | { type: 'resume_started'; sessionId?: string; ip?: string; country?: string; city?: string }
      | { type: 'checkout_opened'; sessionId?: string; ip?: string; country?: string; city?: string }
      | { type: 'word_exported'; templateStyle?: string; sessionId?: string; ip?: string; country?: string; city?: string }
      | { type: 'pdf_exported'; templateStyle?: string; sessionId?: string; ip?: string; country?: string; city?: string }
      | { type: 'template_selected'; templateStyle: string }
      | { type: 'language_switched'; language: string }
      | { type: 'drop_off_reason'; sessionId?: string; reasonKey: string; lastStage?: string }
      | { type: 'session_end'; sessionId?: string; durationSec?: number; lastStage?: string; startedCv?: boolean; completedCv?: boolean; exportedWord?: boolean; exportedPdf?: boolean; registered?: boolean }
      | { type: 'ux_feedback'; sessionId?: string; rating: number; category?: string; comment?: string; device?: TelemetryDeviceType; stage?: string; userType?: 'visitor' | 'free' | 'paid' }
      | { type: 'ai_called'; feature: 'aiTailor' | 'atsRadar' | 'coverLetter' | 'interviewSim' | 'rawImport'; tokens?: number }
  ) {
    try {
      const tel = ensureServerTelemetry();
      if (event.type === 'visit') {
        const sid = String(event.sessionId || `sess_${Date.now()}`).slice(0, 80);
        const alreadyRecordedVisit = tel.recentSessions.some((s) => s.sessionId === sid);
        const isReg = Boolean(event.userType && event.userType !== 'guest');
        if (!alreadyRecordedVisit) {
          tel.siteVisitsCount += 1;
          if (isReg) tel.registeredSessionsCount = (tel.registeredSessionsCount || 0) + 1;
          else tel.guestSessionsCount = (tel.guestSessionsCount || 0) + 1;
          const dev: TelemetryDeviceType =
            event.device === 'mobile' || event.device === 'tablet' || event.device === 'desktop'
              ? event.device
              : 'desktop';
          tel.devices[dev] = (tel.devices[dev] || 0) + 1;
          const osKey = String(event.os || 'Outro').slice(0, 32);
          const brKey = String(event.browser || 'Outro').slice(0, 32);
          tel.operatingSystems[osKey] = (tel.operatingSystems[osKey] || 0) + 1;
          tel.browsers[brKey] = (tel.browsers[brKey] || 0) + 1;
          tel.funnelSteps.home += 1;

          const vid = String(event.visitorId || '').trim().slice(0, 80);
          if (vid) {
            if (!Array.isArray(authStore.telemetryVisitorIds)) authStore.telemetryVisitorIds = [];
            if (!authStore.telemetryVisitorIds.includes(vid)) {
              tel.uniqueVisitorsCount += 1;
              authStore.telemetryVisitorIds.push(vid);
              if (authStore.telemetryVisitorIds.length > 5000) {
                authStore.telemetryVisitorIds = authStore.telemetryVisitorIds.slice(-5000);
              }
            }
          }
          const src = String(event.source || 'Direto').slice(0, 48);
          if (!tel.trafficSources) tel.trafficSources = {};
          tel.trafficSources[src] = (tel.trafficSources[src] || 0) + 1;
          if (event.utmCampaign) {
            if (!tel.utmCampaigns) tel.utmCampaigns = {};
            const ck = String(event.utmCampaign).slice(0, 64);
            tel.utmCampaigns[ck] = (tel.utmCampaigns[ck] || 0) + 1;
          }
          if (event.region) {
            if (!tel.topRegions) tel.topRegions = {};
            const rk = `${event.region}${event.country && event.country !== 'XX' ? ` (${event.country})` : ''}`;
            tel.topRegions[rk] = (tel.topRegions[rk] || 0) + 1;
          }
          if (event.isp) {
            if (!tel.topIsps) tel.topIsps = {};
            tel.topIsps[event.isp] = (tel.topIsps[event.isp] || 0) + 1;
          }
          if (event.connectionType) {
            if (!tel.connectionTypes) tel.connectionTypes = {};
            tel.connectionTypes[event.connectionType] = (tel.connectionTypes[event.connectionType] || 0) + 1;
          }
          touchCountryStat(tel, event.country, event.city, vid || undefined, 'visit', !isReg);
          touchTimeBuckets(tel, 'visit', isReg);
        }
        const pg = String(event.currentPage || 'home').slice(0, 48);
        if (!alreadyRecordedVisit) {
          if (!tel.pageViews) tel.pageViews = {};
          tel.pageViews[pg] = (tel.pageViews[pg] || 0) + 1;
        }
        upsertTelemetrySession(tel, sid, {
          visitorId: String(event.visitorId || 'anon').slice(0, 80),
          userType: event.userType || 'guest',
          userEmail: event.userEmail,
          userName: event.userName,
          ip: event.ip,
          country: event.country,
          countrySource: event.countrySource,
          region: event.region,
          city: event.city,
          postal: event.postal,
          latitude: event.latitude,
          longitude: event.longitude,
          timezone: event.timezone,
          isp: event.isp,
          org: event.org,
          asn: event.asn,
          connectionType: event.connectionType,
          screenResolution: event.screenResolution,
          language: event.language,
          source: event.source,
          referrer: event.referrer,
          utmCampaign: event.utmCampaign,
          device: event.device,
          os: event.os,
          browser: event.browser,
          currentPage: pg,
          lastStage: pg,
          registered: isReg,
          stagesReached: ['home']
        });
      } else if (event.type === 'heartbeat') {
        const sid = String(event.sessionId || '').trim().slice(0, 80);
        if (sid) {
          upsertTelemetrySession(tel, sid, {
            visitorId: event.visitorId,
            userType: event.userType,
            userEmail: event.userEmail,
            userName: event.userName,
            ip: event.ip,
            country: event.country,
            countrySource: event.countrySource,
            region: event.region,
            city: event.city,
            postal: event.postal,
            latitude: event.latitude,
            longitude: event.longitude,
            timezone: event.timezone,
            isp: event.isp,
            org: event.org,
            asn: event.asn,
            connectionType: event.connectionType,
            screenResolution: event.screenResolution,
            language: event.language,
            device: event.device,
            os: event.os,
            browser: event.browser,
            currentPage: event.currentPage,
            durationSec: event.durationSec,
            registered: Boolean(event.userType && event.userType !== 'guest')
          });
        }
        return; // Don't write disk on every heartbeat (kept in activeVisitorsMap + memory)
      } else if (event.type === 'page_view') {
        const pg = String(event.page || 'home').replace(/[^a-zA-Z0-9_\-\/]/g, '').slice(0, 48) || 'home';
        if (!tel.pageViews) tel.pageViews = {};
        tel.pageViews[pg] = (tel.pageViews[pg] || 0) + 1;
        if (event.sessionId) {
          const sess = upsertTelemetrySession(tel, event.sessionId, {
            visitorId: event.visitorId,
            userType: event.userType,
            userEmail: event.userEmail,
            userName: event.userName,
            ip: event.ip,
            country: event.country,
            countrySource: event.countrySource,
            city: event.city,
            currentPage: pg,
            lastAction: `Abriu: ${pg}`
          });
          sess.pageViewsCount = (Number(sess.pageViewsCount) || 0) + 1;
        }
      } else if (event.type === 'click') {
        const label = String(event.label || event.target || 'Botão').replace(/[<>]/g, '').trim().slice(0, 80);
        const category = String(event.category || 'ui').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 32) || 'ui';
        const page = String(event.page || 'home').replace(/[^a-zA-Z0-9_\-\/]/g, '').slice(0, 48) || 'home';
        const target = String(event.target || label).replace(/[<>]/g, '').trim().slice(0, 80);
        const aggKey = `${category}:${target}`.slice(0, 100);
        const nowIso = new Date().toISOString();

        tel.totalClicksCount = (tel.totalClicksCount || 0) + 1;
        if (!tel.clickEvents) tel.clickEvents = {};
        const agg = tel.clickEvents[aggKey] || { count: 0, category, label, lastClickedAt: nowIso };
        agg.count += 1;
        agg.lastClickedAt = nowIso;
        tel.clickEvents[aggKey] = agg;
        const clickKeys = Object.keys(tel.clickEvents);
        if (clickKeys.length > 220) {
          const sortedLow = clickKeys.sort((a, b) => tel.clickEvents![a].count - tel.clickEvents![b].count);
          for (const k of sortedLow.slice(0, clickKeys.length - 200)) delete tel.clickEvents[k];
        }

        const clickEntry: TelemetryClickEvent = {
          id: `clk_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
          timestamp: nowIso,
          sessionId: String(event.sessionId || 'anon').slice(0, 80),
          visitorId: String(event.visitorId || 'anon').slice(0, 80),
          userType: event.userType || 'guest',
          userEmail: event.userEmail ? String(event.userEmail).slice(0, 120) : undefined,
          ip: String(event.ip || 'local').slice(0, 64),
          country: String(event.country || 'XX').slice(0, 4),
          city: event.city ? String(event.city).slice(0, 64) : undefined,
          target,
          category,
          page,
          label
        };
        if (!Array.isArray(tel.recentClicks)) tel.recentClicks = [];
        tel.recentClicks = [clickEntry, ...tel.recentClicks].slice(0, 400);
        touchTimeBuckets(tel, 'click', Boolean(event.userType && event.userType !== 'guest'));

        if (event.sessionId) {
          const sess = upsertTelemetrySession(tel, event.sessionId, {
            visitorId: event.visitorId,
            userType: event.userType,
            userEmail: event.userEmail,
            ip: event.ip,
            country: event.country,
            city: event.city,
            currentPage: page,
            lastAction: `Clicou: ${label}`
          });
          sess.clicksCount = (Number(sess.clicksCount) || 0) + 1;
          sess.recentClicks = [label, ...(sess.recentClicks || [])].slice(0, 25);
        }
      } else if (event.type === 'stage') {
        const stage = String(event.stage || '').trim().slice(0, 48);
        if (stage) {
          const sid = String(event.sessionId || '').trim().slice(0, 80);
          let isFirstForSession = true;
          if (sid) {
            const session = upsertTelemetrySession(tel, sid, {
              visitorId: event.visitorId,
              ip: event.ip,
              country: event.country,
              city: event.city,
              userType: event.userType,
              userEmail: event.userEmail,
              lastStage: stage,
              currentPage: stage,
              startedCv: event.startedCv,
              completedCv: event.completedCv,
              registered: event.registered
            });
            const stages = Array.isArray(session.stagesReached) ? session.stagesReached : [];
            if (stages.includes(stage)) {
              isFirstForSession = false;
            } else {
              stages.push(stage);
              session.stagesReached = stages.slice(-24);
            }
            if (stage === 'completed') {
              session.completedCv = true;
              session.abandoned = false;
            }
          }
          if (isFirstForSession) {
            if (stage in tel.funnelSteps) {
              const key = stage as keyof TelemetryFunnelSteps;
              tel.funnelSteps[key] = (tel.funnelSteps[key] || 0) + 1;
            }
            if (stage === 'completed') {
              tel.resumesCompletedCount += 1;
            }
          }
        }
      } else if (event.type === 'session_registered') {
        if (event.sessionId) {
          const prev = tel.recentSessions.find((s) => s.sessionId === event.sessionId);
          const hasVerifiedIdentity = Boolean(
            event.userEmail &&
            event.userType &&
            event.userType !== 'guest'
          );
          if (hasVerifiedIdentity) {
            const wasReg = Boolean(prev?.registered && prev?.userEmail);
            upsertTelemetrySession(tel, event.sessionId, {
              visitorId: event.visitorId,
              ip: event.ip,
              country: event.country,
              city: event.city,
              userType: event.userType,
              userEmail: event.userEmail,
              userName: event.userName,
              registered: true
            });
            if (!wasReg) {
              tel.registeredSessionsCount = (tel.registeredSessionsCount || 0) + 1;
              touchCountryStat(tel, event.country || prev?.country, event.city || prev?.city, event.visitorId, 'registered', false);
            }
          } else {
            upsertTelemetrySession(tel, event.sessionId, {
              visitorId: event.visitorId,
              ip: event.ip,
              country: event.country,
              city: event.city,
              userType: 'guest',
              registered: false
            });
          }
        }
      } else if (event.type === 'resume_started') {
        tel.resumesStartedCount += 1;
        if (event.sessionId) {
          upsertTelemetrySession(tel, event.sessionId, {
            ip: event.ip,
            country: event.country,
            city: event.city,
            startedCv: true,
            lastStage: 'step1Personal'
          });
        }
      } else if (event.type === 'checkout_opened') {
        tel.checkoutOpenedCount += 1;
        touchTimeBuckets(tel, 'checkout', false);
        touchCountryStat(tel, event.country, event.city, undefined, 'checkout', false);
        if (event.sessionId) {
          const session = upsertTelemetrySession(tel, event.sessionId, {
            ip: event.ip,
            country: event.country,
            city: event.city,
            openedCheckout: true,
            lastStage: 'checkoutOpened',
            lastAction: 'Abriu Planos / Checkout'
          });
          const stages = session.stagesReached || [];
          if (!stages.includes('checkoutOpened')) {
            stages.push('checkoutOpened');
            session.stagesReached = stages.slice(-24);
            tel.funnelSteps.checkoutOpened += 1;
          }
        } else {
          tel.funnelSteps.checkoutOpened += 1;
        }
      } else if (event.type === 'word_exported') {
        tel.wordExportsCount += 1;
        tel.funnelSteps.wordExported += 1;
        touchTimeBuckets(tel, 'export', false);
        touchCountryStat(tel, event.country, event.city, undefined, 'export', false);
        if (event.templateStyle) {
          const k = String(event.templateStyle).slice(0, 60);
          tel.templateSelections[k] = (tel.templateSelections[k] || 0) + 1;
        }
        if (event.sessionId) {
          const session = upsertTelemetrySession(tel, event.sessionId, {
            ip: event.ip,
            country: event.country,
            city: event.city,
            exportedWord: true,
            lastStage: 'wordExported',
            lastAction: 'Exportou Word (.docx)',
            abandoned: false
          });
          if (!session.completedCv) {
            session.completedCv = true;
            tel.resumesCompletedCount += 1;
            if (!session.stagesReached?.includes('completed')) {
              session.stagesReached = [...(session.stagesReached || []), 'completed'].slice(-24);
              tel.funnelSteps.completed += 1;
            }
          }
        }
      } else if (event.type === 'pdf_exported') {
        tel.pdfExportsCount += 1;
        tel.funnelSteps.pdfExported += 1;
        touchTimeBuckets(tel, 'export', false);
        touchCountryStat(tel, event.country, event.city, undefined, 'export', false);
        if (event.templateStyle) {
          const k = String(event.templateStyle).slice(0, 60);
          tel.templateSelections[k] = (tel.templateSelections[k] || 0) + 1;
        }
        if (event.sessionId) {
          const session = upsertTelemetrySession(tel, event.sessionId, {
            ip: event.ip,
            country: event.country,
            city: event.city,
            exportedPdf: true,
            lastStage: 'pdfExported',
            lastAction: 'Exportou PDF (.pdf)',
            abandoned: false
          });
          if (!session.completedCv) {
            session.completedCv = true;
            tel.resumesCompletedCount += 1;
            if (!session.stagesReached?.includes('completed')) {
              session.stagesReached = [...(session.stagesReached || []), 'completed'].slice(-24);
              tel.funnelSteps.completed += 1;
            }
          }
        }
      } else if (event.type === 'template_selected') {
        const k = String(event.templateStyle || '').slice(0, 60);
        if (k) tel.templateSelections[k] = (tel.templateSelections[k] || 0) + 1;
      } else if (event.type === 'language_switched') {
        const l = String(event.language || '').slice(0, 16).toLowerCase();
        if (l) tel.languageSelections[l] = (tel.languageSelections[l] || 0) + 1;
      } else if (event.type === 'drop_off_reason') {
        const rk = String(event.reasonKey || 'reason_other').slice(0, 64);
        tel.dropOffReasons[rk] = (tel.dropOffReasons[rk] || 0) + 1;
        if (event.sessionId) {
          upsertTelemetrySession(tel, event.sessionId, {
            dropOffReason: rk,
            lastStage: event.lastStage,
            abandoned: true
          });
        }
      } else if (event.type === 'session_end') {
        const dur = Math.max(0, Math.min(86400, Math.round(Number(event.durationSec) || 0)));
        if (event.sessionId) {
          const existing = tel.recentSessions.find((s) => s.sessionId === event.sessionId);
          const alreadyEndedWithDur = Boolean(existing && existing.durationSec > 0);
          const alreadyAbandoned = Boolean(existing && existing.abandoned);
          const session = upsertTelemetrySession(tel, event.sessionId, {
            durationSec: dur,
            lastStage: event.lastStage,
            startedCv: event.startedCv,
            completedCv: event.completedCv,
            exportedWord: event.exportedWord,
            exportedPdf: event.exportedPdf,
            registered: event.registered
          });
          if (!alreadyEndedWithDur && dur > 0) {
            tel.sessionDurationsSec.totalSec += dur;
            tel.sessionDurationsSec.count += 1;
          }
          const finished = session.completedCv || session.exportedWord || session.exportedPdf;
          if (!finished && !alreadyAbandoned) {
            session.abandoned = true;
            if (session.startedCv) {
              tel.resumesAbandonedCount += 1;
            }
            if (!session.dropOffReason) {
              const autoReason = mapStageToAutoDropReason(session.lastStage);
              session.dropOffReason = autoReason;
              tel.dropOffReasons[autoReason] = (tel.dropOffReasons[autoReason] || 0) + 1;
            }
          }
        }
      } else if (event.type === 'ux_feedback') {
        const rating = Math.max(1, Math.min(5, Math.round(Number(event.rating) || 5)));
        const comment = String(event.comment || '').replace(/[<>]/g, '').trim().slice(0, 400);
        const category = String(event.category || 'geral').slice(0, 40);
        const stage = String(event.stage || 'editor').slice(0, 48);
        const device: TelemetryDeviceType =
          event.device === 'mobile' || event.device === 'tablet' || event.device === 'desktop'
            ? event.device
            : 'desktop';
        const userType: 'visitor' | 'free' | 'paid' =
          event.userType === 'paid' || event.userType === 'free' ? event.userType : 'visitor';
        tel.uxFeedback.totalRatings += 1;
        tel.uxFeedback.sumRatings += rating;
        const rk = String(rating);
        tel.uxFeedback.ratingDistribution[rk] = (tel.uxFeedback.ratingDistribution[rk] || 0) + 1;
        if (rating >= 4) tel.uxFeedback.positiveCount += 1;
        else if (rating <= 2) tel.uxFeedback.negativeCount += 1;
        if (comment || rating <= 3) {
          tel.uxFeedback.recentComments = [
            {
              id: `ux_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              rating,
              category,
              comment: comment || `Avaliação ${rating}/5 (${category})`,
              device,
              stage,
              createdAt: new Date().toISOString(),
              userType
            },
            ...tel.uxFeedback.recentComments
          ].slice(0, 60);
        }
      } else if (event.type === 'ai_called') {
        const todayYmd = new Date().toISOString().slice(0, 10);
        if (tel.todayAiCallsDate !== todayYmd) {
          tel.todayAiCallsDate = todayYmd;
          tel.todayAiCallsCount = 0;
        }
        tel.aiCallsCount += 1;
        tel.todayAiCallsCount = (tel.todayAiCallsCount || 0) + 1;
        tel.estimatedTokensUsed += Math.max(0, Math.min(20000, Number(event.tokens) || 1400));
        tel.featureUsage[event.feature] = (tel.featureUsage[event.feature] || 0) + 1;
      }
      tel.lastUpdated = new Date().toISOString();
      persistAuthStore();
    } catch {
      // non-blocking telemetry error
    }
  }

  const DEFAULT_SERVER_PLAN_QUOTAS = [
    {
      planId: 'free',
      planName: 'Gratuito (Degustação)',
      monthlyCredits: 5,
      unlimited: false,
      maxResumes: 1,
      allowAiTailor: false,
      allowInterviewSim: false,
      allowCoverLetter: false,
      allowAtsRadar: false
    },
    {
      planId: 'pro',
      planName: 'Profissional Pro',
      monthlyCredits: 9999,
      unlimited: true,
      maxResumes: 9999,
      allowAiTailor: true,
      allowInterviewSim: false,
      allowCoverLetter: true,
      allowAtsRadar: true
    },
    {
      planId: 'executive',
      planName: 'Executivo VIP',
      monthlyCredits: 9999,
      unlimited: true,
      maxResumes: 9999,
      allowAiTailor: true,
      allowInterviewSim: true,
      allowCoverLetter: true,
      allowAtsRadar: true
    }
  ];

  function getServerPlanQuotasList() {
    const raw = authStore.adminConfig?.planQuotas;
    if (Array.isArray(raw) && raw.length > 0) return raw;
    return DEFAULT_SERVER_PLAN_QUOTAS;
  }

  function getServerPlanQuota(planId?: string) {
    const target = planId || 'free';
    const list = getServerPlanQuotasList();
    return list.find((q: any) => q?.planId === target) || DEFAULT_SERVER_PLAN_QUOTAS.find((q) => q.planId === target) || DEFAULT_SERVER_PLAN_QUOTAS[0];
  }

  function getFreePlanDefaultCredits(): number {
    const freeQuota = getServerPlanQuota('free');
    if (freeQuota?.unlimited) return 9999;
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    if (typeof freeQuota?.monthlyCredits === 'number' && freeQuota.monthlyCredits >= 0) {
      return freeQuota.monthlyCredits;
    }
    if (typeof gov.maxDailyFreeAiCalls === 'number' && gov.maxDailyFreeAiCalls >= 0) {
      return gov.maxDailyFreeAiCalls;
    }
    return 5;
  }

  function isAiGloballyPaused(): boolean {
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    return gov.enableAiFeaturesGlobally === false;
  }

  function resolveServerPromptConfig(
    promptId: 'coverLetter' | 'experienceOptimizer' | 'resumeSummary' | 'atsScanner' | 'interviewSim' | 'translateDoc',
    clientPromptConfig?: any
  ): { systemInstruction?: string; temperature?: number; preferredModel?: string; fallbackModel?: string } | undefined {
    const list = authStore.adminConfig?.promptsConfig;
    const serverItem = Array.isArray(list) ? list.find((p: any) => p?.id === promptId) : undefined;
    const src = serverItem || clientPromptConfig;
    if (!src || typeof src !== 'object') return undefined;
    return {
      systemInstruction: typeof src.systemInstruction === 'string' ? src.systemInstruction.slice(0, 3000) : undefined,
      temperature: typeof src.temperature === 'number' ? src.temperature : undefined,
      preferredModel: typeof src.preferredModel === 'string' ? src.preferredModel : undefined,
      fallbackModel: typeof src.fallbackModel === 'string' ? src.fallbackModel : undefined
    };
  }

  type QuotaFeatureKey = 'aiTailor' | 'atsRadar' | 'coverLetter' | 'interviewSim';

  const DAILY_AI_LIMIT_BY_PLAN: Record<'free' | 'pro' | 'executive', number> = {
    free: 0,
    pro: 5,
    executive: 50
  };

  function getPlanDailyAiLimit(plan: 'free' | 'pro' | 'executive' | string, isAdmin: boolean): number | null {
    if (isAdmin) return null;
    if (plan === 'executive') return DAILY_AI_LIMIT_BY_PLAN.executive;
    if (plan === 'pro') return DAILY_AI_LIMIT_BY_PLAN.pro;
    return DAILY_AI_LIMIT_BY_PLAN.free;
  }

  function hasRequestActivePaidPlan(req: express.Request): {
    authenticated: boolean;
    paid: boolean;
    user?: BackendUserRecord;
  } {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) return { authenticated: false, paid: false };
      const record = resolveAuthenticatedUserRecord(payload);
      if (!record || record.status === 'suspended') {
        return { authenticated: false, paid: false };
      }
      applySyncSubscriptionExpiration(record);
      const cleanEmail = String(record.email || '').trim().toLowerCase();
      const isAdmin = record.role === 'admin' || ADMIN_EMAILS_BACKEND.has(cleanEmail);
      const isPaidTier = record.plan === 'pro' || record.plan === 'executive';
      const isSubscriptionTimeValid = Boolean(
        !record.subscriptionExpiresAt ||
          (Number.isFinite(Date.parse(record.subscriptionExpiresAt)) &&
            Date.parse(record.subscriptionExpiresAt) > Date.now())
      );
      return {
        authenticated: true,
        paid: Boolean(isAdmin || (isPaidTier && isSubscriptionTimeValid)),
        user: record
      };
    } catch {
      return { authenticated: false, paid: false };
    }
  }

  interface AiUsageCheckResult {
    authRequired?: boolean;
    suspended?: boolean;
    planRequired?: boolean;
    quotaExceeded?: boolean;
    dailyLimitReached?: boolean;
    featureBlocked?: boolean;
    dailyLimit?: number | null;
    dailyUsed?: number;
    dailyRemaining?: number | null;
    plan?: 'free' | 'pro' | 'executive';
    isAdmin?: boolean;
    creditsRemaining?: number;
    message?: string;
  }

  function trackAuthenticatedAiUsage(
    req: express.Request,
    featureKey?: QuotaFeatureKey,
    options?: { dryRun?: boolean }
  ): AiUsageCheckResult {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return {
          authRequired: true,
          quotaExceeded: true,
          dailyLimit: 0,
          dailyUsed: 0,
          dailyRemaining: 0,
          message: 'Inicie sessão e ative um plano pago para utilizar os recursos de IA.'
        };
      }
      const record = resolveAuthenticatedUserRecord(payload);
      if (!record || record.status === 'suspended') {
        return {
          suspended: true,
          quotaExceeded: true,
          dailyLimit: 0,
          dailyUsed: 0,
          dailyRemaining: 0,
          message: 'Conta inválida ou suspensa.'
        };
      }

      applySyncSubscriptionExpiration(record);
      const isAdmin = record.role === 'admin' || ADMIN_EMAILS_BACKEND.has(record.email.toLowerCase());
      const planQuota = getServerPlanQuota(record.plan || 'free');
      const isPaidTier = record.plan === 'pro' || record.plan === 'executive';
      const isSubscriptionTimeValid = Boolean(
        !record.subscriptionExpiresAt ||
          (Number.isFinite(Date.parse(record.subscriptionExpiresAt)) &&
            Date.parse(record.subscriptionExpiresAt) > Date.now())
      );

      if (!isAdmin && (!isPaidTier || !isSubscriptionTimeValid)) {
        return {
          planRequired: true,
          featureBlocked: true,
          quotaExceeded: true,
          dailyLimit: 0,
          dailyUsed: 0,
          dailyRemaining: 0,
          plan: 'free',
          creditsRemaining: record.creditsRemaining,
          message: 'Os recursos de IA estão disponíveis apenas para assinantes (Plano Pro: 5 usos/dia · Executivo VIP: 50 usos/dia).'
        };
      }

      if (!isAdmin && featureKey) {
        const featureMap: Record<QuotaFeatureKey, boolean> = {
          aiTailor: Boolean(planQuota?.allowAiTailor),
          atsRadar: Boolean(planQuota?.allowAtsRadar),
          coverLetter: Boolean(planQuota?.allowCoverLetter),
          interviewSim: Boolean(planQuota?.allowInterviewSim)
        };
        if (featureMap[featureKey] === false) {
          const fallbackDailyLimit = getPlanDailyAiLimit(record.plan, false);
          return {
            featureBlocked: true,
            dailyLimit: fallbackDailyLimit,
            dailyUsed: record.dailyAiCallsCount || 0,
            dailyRemaining: fallbackDailyLimit !== null ? Math.max(0, fallbackDailyLimit - (record.dailyAiCallsCount || 0)) : null,
            plan: record.plan,
            creditsRemaining: record.creditsRemaining,
            message: `Este recurso de IA não está incluído no plano atual (${planQuota?.planName || record.plan}). Faça upgrade para desbloquear.`
          };
        }
      }

      const todayYmd = new Date().toISOString().slice(0, 10);
      if (record.dailyAiCallsDate !== todayYmd) {
        record.dailyAiCallsDate = todayYmd;
        record.dailyAiCallsCount = 0;
      }

      const dailyLimit = getPlanDailyAiLimit(record.plan, isAdmin);
      const currentUsed = Math.max(0, record.dailyAiCallsCount || 0);

      if (!isAdmin && dailyLimit !== null && currentUsed >= dailyLimit) {
        return {
          quotaExceeded: true,
          dailyLimitReached: true,
          dailyLimit,
          dailyUsed: currentUsed,
          dailyRemaining: 0,
          plan: record.plan,
          creditsRemaining: record.creditsRemaining,
          message:
            record.plan === 'pro'
              ? 'Atingiu o limite diário do Plano Pro (5 utilizações de IA por dia, entre chat e ferramentas). Volte amanhã ou faça upgrade para o Executivo VIP (50/dia).'
              : `Atingiu o limite diário do Plano Executivo VIP (${dailyLimit} utilizações de IA por dia). O limite renova amanhã.`
        };
      }

      if (options?.dryRun) {
        return {
          dailyLimit,
          dailyUsed: currentUsed,
          dailyRemaining: dailyLimit === null ? null : Math.max(0, dailyLimit - currentUsed),
          plan: record.plan,
          isAdmin,
          creditsRemaining: record.creditsRemaining
        };
      }

      const nextUsed = currentUsed + 1;
      record.dailyAiCallsCount = nextUsed;
      record.creditsUsed = (record.creditsUsed || 0) + 1;
      record.updatedAt = new Date().toISOString();
      persistAuthStore();

      return {
        dailyLimit,
        dailyUsed: nextUsed,
        dailyRemaining: dailyLimit === null ? null : Math.max(0, dailyLimit - nextUsed),
        plan: record.plan,
        isAdmin,
        creditsRemaining: record.creditsRemaining
      };
    } catch {
      return {
        authRequired: true,
        quotaExceeded: true,
        message: 'Não foi possível validar a sua sessão para utilizar os recursos de IA.'
      };
    }
  }

  function sendAiUsageBlockedResponse(res: express.Response, usage: AiUsageCheckResult) {
    const status = usage.authRequired
      ? 401
      : usage.suspended || usage.featureBlocked
      ? 403
      : usage.dailyLimitReached
      ? 429
      : 402;
    return res.status(status).json({
      error: usage.message || 'Inicie sessão e ative um plano pago para utilizar os recursos de IA.',
      authRequired: Boolean(usage.authRequired),
      planRequired: Boolean(usage.planRequired),
      featureBlocked: Boolean(usage.featureBlocked),
      quotaExceeded: Boolean(usage.quotaExceeded),
      dailyLimitReached: Boolean(usage.dailyLimitReached),
      dailyLimit: usage.dailyLimit ?? 0,
      dailyUsed: usage.dailyUsed ?? 0,
      dailyRemaining: usage.dailyRemaining ?? 0,
      plan: usage.plan || 'free',
      fallback: false
    });
  }

  app.get('/api/ai/usage', (req, res) => {
    const status = trackAuthenticatedAiUsage(req, undefined, { dryRun: true });
    if (status.authRequired) {
      return res.status(200).json({
        authenticated: false,
        hasActivePlan: false,
        plan: 'free',
        isAdmin: false,
        dailyLimit: 0,
        dailyUsed: 0,
        dailyRemaining: 0
      });
    }
    return res.status(200).json({
      authenticated: true,
      hasActivePlan: !status.planRequired && !status.suspended,
      plan: status.plan || 'free',
      isAdmin: Boolean(status.isAdmin),
      dailyLimit: status.dailyLimit ?? null,
      dailyUsed: status.dailyUsed ?? 0,
      dailyRemaining: status.dailyRemaining ?? null
    });
  });

  // Initialize Gemini API client if key is available
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
  }

  // Cooldown & Live Latency/Health Runtime Tracker per Gemini model
  const modelCooldownUntil = new Map<string, number>();
  interface ModelRuntimeStat {
    callsCount: number;
    successCount: number;
    errorCount: number;
    totalLatencyMs: number;
    avgLatencyMs: number | null;
    lastLatencyMs: number | null;
    lastUsedAt: string | null;
    lastError: string | null;
  }
  const aiModelRuntimeStats = new Map<string, ModelRuntimeStat>();

  function recordModelStat(model: string, latencyMs: number, ok: boolean, errMsg?: string) {
    const cur = aiModelRuntimeStats.get(model) || {
      callsCount: 0,
      successCount: 0,
      errorCount: 0,
      totalLatencyMs: 0,
      avgLatencyMs: null,
      lastLatencyMs: null,
      lastUsedAt: null,
      lastError: null
    };
    cur.callsCount += 1;
    cur.lastUsedAt = new Date().toISOString();
    cur.lastLatencyMs = latencyMs;
    if (ok) {
      cur.successCount += 1;
      cur.totalLatencyMs += latencyMs;
      cur.avgLatencyMs = Math.round(cur.totalLatencyMs / cur.successCount);
      cur.lastError = null;
    } else {
      cur.errorCount += 1;
      cur.lastError = errMsg ? sanitizeTelemetryText(errMsg, 180) : 'Erro de execução';
    }
    aiModelRuntimeStats.set(model, cur);
  }

  function getAiHealthSnapshot() {
    const routing = (authStore.adminConfig?.aiRouting || {}) as Record<string, any>;
    const trackedModels = Array.from(
      new Set(
        [
          'gemini-4-hydrogen',
          'gemini-3.1-flash-lite',
          'gemini-flash-latest',
          routing.primaryModel,
          routing.fallbackModel,
          routing.costSavingModel,
          ...Array.from(aiModelRuntimeStats.keys())
        ].filter((m): m is string => Boolean(m))
      )
    );
    const now = Date.now();
    const models: Record<
      string,
      {
        status: 'healthy' | 'degraded' | 'cooldown' | 'unavailable' | 'idle';
        latencyMs: number | null;
        lastLatencyMs: number | null;
        callsCount: number;
        successCount: number;
        errorCount: number;
        lastUsedAt: string | null;
        lastError: string | null;
        cooldownRemainingSec: number;
      }
    > = {};

    for (const modelName of trackedModels) {
      const stat = aiModelRuntimeStats.get(modelName);
      const cooldownUntil = modelCooldownUntil.get(modelName) || 0;
      const cooldownRemainingSec = cooldownUntil > now ? Math.ceil((cooldownUntil - now) / 1000) : 0;
      let status: 'healthy' | 'degraded' | 'cooldown' | 'unavailable' | 'idle' = 'idle';
      if (!ai) {
        status = 'unavailable';
      } else if (cooldownRemainingSec > 0) {
        status = 'cooldown';
      } else if (stat && stat.errorCount > 0 && stat.successCount === 0) {
        status = 'degraded';
      } else if (stat && stat.successCount > 0) {
        status = stat.errorCount > stat.successCount ? 'degraded' : 'healthy';
      }
      models[modelName] = {
        status,
        latencyMs: stat?.avgLatencyMs ?? null,
        lastLatencyMs: stat?.lastLatencyMs ?? null,
        callsCount: stat?.callsCount ?? 0,
        successCount: stat?.successCount ?? 0,
        errorCount: stat?.errorCount ?? 0,
        lastUsedAt: stat?.lastUsedAt ?? null,
        lastError: stat?.lastError ?? null,
        cooldownRemainingSec
      };
    }

    return {
      configured: Boolean(ai),
      aiPaused: isAiGloballyPaused(),
      models,
      checkedAt: new Date().toISOString()
    };
  }

  function parseAiJson<T = any>(raw: string | undefined): T {
    const cleaned = (raw ?? '{}')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    return JSON.parse(cleaned || '{}') as T;
  }

  // Resilient Gemini call honoring Admin AI Routing Policy + AbortController timeout + live telemetry
  async function generateContentWithRetry(
    contents: any,
    config?: Record<string, any>,
    routingOverride?: { preferredModel?: string; fallbackModel?: string; useCostSaving?: boolean }
  ) {
    if (!ai) {
      throw new Error('GEMINI_API_KEY não configurada no servidor.');
    }
    const serverRouting = (authStore.adminConfig?.aiRouting || {}) as Record<string, any>;
    const normalizeModel = (m?: string) => {
      if (!m) return undefined;
      if (m === 'gemini-3.8-flash' || m === 'gemini-flash-latest') return 'gemini-4-hydrogen';
      return m;
    };
    const defaultOrder = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    const customOrder = [
      ...(routingOverride?.useCostSaving ? [normalizeModel(serverRouting.costSavingModel)] : []),
      normalizeModel(routingOverride?.preferredModel),
      normalizeModel(serverRouting.primaryModel),
      normalizeModel(routingOverride?.fallbackModel),
      normalizeModel(serverRouting.fallbackModel),
      ...defaultOrder
    ].filter((m): m is string => Boolean(m));
    const maxRetries = Math.max(1, Math.min(5, Number(serverRouting.maxRetries) || 3));
    const baseModels = Array.from(new Set(customOrder)).slice(0, Math.max(2, maxRetries));
    const now = Date.now();
    const healthyModels = baseModels.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
    const cooledModels = baseModels.filter((m) => (modelCooldownUntil.get(m) || 0) > now);
    const candidateModels = [...healthyModels, ...cooledModels];

    const configuredTimeout = Number(serverRouting.timeoutMs);
    const timeoutMs =
      Number.isFinite(configuredTimeout) && configuredTimeout >= 5000
        ? Math.min(60000, Math.max(30000, configuredTimeout))
        : 35000;

    let lastError: any = null;

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const callStartedAt = Date.now();
      try {
        const effectiveConfig: Record<string, any> = {
          ...(config || {}),
          abortSignal: controller.signal
        };
        if (model.startsWith('gemini-4-')) {
          delete effectiveConfig.temperature;
          delete effectiveConfig.topP;
          delete effectiveConfig.topK;
          delete effectiveConfig.candidateCount;
        }
        if (model === 'gemini-4-hydrogen' && !effectiveConfig.thinkingConfig) {
          effectiveConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const raceTimeout = new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            'abort',
            () => reject(new Error(`Timeout (${timeoutMs}ms) calling ${model}`)),
            { once: true }
          );
        });

        const result = await Promise.race([
          ai.models.generateContent({
            model,
            contents,
            config: effectiveConfig
          }),
          raceTimeout
        ]);

        const latency = Date.now() - callStartedAt;
        modelCooldownUntil.delete(model);
        recordModelStat(model, latency, true);
        return result;
      } catch (err: any) {
        lastError = err;
        const latency = Date.now() - callStartedAt;
        recordModelStat(model, latency, false, err?.message || String(err));
        const msg = String(err?.message || '');
        const isTransient =
          err?.name === 'AbortError' ||
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('404') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('Timeout') ||
          msg.includes('abort') ||
          err?.status === 503 ||
          err?.status === 429 ||
          err?.status === 404;
        if (isTransient) {
          modelCooldownUntil.set(model, Date.now() + 60_000);
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError || new Error('Serviço de IA temporariamente indisponível.');
  }

  // Initialize Stripe client if secret key is available (only 2 essential keys required: Secret + Publishable)
  const cleanStripeVal = (val: unknown): string =>
    String(val || '')
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/[\r\n]+/g, '')
      .trim();

  const readCleanEnvKey = (...envNames: string[]): string => {
    for (const name of envNames) {
      const cleaned = cleanStripeVal(process.env[name]);
      if (cleaned && !/^sk_live_sua_|^pk_live_sua_|^whsec_opcional/i.test(cleaned)) {
        return cleaned;
      }
    }
    return '';
  };

  const scanEnvByPrefix = (prefixes: string[]): string => {
    for (const [k, v] of Object.entries(process.env)) {
      if (!/stripe/i.test(k)) continue;
      const cleaned = cleanStripeVal(v);
      if (cleaned && prefixes.some((p) => cleaned.startsWith(p)) && !/^sk_live_sua_|^pk_live_sua_/i.test(cleaned)) {
        return cleaned;
      }
    }
    return '';
  };

  const stripeSecretKey =
    readCleanEnvKey(
      'STRIPE_SECRET_KEY',
      'STRIPE_KEY',
      'STRIPE_SECRET',
      'STRIPE_API_KEY',
      'STRIPE_PRIVATE_KEY',
      'STRIPE_LIVE_SECRET_KEY',
      'VITE_STRIPE_SECRET_KEY'
    ) || scanEnvByPrefix(['sk_live_', 'rk_live_', 'sk_test_', 'rk_test_']);

  const stripePublishableKey =
    readCleanEnvKey(
      'STRIPE_PUBLISHABLE_KEY',
      'STRIPE_PUBLIC_KEY',
      'STRIPE_LIVE_PUBLISHABLE_KEY',
      'VITE_STRIPE_PUBLISHABLE_KEY',
      'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY'
    ) || scanEnvByPrefix(['pk_live_', 'pk_test_']);

  const stripeWebhookSecret = readCleanEnvKey('STRIPE_WEBHOOK_SECRET');

  let stripeClient: Stripe | null = null;
  if (stripeSecretKey) {
    try {
      stripeClient = new Stripe(stripeSecretKey);
      console.log('💳 Gateway de cartão inicializado com sucesso no backend.');
    } catch (e) {
      console.warn('⚠️ Falha ao inicializar gateway de cartão:', e);
    }
  }

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasApiKey: Boolean(apiKey),
      timestamp: new Date().toISOString()
    });
  });

  // Lightweight geo/locale hint derived from edge headers (Vercel/Cloudflare) and Accept-Language
  app.get('/api/geo', (req, res) => {
    const rawCountry =
      req.headers['x-vercel-ip-country'] ||
      req.headers['cf-ipcountry'] ||
      req.headers['x-geo-country'] ||
      req.headers['x-country-code'] ||
      '';
    const cleanCountry = String(Array.isArray(rawCountry) ? rawCountry[0] : rawCountry)
      .trim()
      .toUpperCase();
    const countryCode = /^[A-Z]{2}$/.test(cleanCountry) && cleanCountry !== 'XX' && cleanCountry !== 'T1'
      ? cleanCountry
      : null;
    const rawAccept = req.headers['accept-language'];
    const acceptLanguage = rawAccept
      ? String(Array.isArray(rawAccept) ? rawAccept[0] : rawAccept).slice(0, 120)
      : null;
    res.setHeader('Cache-Control', 'no-store, private');
    return res.json({ countryCode, acceptLanguage });
  });

  // Extract clean text from binary documents (PDF, DOCX, DOC, RTF)
  // Extract clean text from binary documents & photos (PDF, DOCX, DOC, RTF, TXT, JPG, PNG, WEBP, HEIC, etc.)
  app.post('/api/extract-document', async (req, res) => {
    try {
      if (!checkUploadRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados uploads em sequência. Aguarde um minuto.' });
      }
      const { fileName, base64Data, mimeType } = req.body as {
        fileName?: string;
        base64Data?: string;
        mimeType?: string;
      };

      if (!fileName || typeof fileName !== 'string' || !base64Data || typeof base64Data !== 'string') {
        return res.status(400).json({ error: 'Ficheiro inválido ou vazio.' });
      }

      const ext = path.extname(fileName).toLowerCase();
      const IMAGE_MIME_BY_EXT: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.heic': 'image/heic',
        '.heif': 'image/heif',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.tif': 'image/tiff',
        '.tiff': 'image/tiff'
      };
      const isImage = Boolean(IMAGE_MIME_BY_EXT[ext]);
      const allowedExtensions = new Set([
        '.pdf',
        '.docx',
        '.doc',
        '.rtf',
        '.txt',
        '.md',
        '.csv',
        ...Object.keys(IMAGE_MIME_BY_EXT)
      ]);
      if (!allowedExtensions.has(ext)) {
        return res.status(400).json({
          error: 'Formato de ficheiro não suportado. Utilize PDF, DOCX, DOC, RTF, TXT ou foto (JPG, PNG, WEBP, HEIC).'
        });
      }

      const dataUrlMimeMatch = base64Data.match(/^data:([^;,]+)[;,]/i);
      const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'O ficheiro excede o limite máximo de 10 MB.' });
      }

      const hasValidImageSignature = (buf: Buffer): boolean => {
        if (buf.length < 12) return false;
        // JPEG: FF D8 FF
        if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
        // PNG: 89 50 4E 47
        if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
        // GIF: GIF8
        if (buf.toString('ascii', 0, 4) === 'GIF8') return true;
        // WEBP: RIFF....WEBP
        if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return true;
        // BMP: BM
        if (buf[0] === 0x42 && buf[1] === 0x4d) return true;
        // TIFF: II*\0 or MM\0*
        if (
          (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
          (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
        ) {
          return true;
        }
        // HEIC / HEIF / AVIF ISO BMFF container: ....ftyp
        if (buf.toString('ascii', 4, 8) === 'ftyp') return true;
        return false;
      };

      const OCR_FULL_PROMPT =
        'Transcreva 100% de todo o texto visível nesta imagem/documento de forma integral e fiel (incluindo fotos inclinadas, de telemóvel, colunas laterais, tabelas, cabeçalhos, rodapés e caixas de texto). Preserve rigorosamente contactos, nome, título, resumo, todas as experiências e bullet points, formações académicas, certificações, cursos, competências, idiomas, projetos e referências na ordem lógica de leitura. NÃO omita, NÃO resuma, NÃO invente e NÃO adicione comentários.';

      const runOcrIfAllowed = async (inlineMimeType: string): Promise<{ text: string; blockedReason?: string; statusCode?: number }> => {
        if (isAiGloballyPaused()) {
          return {
            text: '',
            statusCode: 503,
            blockedReason: 'O serviço de leitura automática de imagens/OCR está temporariamente pausado pelo administrador.'
          };
        }
        if (!ai) {
          return {
            text: '',
            statusCode: 503,
            blockedReason: 'Serviço de leitura de texto em fotos (OCR) indisponível no momento.'
          };
        }
        if (!checkOcrRateLimit(req)) {
          return {
            text: '',
            statusCode: 429,
            blockedReason: 'Limite temporário de leitura de fotos atingido. Aguarde alguns minutos e tente novamente.'
          };
        }
        // Track authenticated usage for analytics/quota visibility without blocking guest landing-page photo checks
        const hasAuthHeader = Boolean(req.headers.authorization || req.cookies?.cp_session);
        if (hasAuthHeader) {
          const ocrUsage = trackAuthenticatedAiUsage(req);
          if (ocrUsage.suspended || ocrUsage.quotaExceeded) {
            return {
              text: '',
              statusCode: ocrUsage.suspended ? 403 : 429,
              blockedReason: ocrUsage.message || 'Limite diário de IA atingido.'
            };
          }
        }

        const geminiResp = await generateContentWithRetry(
          [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: inlineMimeType
              }
            },
            OCR_FULL_PROMPT
          ],
          { maxOutputTokens: 16384 }
        );
        return { text: (geminiResp.text || '').trim() };
      };

      let extractedText = '';

      if (isImage) {
        if (!hasValidImageSignature(buffer)) {
          return res.status(400).json({
            error: 'A imagem enviada parece inválida ou corrompida. Tente outra foto em JPG, PNG, WEBP ou HEIC.'
          });
        }
        const resolvedMime =
          IMAGE_MIME_BY_EXT[ext] ||
          (dataUrlMimeMatch?.[1]?.startsWith('image/') ? dataUrlMimeMatch[1].toLowerCase() : '') ||
          (typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType.toLowerCase() : 'image/jpeg');

        try {
          const ocrResult = await runOcrIfAllowed(resolvedMime);
          if (ocrResult.blockedReason) {
            return res.status(ocrResult.statusCode || 503).json({ error: ocrResult.blockedReason });
          }
          extractedText = ocrResult.text;
        } catch (ocrErr) {
          console.warn('OCR de imagem falhou:', ocrErr);
          return res.status(502).json({
            error: 'Não foi possível ler o texto desta foto agora. Certifique-se de que a imagem está nítida e bem iluminada e tente novamente.'
          });
        }
      } else if (ext === '.pdf') {
        try {
          const pdfPkg = 'pdf-parse';
          const { PDFParse } = await import(/* @vite-ignore */ pdfPkg);
          const parser = new PDFParse({ data: buffer });
          const pdfResult = await parser.getText();
          await parser.destroy();
          extractedText = (pdfResult.text || '').trim();
        } catch (pdfErr) {
          console.warn('Aviso pdf-parse:', pdfErr);
        }

        // Fallback to Gemini multimodal OCR if PDF is scanned/image-only
        if (extractedText.length < 30 && ai) {
          try {
            const ocrResult = await runOcrIfAllowed('application/pdf');
            if (ocrResult.text) {
              extractedText = ocrResult.text;
            }
          } catch (ocrErr) {
            console.warn('Fallback OCR Gemini falhou:', ocrErr);
          }
        }
      } else if (ext === '.docx') {
        const docxResult = await mammoth.extractRawText({ buffer });
        extractedText = (docxResult.value || '').trim();
      } else if (ext === '.rtf') {
        const rawRtf = buffer.toString('utf8');
        extractedText = rawRtf
          .replace(/\\par[d]?/g, '\n')
          .replace(/\{\*?\\[^{}]+}|[{}]|\\\n?[A-Za-z]+\n?(?:-?\d+)?[ ]?/g, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      } else if (ext === '.doc') {
        // Legacy binary .doc: extract readable UTF-16LE or Latin1 text runs
        const utf16Text = buffer.toString('utf16le');
        const matches = utf16Text.match(/[\p{L}\p{N}\p{P}\p{Zs}\r\n]{12,}/gu) || [];
        extractedText = matches
          .join('\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      } else {
        extractedText = buffer.toString('utf8').trim();
      }

      if (!extractedText) {
        return res.status(422).json({
          error: isImage
            ? 'Não foi possível detetar texto legível nesta foto. Tire uma foto mais nítida, reta e bem iluminada do currículo.'
            : 'Não foi possível extrair texto legível deste ficheiro. Verifique se o documento não está protegido por palavra-passe ou tente enviar uma foto nítida, .docx ou .txt.'
        });
      }

      return res.json({
        text: extractedText,
        fileName: path.basename(fileName).slice(0, 120),
        ocrUsed: isImage
      });
    } catch (err: any) {
      console.error('Erro em /api/extract-document:', err);
      return res.status(500).json({
        error: 'Erro ao processar o documento.'
      });
    }
  });

  // Image proxy endpoint with strict anti-SSRF, raster-only MIME & size protections
  app.get('/api/proxy-image', async (req, res) => {
    try {
      if (!checkProxyRateLimit(req)) {
        return res.status(429).send('Limite de requisições excedido');
      }
      const imageUrl = String(req.query.url || '').trim();
      if (!imageUrl || imageUrl.length > 1500) {
        return res.status(400).send('URL de imagem inválida');
      }

      let currentUrl = await assertSafeExternalUrl(imageUrl);
      let upstreamResponse: Response | null = null;

      for (let hop = 0; hop < 3; hop += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
          const resp = await fetch(currentUrl.toString(), {
            redirect: 'manual',
            signal: controller.signal,
            headers: { 'User-Agent': 'CurriculoEstrategico-ImageProxy/1.0' }
          });
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get('location');
            if (!loc) break;
            currentUrl = await assertSafeExternalUrl(new URL(loc, currentUrl).toString());
            continue;
          }
          upstreamResponse = resp;
          break;
        } finally {
          clearTimeout(timer);
        }
      }

      if (!upstreamResponse) {
        return res.status(400).send('Redirecionamento externo não permitido');
      }
      if (!upstreamResponse.ok) {
        return res.status(upstreamResponse.status).send('Erro ao buscar imagem externa');
      }

      const rawCt = (upstreamResponse.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const allowedImageMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
      if (!allowedImageMimes.has(rawCt)) {
        return res.status(415).send('Tipo de imagem não suportado');
      }

      const declaredLen = Number(upstreamResponse.headers.get('content-length') || '0');
      if (declaredLen > 5 * 1024 * 1024) {
        return res.status(413).send('Imagem excede o tamanho máximo permitido');
      }

      const arrayBuffer = await upstreamResponse.arrayBuffer();
      if (arrayBuffer.byteLength > 5 * 1024 * 1024) {
        return res.status(413).send('Imagem excede o tamanho máximo permitido');
      }

      res.setHeader('Content-Type', rawCt);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(Buffer.from(arrayBuffer));
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (
        msg.includes('inválida') ||
        msg.includes('bloqueado') ||
        msg.includes('permitido') ||
        msg.includes('resolver')
      ) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: '/api/proxy-image',
          details: `Tentativa de SSRF / URL externa bloqueada no proxy de imagem: ${msg.slice(0, 160)}`,
          metadata: { httpStatus: 403 }
        });
        return res.status(403).send(msg);
      }
      return res.status(500).send('Falha no proxy de imagem');
    }
  });

  // AI Tailor CV endpoint
  app.post('/api/tailor-cv', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { cvData, jobDescription, targetStandard, adminPromptConfig } = req.body;

      if (!cvData) {
        return res.status(400).json({ error: 'Dados do currículo não fornecidos.' });
      }
      const promptSafeCvData = stripBinaryFromCvData(cvData);
      if (isOversizedJsonPayload(promptSafeCvData, 90_000)) {
        return res.status(413).json({ error: 'Os dados do currículo excedem o tamanho máximo permitido.' });
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true,
          fallback: true
        });
      }

      if (!ai) {
        return res.status(503).json({
          error: 'Chave GEMINI_API_KEY não configurada no servidor. O modo inteligente local continuará funcionando.',
          fallback: true
        });
      }

      const usageCheck = trackAuthenticatedAiUsage(req, 'aiTailor');
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const resolvedPromptConfig = resolveServerPromptConfig('experienceOptimizer', adminPromptConfig);
      const safeJobDescription = typeof jobDescription === 'string' ? jobDescription.slice(0, 12000) : '';
      const customInstructionBlock = resolvedPromptConfig?.systemInstruction
        ? `\nDIRETRIZ PERSONALIZADA DO ADMINISTRADOR:\n${resolvedPromptConfig.systemInstruction.slice(0, 2000)}\n`
        : '';

      const prompt = `
Você é um consultor executivo sênior de Recursos Humanos e Headhunter Internacional especializado em contratações de liderança para grandes corporações multinacionais, empresas de consultoria estratégica e empresas de tecnologia globais.
${customInstructionBlock}
Sua missão é reescrever e otimizar estrategicamente os componentes deste currículo para maximizar a taxa de aprovação nos sistemas de triagem ATS (Applicant Tracking Systems como Workday, Greenhouse, Taleo e Lever) e impressionar recrutadores e diretores executivos.

PADRÃO SOLICITADO: ${targetStandard || 'Padrão Corporativo Internacional & Executivo'}

DADOS ATUAIS DO CANDIDATO:
${JSON.stringify(promptSafeCvData, null, 2)}

DESCRIÇÃO DA VAGA (Termos de Referência / Requisitos):
${safeJobDescription || 'Posição de Liderança Executiva, Gestão de Operações ou Direção Estratégica.'}

INSTRUÇÕES ESTRITAS (REGRA DE PRESERVAÇÃO TOTAL — PROIBIDO OMITIR OU ELIMINAR DADOS):
1. PRESERVAÇÃO 100% INTEGRAL: É ESTRITAMENTE PROIBIDO omitir, eliminar, fundir ou suprimir qualquer experiência profissional, bullet point/responsabilidade, competência, ferramenta ou dado que já exista no currículo do candidato. O seu trabalho é APENAS melhorar a redação, clareza, impacto e alinhamento ATS.
2. Resumo Executivo (Summary): Aprimore em tom executivo de alto impacto (4-6 linhas), mantendo todos os factos, anos de experiência, área de atuação e realizações reais do candidato.
3. Competências-chave (Core Competencies): Preserve TODAS as competências, tecnologias, ferramentas e metodologias existentes (sem apagar nenhuma) e organize-as em categorias fortes enriquecidas com palavras-chave relevantes da vaga.
4. Experiências Profissionais: Retorne EXATAMENTE TODAS as experiências presentes em DADOS ATUAIS DO CANDIDATO (na mesma quantidade e ordem, mantendo o mesmo "id", "company", "role", "period", "location" e "donor" originais). Para cada cargo, preserve TODOS os pontos/realizações originais e aprimore a formulação técnica (Google XYZ quando houver base factual). Nunca invente métricas, empregos ou datas falsas e nunca elimine nenhum bullet point existente.
5. Análise de Palavras-chave ATS: Identifique as 8 palavras-chave mais críticas da vaga presentes e ausentes.

Responda ESTRITAMENTE em formato JSON válido com esta estrutura:
{
  "summary": "texto do novo resumo otimizado",
  "competencies": [
    { "id": "mesmo id se houver", "category": "Nome da Competência", "description": "detalhes técnicos e ferramentas (preservando todas as originais)" }
  ],
  "experiences": [
    {
      "id": "mesmo id se houver ou índice",
      "company": "Nome da instituição",
      "role": "Cargo",
      "period": "Período",
      "location": "Localização original se houver",
      "donor": "Projeto / Área de Atuação",
      "highlights": ["todos os bullets originais aprimorados, sem omitir nenhum"]
    }
  ],
  "atsInsights": {
    "scoreEstimate": 94,
    "matchingKeywords": ["palavra1", "palavra2"],
    "missingKeywords": ["palavra3", "palavra4"],
    "recommendations": ["recomendação 1", "recomendação 2"]
  }
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        {
          responseMimeType: 'application/json',
          maxOutputTokens: 16384,
          ...(typeof resolvedPromptConfig?.temperature === 'number'
            ? { temperature: resolvedPromptConfig.temperature }
            : {})
        },
        resolvedPromptConfig
      );

      const parsedData = parseAiJson(response.text);
      incrementUserCvGeneratedRecord(req, 1);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'aiTailor',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsedData);
    } catch (err: any) {
      console.error('Erro na rota /api/tailor-cv:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Erro temporário ao processar otimização com IA. O modo local será ativado.'),
        fallback: true
      });
    }
  });

  // Discreet inline AI field improver (Summary, Experience bullets, Competencies)
  app.post('/api/ai/improve-field', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { field, cvData, experienceIndex, language, jobContext } = req.body || {};
      if (!cvData || !['summary', 'experience', 'competencies'].includes(field)) {
        return res.status(400).json({ error: 'Campo ou dados do currículo inválidos.' });
      }
      const safeImproveCvData = stripBinaryFromCvData(cvData);
      if (isOversizedJsonPayload(safeImproveCvData, 90_000)) {
        return res.status(413).json({ error: 'Os dados do currículo excedem o limite permitido.' });
      }
      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados.',
          aiPaused: true
        });
      }
      if (!ai) {
        return res.status(503).json({ error: 'Chave GEMINI_API_KEY não configurada no servidor.' });
      }
      const usageCheck = trackAuthenticatedAiUsage(req, 'aiTailor');
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const langNames: Record<string, string> = {
        pt: 'Português',
        en: 'English',
        es: 'Español',
        fr: 'Français',
        de: 'Deutsch',
        it: 'Italiano'
      };
      const targetLang = langNames[String(language || 'pt')] || 'Português';
      const safeJob = typeof jobContext === 'string' && jobContext.trim() ? jobContext.trim().slice(0, 4000) : '';

      let prompt = '';
      if (field === 'summary') {
        prompt = `Você é um especialista em recrutamento internacional e sistemas ATS.
Reescreva e melhore o Resumo Profissional abaixo no idioma ${targetLang}, mantendo rigorosamente apenas fatos reais do candidato, com 3 a 5 linhas claras, verbos fortes, foco em resultados e alta legibilidade ATS.
Cargo do candidato: ${cvData?.personalDetails?.title || ''}
Resumo atual: ${cvData?.summary || '(vazio — gere um resumo profissional sólido baseado nas experiências do candidato)'}
Experiências resumidas: ${JSON.stringify((cvData?.experiences || []).slice(0, 3))}
${safeJob ? `Vaga alvo:\n${safeJob}` : ''}
Responda APENAS JSON válido: { "summary": "texto melhorado do resumo" }`;
      } else if (field === 'experience') {
        const exps = Array.isArray(cvData?.experiences) ? cvData.experiences : [];
        const idx = typeof experienceIndex === 'number' && exps[experienceIndex] ? experienceIndex : 0;
        const targetExp = exps[idx];
        if (!targetExp) {
          return res.status(400).json({ error: 'Experiência não encontrada para melhorar.' });
        }
        prompt = `Você é um consultor sênior de RH e especialista em ATS.
Melhore os pontos de realização (highlights) desta experiência profissional no idioma ${targetLang}.
Use a fórmula de impacto (Verbo de ação + O que foi feito + Resultado/Métrica ou escopo claro) SEM inventar números falsos nem alterar empresa/cargo/datas. Se houver poucos pontos, retorne 3 a 5 pontos claros e objetivos.
Experiência: ${JSON.stringify(targetExp)}
${safeJob ? `Vaga alvo:\n${safeJob}` : ''}
Responda APENAS JSON válido: { "highlights": ["ponto 1", "ponto 2", "ponto 3"] }`;
      } else {
        prompt = `Você é um especialista em recrutamento e triagem ATS.
Organize e melhore as competências-chave deste candidato no idioma ${targetLang} para passar facilmente por filtros ATS.
Cargo: ${cvData?.personalDetails?.title || ''}
Resumo: ${cvData?.summary || ''}
Competências atuais: ${JSON.stringify(cvData?.competencies || [])}
Experiências: ${JSON.stringify((cvData?.experiences || []).slice(0, 3))}
${safeJob ? `Vaga alvo:\n${safeJob}` : ''}
Retorne entre 4 e 6 categorias concisas e profissionais.
Responda APENAS JSON válido: { "competencies": [{ "category": "Nome da Categoria", "description": "Competências e ferramentas separadas por vírgula" }] }`;
      }

      const response = await generateContentWithRetry(
        prompt,
        { responseMimeType: 'application/json' },
        { preferredModel: 'gemini-4-hydrogen' }
      );
      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'aiTailor',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/ai/improve-field:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Não foi possível melhorar o campo com IA agora.')
      });
    }
  });

  // Analyze job posting from URL or pasted text + suggest & adapt CV ("Aplicar a vagas")
  app.post('/api/jobs/analyze-url', aiRateLimitMiddleware, async (req, res) => {
    try {
      const access = hasRequestActivePaidPlan(req);
      if (!access.authenticated) {
        return res.status(401).json({
          error: 'Registe-se ou inicie sessão para analisar vagas e adaptar o seu CV.'
        });
      }
      if (!access.paid) {
        return res.status(403).json({
          error: 'A análise de vagas e adaptação de CV está disponível apenas no plano pago.',
          featureBlocked: true
        });
      }
      const preQuota = trackAuthenticatedAiUsage(req, 'aiTailor', { dryRun: true });
      if (preQuota.authRequired || preQuota.suspended || preQuota.featureBlocked || preQuota.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, preQuota);
      }

      const { jobUrl, pastedJobText, cvData, language, adaptCv } = req.body || {};
      if (!cvData) {
        return res.status(400).json({ error: 'Dados do currículo não fornecidos.' });
      }
      const promptSafeCvData = stripBinaryFromCvData(cvData);
      if (isOversizedJsonPayload(promptSafeCvData, 90_000)) {
        return res.status(413).json({ error: 'Os dados do currículo excedem o tamanho máximo permitido.' });
      }

      let rawText = typeof pastedJobText === 'string' ? pastedJobText.trim() : '';
      let fetchedTitleHint = '';

      if (typeof jobUrl === 'string' && jobUrl.trim()) {
        let currentUrl: URL;
        try {
          currentUrl = await assertSafeExternalUrl(jobUrl.trim());
        } catch (urlErr: any) {
          appendServerAuditLog(req, {
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'critical',
            status: 'blocked',
            targetResource: '/api/jobs/analyze-url',
            details: `Tentativa de SSRF / URL externa bloqueada na análise de vaga: ${String(urlErr?.message || '').slice(0, 160)}`,
            metadata: { httpStatus: 400 }
          });
          return res.status(400).json({
            error: urlErr?.message || 'Link da vaga inválido ou não permitido.'
          });
        }

        if (!rawText) {
          let upstreamResp: Response | null = null;
          try {
            for (let hop = 0; hop < 3; hop += 1) {
              const controller = new AbortController();
              const fetchTimer = setTimeout(() => controller.abort(), 9000);
              try {
                const resp = await fetch(currentUrl.toString(), {
                  redirect: 'manual',
                  signal: controller.signal,
                  headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; CareerMatchBot/1.0)',
                    Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8'
                  }
                });
                if (resp.status >= 300 && resp.status < 400) {
                  const loc = resp.headers.get('location');
                  if (!loc) break;
                  currentUrl = await assertSafeExternalUrl(new URL(loc, currentUrl).toString());
                  continue;
                }
                upstreamResp = resp;
                break;
              } finally {
                clearTimeout(fetchTimer);
              }
            }

            if (!upstreamResp) {
              return res.status(400).json({
                error: 'Redirecionamento externo não permitido ou limite de saltos excedido.'
              });
            }
            if (!upstreamResp.ok) {
              return res.json({
                needsManualPaste: true,
                reason: `O portal (${currentUrl.hostname}) bloqueou a leitura automática (HTTP ${upstreamResp.status}). Cole o texto da vaga abaixo para analisar e adaptar o CV.`
              });
            }
            const html = (await readBoundedResponseText(upstreamResp, 1_048_576)).slice(0, 260_000);
            const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            if (titleMatch?.[1]) {
              fetchedTitleHint = titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 140);
            }
            const cleaned = html
              .replace(/<script[\s\S]*?<\/script>/gi, ' ')
              .replace(/<style[\s\S]*?<\/style>/gi, ' ')
              .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&nbsp;/gi, ' ')
              .replace(/&amp;/gi, '&')
              .replace(/&lt;/gi, '<')
              .replace(/&gt;/gi, '>')
              .replace(/\s+/g, ' ')
              .trim();

            if (cleaned.length < 140 || /authwall|sign in to view|entrar no linkedin/i.test(cleaned.slice(0, 800))) {
              return res.json({
                needsManualPaste: true,
                reason: `Este link exige início de sessão no portal (${currentUrl.hostname}). Copie e cole a descrição da vaga abaixo para continuarmos.`
              });
            }
            rawText = cleaned.slice(0, 11000);
          } catch (fetchErr: any) {
            const msg = String(fetchErr?.message || '');
            if (
              msg.includes('inválida') ||
              msg.includes('bloqueado') ||
              msg.includes('permitido') ||
              msg.includes('resolver')
            ) {
              appendServerAuditLog(req, {
                action: 'unauthorized_access_attempt',
                category: 'security',
                severity: 'critical',
                status: 'blocked',
                targetResource: '/api/jobs/analyze-url',
                details: `Redirecionamento SSRF bloqueado na análise de vaga: ${msg.slice(0, 160)}`,
                metadata: { httpStatus: 403 }
              });
              return res.status(403).json({
                error: 'Redirecionamento externo bloqueado por segurança.'
              });
            }
            return res.json({
              needsManualPaste: true,
              reason: 'Não foi possível aceder ao link da vaga automaticamente. Cole o texto da vaga abaixo para analisarmos em segundos.'
            });
          }
        }
      }

      if (!rawText || rawText.length < 30) {
        return res.status(400).json({
          error: 'Cole o link ou a descrição da vaga para analisar a compatibilidade.'
        });
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados.',
          aiPaused: true
        });
      }
      if (!ai) {
        return res.status(503).json({ error: 'Chave GEMINI_API_KEY não configurada no servidor.' });
      }
      const usageCheck = trackAuthenticatedAiUsage(req, 'aiTailor');
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const langNames: Record<string, string> = {
        pt: 'Português',
        en: 'English',
        es: 'Español',
        fr: 'Français',
        de: 'Deutsch',
        it: 'Italiano'
      };
      const targetLang = langNames[String(language || 'pt')] || 'Português';

      const prompt = `Você é um recrutador executivo e especialista em sistemas ATS.
Analise a vaga abaixo em relação ao currículo do candidato e responda no idioma ${targetLang}.
${fetchedTitleHint ? `Título da página da vaga: ${fetchedTitleHint}` : ''}
CONTEÚDO DA VAGA:
${rawText.slice(0, 10000)}

CURRÍCULO DO CANDIDATO:
${JSON.stringify(promptSafeCvData)}

TAREFA:
1. Extraia jobTitle, company e location da vaga.
2. Calcule compatibilityScore realista (0 a 100) entre o currículo atual e os requisitos da vaga.
3. Liste até 6 matchingKeywords (já presentes) e até 6 missingKeywords (importantes da vaga em falta).
4. Liste 3 a 4 suggestions práticas e curtas do que melhorar no CV.
5. Gere cleanedJobDescription (resumo estruturado dos principais requisitos da vaga em 4-6 frases).
${adaptCv !== false ? '6. Gere adaptedCV adaptando summary, competencies (4-6 categorias) e experiences (mantendo empresas, cargos e datas reais, melhorando os highlights para alinhar à vaga).' : ''}

Responda APENAS JSON válido com esta estrutura:
{
  "jobTitle": "Nome da vaga",
  "company": "Empresa",
  "location": "Localização / Remoto",
  "compatibilityScore": 78,
  "matchingKeywords": ["kw1"],
  "missingKeywords": ["kw2"],
  "suggestions": ["sugestão 1", "sugestão 2"],
  "cleanedJobDescription": "Resumo limpo dos requisitos da vaga",
  "adaptedCV": {
    "summary": "Resumo adaptado",
    "competencies": [{ "category": "Categoria", "description": "Lista" }],
    "experiences": [
      {
        "id": "id original",
        "company": "empresa original",
        "role": "cargo original",
        "period": "período original",
        "location": "local",
        "donor": "projeto",
        "highlights": ["bullet adaptado"]
      }
    ]
  }
}`;

      const response = await generateContentWithRetry(
        prompt,
        { responseMimeType: 'application/json' },
        { preferredModel: 'gemini-4-hydrogen' }
      );
      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'aiTailor',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/jobs/analyze-url:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Erro ao analisar a vaga com IA.')
      });
    }
  });

  // Generate full structured CV from raw inputs & target job description
  app.post('/api/generate-from-raw', aiRateLimitMiddleware, async (req, res) => {
    try {
      const {
        rawCandidateInfo,
        jobDescription,
        candidateLinkedIn,
        targetStandard,
        adminPromptConfig,
        generationMode
      } = req.body;

      if (!rawCandidateInfo && !candidateLinkedIn) {
        return res.status(400).json({ error: 'Nenhuma informação do candidato foi fornecida.' });
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true,
          fallback: true
        });
      }

      if (!ai) {
        return res.status(503).json({
          error: 'Chave GEMINI_API_KEY não configurada no servidor.',
          fallback: true
        });
      }

      const usageCheck = trackAuthenticatedAiUsage(req);
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const cleanJobDesc = typeof jobDescription === 'string' ? jobDescription.trim().slice(0, 16000) : '';
      const isStandardMode = generationMode === 'standard' || !cleanJobDesc;
      const trimmedRawInfo = typeof rawCandidateInfo === 'string' ? rawCandidateInfo.trim().slice(0, 65000) : '';

      let enrichedLinkedInContext = '';
      if (candidateLinkedIn && /linkedin\.com\/in\//i.test(String(candidateLinkedIn)) && trimmedRawInfo.length < 300) {
        try {
          const { normalizedUrl: lkNormUrl, slug: lkSlug } = normalizeLinkedInUrl(String(candidateLinkedIn));
          const lkCleanName = lkSlug
            .replace(/-\d{4,}$/, '')
            .replace(/[-_.]/g, ' ')
            .replace(/\b\w/g, (c: string) => c.toUpperCase())
            .trim();
          const lkPub = await fetchLinkedInPublicProfileData(lkNormUrl);
          const parts: string[] = [];
          if (lkPub.ogTitle || lkPub.ogDescription) {
            parts.push(`Meta LinkedIn: ${lkPub.ogTitle} — ${lkPub.ogDescription}`);
          }
          if (lkPub.jsonLdObjects.length > 0) {
            parts.push(`JSON-LD LinkedIn: ${JSON.stringify(lkPub.jsonLdObjects).slice(0, 8000)}`);
          }
          if (lkPub.visibleText.length > 120) {
            parts.push(`Conteúdo Público LinkedIn:\n${lkPub.visibleText.slice(0, 14000)}`);
          }
          try {
            const lkRes = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Pesquise publicamente no Google e no LinkedIn todos os cargos, empresas, datas, formação académica, competências, certificações, projetos e idiomas de "${lkCleanName}" (${lkNormUrl}). Extraia apenas factos reais.`,
              config: {
                tools: [{ googleSearch: {} }],
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
              }
            });
            if (lkRes.text && lkRes.text.trim().length > 80) {
              parts.push(`Pesquisa Web LinkedIn:\n${lkRes.text.trim().slice(0, 14000)}`);
            }
          } catch {
            // proceed with whatever public data was gathered
          }
          enrichedLinkedInContext = parts.join('\n\n');
        } catch {
          // non-blocking enrichment
        }
      }

      const resolvedRawPrompt = resolveServerPromptConfig('resumeSummary', adminPromptConfig);
      const customInstructionBlock = resolvedRawPrompt?.systemInstruction
        ? `\nDIRETRIZ PERSONALIZADA DO ADMINISTRADOR:\n${resolvedRawPrompt.systemInstruction}\n`
        : '';

      const prompt = isStandardMode
        ? `
Você é um especialista sénior em Recursos Humanos, redação de currículos e formatação compatível com sistemas ATS (Workday, Taleo, Greenhouse, Europass).
${customInstructionBlock}
O candidato enviou um currículo existente, texto bruto, notas de carreira ou perfil do LinkedIn para ser ESTRUTURADO E APRIMORADO como um CV geral (SEM uma vaga específica de destino).

REGRA INVIOLÁVEL — PRESERVAÇÃO 100% INTEGRAL (ZERO OMISSÃO):
- É ESTRITAMENTE PROIBIDO omitir, eliminar, encurtar de forma a perder factos, resumir em excesso ou ignorar QUALQUER informação que conste no CV/texto original do candidato.
- O seu papel é APENAS estruturar e melhorar a clareza, ortografia, verbos de ação e apresentação ATS de TUDO o que já existe.
- NÃO invente empregos, empresas, cursos, diplomas, datas, idiomas, métricas numéricas falsas ou contactos fictícios. Se um campo opcional não existir nos dados originais, deixe string vazia "" ou lista vazia [].

SUA MISSÃO:
1. Estruturar um CURRÍCULO COMPLETO no padrão solicitado (${targetStandard || 'Padrão Corporativo Internacional & Executivo'}).
2. Preservar ABSOLUTAMENTE 100% dos itens reais: todas as experiências profissionais e TODOS os seus tópicos/responsabilidades, todas as formações académicas (incluindo ensino secundário, técnico, licenciaturas, pós-graduações, mestrados e doutoramentos), todas as certificações, cursos, workshops, projetos, prémios, publicações, voluntariado, associações/ordens profissionais, TODOS os idiomas com os seus níveis exatos, todas as competências/ferramentas e todas as referências.

DADOS BRUTOS / CURRÍCULO DO CANDIDATO:
${trimmedRawInfo}
${candidateLinkedIn ? `Perfil / Link do LinkedIn: ${candidateLinkedIn}` : ''}
${enrichedLinkedInContext ? `\nDADOS EXTRAÍDOS DO LINKEDIN:\n${enrichedLinkedInContext}` : ''}

DIRETRIZES DE EXTRAÇÃO EXAUSTIVA E MELHORIA:
1. Dados Pessoais: Extraia exatamente Nome Completo, Título Profissional real do candidato, Localização, Telefone, E-mail, LinkedIn e Website/Portfólio (se algum não existir, use "").
2. Resumo Profissional (Summary): Escreva um resumo claro e bem estruturado (4 a 6 linhas) preservando todos os factos, anos de experiência, áreas de atuação e destaques reais do candidato (se já existir um resumo/objetivo, melhore-o sem perder nenhum ponto importante).
3. Competências Principais (Core Competencies): Preserve TODAS as competências, tecnologias, softwares, hard skills, soft skills e metodologias mencionadas no texto original, agrupando-as em quantas categorias forem necessárias (NÃO existe limite máximo — nunca descarte competências para caber em 5 ou 6 blocos).
4. Experiência Profissional: Liste TODAS as experiências encontradas (empregos, estágios, consultorias, voluntariado profissional, freelance, projetos), sem omitir NENHUMA, em ordem cronológica reversa, mantendo empresas, cargos, períodos, locais e áreas reais. Preserve TODOS os bullet points/responsabilidades/conquistas de cada cargo (NÃO corte para 3-5 pontos se o CV original tiver mais!) e apenas melhore a redação com verbos fortes e clareza.
5. Formação Académica (educations[]): Extraia 100% das formações académicas (graus, cursos, instituições, datas, locais, notas/honras/teses/média). Não omita nenhuma formação antiga ou secundária.
6. Certificações, Cursos, Projetos, Prémios, Publicações, Voluntariado e Outros (trainings[]): Extraia ABSOLUTAMENTE TUDO o que não couber nas outras secções — cada certificação, licença, formação complementar, workshop, projeto, prémio, publicação, trabalho voluntário, carta de condução, ordem profissional, etc. — em entradas individuais para que nada do CV antigo se perca.
7. Idiomas (languages[]): Extraia TODOS os idiomas mencionados no texto original e o respetivo nível/certificado exato. Se nenhum idioma for mencionado no texto original, retorne [].
8. Referências (references[]): Extraia TODAS as referências presentes nos dados originais. Se não houver referências no texto, retorne [].

Responda ESTRITAMENTE em formato JSON com esta estrutura exata:
{
  "personalDetails": {
    "name": "Nome Completo",
    "title": "Título Profissional Real",
    "location": "Cidade, País ou vazio",
    "phone": "Telefone real ou vazio",
    "email": "Email real ou vazio",
    "linkedin": "LinkedIn real ou vazio",
    "website": "Website real ou vazio"
  },
  "summary": "Texto do resumo profissional aprimorado preservando todos os factos...",
  "competencies": [
    { "id": "comp-1", "category": "Categoria", "description": "TODAS as competências e ferramentas desta categoria" }
  ],
  "experiences": [
    {
      "id": "exp-1",
      "company": "Empresa / Organização real",
      "role": "Cargo real",
      "period": "Período real",
      "location": "Local real ou vazio",
      "donor": "Área / Unidade / Projeto se houver",
      "highlights": ["Todas as responsabilidades e realizações originais aprimoradas, sem omitir nenhuma"]
    }
  ],
  "educations": [
    { "id": "edu-1", "degree": "Grau / Curso completo", "institution": "Instituição", "period": "Anos", "gpaOrHonors": "Honras/tese/média se houver" }
  ],
  "trainings": ["Cada certificação, curso, projeto, prémio, publicação, voluntariado ou informação adicional"],
  "languages": [
    { "language": "Idioma real", "level": "Nível exato mencionado" }
  ],
  "references": [
    { "id": "ref-1", "name": "Nome", "institutionAndPosition": "Entidade e Cargo", "contact": "email ou telefone" }
  ],
  "atsInsights": {
    "scoreEstimate": 90,
    "matchedKeywords": ["palavra1", "palavra2"],
    "missingKeywords": [],
    "recommendations": ["recomendação de melhoria do CV 1", "recomendação de melhoria do CV 2"]
  }
}
      `.trim()
        : `
Você é o mais conceituado consultor executivo de Recursos Humanos e Headhunter Internacional, especializado em recrutamento compatível com sistemas ATS (Workday, Greenhouse, Taleo, Lever).
${customInstructionBlock}
O candidato enviou um currículo antigo / texto bruto / notas de carreira / histórico do LinkedIn, e forneceu também a descrição da vaga pretendida (Requisitos e Responsabilidades).

REGRA INVIOLÁVEL — PRESERVAÇÃO 100% INTEGRAL (ZERO OMISSÃO):
- É ESTRITAMENTE PROIBIDO omitir, eliminar, ignorar ou suprimir QUALQUER informação real que já existia no CV antigo do candidato (experiências, responsabilidades/bullets, formações académicas, certificações, cursos, projetos, prémios, publicações, voluntariado, competências, ferramentas, idiomas ou referências).
- Adaptar à vaga significa: MELHORAR a redação, priorizar a ordem/ênfase e destacar palavras-chave reais compatíveis com a vaga — NUNCA apagar ou reduzir o histórico existente do candidato.
- NÃO invente empregos, empresas, cursos, diplomas, datas, idiomas, métricas numéricas falsas ou contactos fictícios. Se algum campo opcional não existir no CV original, deixe string vazia "" ou lista vazia [].

Padrão Institucional Alvo: ${targetStandard || 'Padrão Corporativo Internacional & Executivo'}.

DADOS BRUTOS / CV ANTIGO DO CANDIDATO:
${trimmedRawInfo}
${candidateLinkedIn ? `Perfil / Link do LinkedIn: ${candidateLinkedIn}` : ''}
${enrichedLinkedInContext ? `\nDADOS EXTRAÍDOS DO LINKEDIN:\n${enrichedLinkedInContext}` : ''}

DESCRIÇÃO DA VAGA / REQUISITOS:
${cleanJobDesc}

DIRETRIZES DE EXTRAÇÃO EXAUSTIVA E ADAPTAÇÃO À VAGA:
1. Dados Pessoais: Extraia exatamente Nome Completo, Título Profissional (pode alinhar subtilmente ao alvo mantendo fidelidade ao perfil real), Localização, Telefone, E-mail, LinkedIn e Website (se algum faltar nos dados originais, use "").
2. Resumo Executivo (Summary): Reescreva em 4 a 6 linhas alinhado à vaga, preservando todos os factos, anos de experiência e conquistas reais do candidato.
3. Competências Principais (Core Competencies): Preserve 100% das competências, tecnologias, softwares e metodologias do CV original (sem omitir nenhuma e sem limite artificial de 5-6 categorias), destacando primeiro as mais relevantes para a vaga.
4. Experiência Profissional: Liste TODAS as experiências encontradas no CV original (sem omitir NENHUMA, mesmo as mais antigas ou de outras áreas!) em ordem cronológica reversa, mantendo empresas, cargos, períodos, locais e áreas reais. Preserve TODOS os bullet points/responsabilidades/realizações originais de cada cargo (sem cortar quantidade!), melhorando a formulação e destacando o impacto compatível com a vaga (Google XYZ apenas com factos reais do candidato).
5. Formação Académica (educations[]): Liste 100% dos graus, cursos, diplomas, instituições, períodos e honras/notas/teses encontrados — nunca omita nenhuma formação.
6. Certificações, Cursos, Projetos, Prémios, Publicações, Voluntariado e Outros (trainings[]): Extraia ABSOLUTAMENTE TUDO o que constar no CV antigo (incluindo carta de condução, registos profissionais, workshops, projetos, voluntariado, prémios, etc.) em itens individuais.
7. Idiomas (languages[]): Liste TODOS os idiomas e respetivos níveis exatamente como constam no CV antigo. Se não houver idiomas informados, retorne [].
8. Referências (references[]): Preserve TODAS as referências do CV antigo com Nome, Entidade/Cargo e Contacto. Se não houver referências, retorne [].

Responda ESTRITAMENTE em formato JSON com esta estrutura exata:
{
  "personalDetails": {
    "name": "Nome Completo",
    "title": "Título Profissional alinhado",
    "location": "Cidade, País ou vazio",
    "phone": "Telefone real ou vazio",
    "email": "Email real ou vazio",
    "linkedin": "LinkedIn real ou vazio",
    "website": "Website real ou vazio"
  },
  "summary": "Texto do resumo aprimorado e adaptado à vaga sem omitir factos reais...",
  "competencies": [
    { "id": "comp-1", "category": "Nome da Competência", "description": "TODAS as competências e ferramentas desta categoria" }
  ],
  "experiences": [
    {
      "id": "exp-1",
      "company": "Organização / Empresa real",
      "role": "Cargo real",
      "period": "Período real",
      "location": "Local real ou vazio",
      "donor": "Área / Unidade de Negócio se houver",
      "highlights": ["Todos os pontos originais aprimorados e alinhados à vaga, sem omitir nenhum"]
    }
  ],
  "educations": [
    { "id": "edu-1", "degree": "Grau / Curso completo", "institution": "Universidade / Instituição", "period": "Anos", "gpaOrHonors": "Honras se houver" }
  ],
  "trainings": ["Cada certificação, curso, projeto, prémio, publicação, voluntariado ou informação adicional"],
  "languages": [
    { "language": "Idioma real", "level": "Nível de proficiência real" }
  ],
  "references": [
    { "id": "ref-1", "name": "Nome", "institutionAndPosition": "Entidade e Cargo", "contact": "email ou telefone" }
  ],
  "atsInsights": {
    "scoreEstimate": 95,
    "matchedKeywords": ["palavra1", "palavra2"],
    "missingKeywords": ["palavra3"],
    "recommendations": ["recomendação estratégica 1", "recomendação estratégica 2"]
  }
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        {
          responseMimeType: 'application/json',
          maxOutputTokens: 16384,
          ...(typeof resolvedRawPrompt?.temperature === 'number'
            ? { temperature: resolvedRawPrompt.temperature }
            : {})
        },
        resolvedRawPrompt
      );

      const parsed = parseAiJson(response.text);
      incrementUserCvGeneratedRecord(req, 1);
      recordServerTelemetry({ type: 'resume_started' });
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'rawImport',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/generate-from-raw:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Erro ao estruturar currículo via IA. A usar analisador inteligente.'),
        fallback: true
      });
    }
  });

  // AI Cover Letter endpoint with language support
  app.post('/api/cover-letter', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { cvData, jobDescription, recipientName, organizationName, language, adminPromptConfig } = req.body;
      const promptSafeCvData = stripBinaryFromCvData(cvData);
      if (isOversizedJsonPayload(promptSafeCvData, 90_000)) {
        return res.status(413).json({ error: 'Os dados do currículo excedem o limite permitido.' });
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true,
          fallback: true
        });
      }

      if (!ai) {
        return res.status(503).json({
          error: 'Chave GEMINI_API_KEY não configurada no servidor.',
          fallback: true
        });
      }
      const usageCheck = trackAuthenticatedAiUsage(req, 'coverLetter');
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const resolvedCoverPrompt = resolveServerPromptConfig('coverLetter', adminPromptConfig);
      const candidateName = cvData?.personalDetails?.name || cvData?.name || 'Candidato Executivo';
      const candidateTitle = cvData?.personalDetails?.title || cvData?.title || 'Especialista Sênior';
      const candidateContacts = [
        cvData?.personalDetails?.email || cvData?.email,
        cvData?.personalDetails?.phone || cvData?.phone,
        cvData?.personalDetails?.location || cvData?.location,
        cvData?.personalDetails?.linkedin || cvData?.linkedin
      ].filter(Boolean).join(' | ');

      const prompt = `
Você é um consultor executivo sênior de Recursos Humanos especializado em cartas de motivação e apresentação de alto nível para grandes corporações, empresas de consultoria e posições executivas globais.
${resolvedCoverPrompt?.systemInstruction ? `\nDIRETRIZ PERSONALIZADA DO ADMINISTRADOR:\n${resolvedCoverPrompt.systemInstruction}\n` : ''}Escreva uma Carta de Apresentação / Motivação Estratégica formal no idioma: ${language || 'English (Inglês)'}.

DADOS DO CANDIDATO:
Nome: ${candidateName}
Título: ${candidateTitle}
Contactos: ${candidateContacts}
Organização Alvo: ${organizationName || 'Selection Committee / Hiring Team'}
Destinatário: ${recipientName || 'Dear Hiring Committee'}

DESCRIÇÃO DA VAGA / REQUISITOS:
${jobDescription || 'Posição de Liderança Executiva, Gestão ou Especialista Sênior'}

Resumo Profissional do Candidato:
${cvData?.summary || ''}

Experiências Principais do Candidato:
${JSON.stringify(cvData?.experiences || [], null, 2)}

DIRETRIZES DA CARTA:
1. Cabeçalho formal executivo internacional com data e identificação.
2. Abertura afirmativa declarando com entusiasmo a candidatura e o alinhamento com a visão da organização.
3. Demonstração de autoridade profissional direta baseada nas realizações reais presentes no histórico do candidato (liderança de equipas, alcance de metas, eficiência operacional, projetos estratégicos).
4. Conexão explícita entre as competências do candidato e os desafios prioritários da vaga.
5. Conclusão cortês com convite para entrevista técnica e agradecimento.

Responda ESTRITAMENTE em JSON:
{
  "subject": "Application for the position of...",
  "letterBody": "Full letter text formatted in clear paragraphs with proper spacing",
  "keySellingPoints": ["point 1", "point 2", "point 3"]
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        {
          responseMimeType: 'application/json',
          ...(typeof resolvedCoverPrompt?.temperature === 'number'
            ? { temperature: resolvedCoverPrompt.temperature }
            : {})
        },
        resolvedCoverPrompt
      );

      const parsed = parseAiJson(response.text);
      incrementUserCvGeneratedRecord(req, 1);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'coverLetter',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/cover-letter:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Erro temporário ao gerar carta de apresentação com IA.'),
        fallback: true
      });
    }
  });

  // Ultra-fast translation runner prioritizing gemini-3.5-flash-lite (Interactions API, minimal thinking)
  // with short per-model timeouts and clean fallback chain (never stalls for 70-100s).
  async function runFastTranslationJson<T = any>(params: {
    systemInstruction: string;
    prompt: string;
    schema: Record<string, any>;
    temperature?: number;
    validate?: (parsed: any) => boolean;
  }): Promise<{ data: T; model: string; latencyMs: number; outputLength: number }> {
    if (!ai) {
      throw new Error('GEMINI_API_KEY não configurada no servidor.');
    }

    type CandidateSpec = {
      model: string;
      mode: 'interactions' | 'generateContent';
      timeoutMs: number;
      thinkingLevel?: 'minimal' | 'low';
    };

    const allCandidates: CandidateSpec[] = [
      { model: 'gemini-3.5-flash-lite', mode: 'interactions', timeoutMs: 12000, thinkingLevel: 'minimal' },
      { model: 'gemini-3.1-flash-lite', mode: 'generateContent', timeoutMs: 14000 },
      { model: 'gemini-helium', mode: 'interactions', timeoutMs: 15000, thinkingLevel: 'minimal' }
    ];

    const now = Date.now();
    const healthy = allCandidates.filter((c) => (modelCooldownUntil.get(c.model) || 0) <= now);
    const cooled = allCandidates.filter((c) => (modelCooldownUntil.get(c.model) || 0) > now);
    const candidates = [...healthy, ...cooled];

    let lastError: any = null;
    for (const spec of candidates) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | null = null;
      const startedAt = Date.now();
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            const timeoutErr: any = new Error(`Timeout (${spec.timeoutMs}ms) calling ${spec.model}`);
            timeoutErr.isTimeout = true;
            reject(timeoutErr);
          }, spec.timeoutMs);
        });

        let rawText = '';
        if (spec.mode === 'interactions') {
          const callPromise = ai.interactions.create({
            model: spec.model,
            input: params.prompt,
            system_instruction: params.systemInstruction,
            generation_config: {
              ...(spec.thinkingLevel ? { thinking_level: spec.thinkingLevel } : {})
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.schema
            },
            store: false
          });
          const interaction = await Promise.race([callPromise, timeoutPromise]);
          rawText = interaction.output_text || '';
        } else {
          const callPromise = ai.models.generateContent({
            model: spec.model,
            contents: `${params.systemInstruction}\n\n${params.prompt}`,
            config: {
              responseMimeType: 'application/json',
              abortSignal: controller.signal,
              ...(typeof params.temperature === 'number' ? { temperature: params.temperature } : {})
            }
          });
          const res = await Promise.race([callPromise, timeoutPromise]);
          rawText = res.text || '';
        }

        const parsed = parseAiJson<T>(rawText);
        if (params.validate && !params.validate(parsed)) {
          throw new Error(`Resposta JSON de tradução incompleta do modelo ${spec.model}.`);
        }

        const latencyMs = Date.now() - startedAt;
        modelCooldownUntil.delete(spec.model);
        recordModelStat(spec.model, latencyMs, true);
        return { data: parsed, model: spec.model, latencyMs, outputLength: rawText.length };
      } catch (err: any) {
        lastError = err;
        const latencyMs = Date.now() - startedAt;
        recordModelStat(spec.model, latencyMs, false, err?.message || String(err));
        const msg = String(err?.message || '');
        const isRetryable =
          err?.isTimeout ||
          err?.name === 'AbortError' ||
          msg.includes('Timeout') ||
          msg.includes('abort') ||
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('404') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('incompleta') ||
          err instanceof SyntaxError;
        if (isRetryable) {
          if (err?.isTimeout || msg.includes('503') || msg.includes('429') || msg.includes('404')) {
            modelCooldownUntil.set(spec.model, Date.now() + 45_000);
          }
          continue;
        }
        throw err;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    const finalErr: any = lastError || new Error('A tradução demorou mais do que o esperado. Por favor, tente novamente.');
    if (finalErr?.isTimeout || String(finalErr?.message || '').includes('Timeout')) {
      const e: any = new Error('A tradução demorou mais do que o esperado (tempo esgotado). Por favor, tente novamente.');
      e.statusCode = 504;
      throw e;
    }
    throw finalErr;
  }

  // Dedicated AI Translation endpoint for Cover Letters & CV text
  app.post('/api/translate-letter', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { text, targetLanguage, adminPromptConfig } = req.body;

      if (!text || !String(text).trim()) {
        return res.status(400).json({ error: 'Texto da carta não fornecido.' });
      }
      if (String(text).length > 25000) {
        return res.status(400).json({ error: 'O texto excede o limite permitido para tradução.' });
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true,
          fallback: true
        });
      }

      if (!ai) {
        return res.status(503).json({
          error: 'Serviço de tradução IA indisponível: configure GEMINI_API_KEY no servidor.',
          fallback: true
        });
      }
      const usageCheck = trackAuthenticatedAiUsage(req, 'coverLetter');
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      const resolvedTranslatePrompt = resolveServerPromptConfig('translateDoc', adminPromptConfig);
      const langMap: Record<string, string> = {
        pt: 'Portuguese (Português Corporativo e Executivo Formal)',
        en: 'English (International Executive & Corporate Standard)',
        es: 'Spanish (Español Ejecutivo Internacional)',
        fr: 'French (Français Exécutif et Formel)',
        de: 'German (Deutsch - Formelles Geschäfts- und Führungsdeutsch)',
        it: 'Italian (Italiano Esecutivo e Formale)'
      };
      const targetLangName = langMap[String(targetLanguage || '').toLowerCase()] || targetLanguage || 'English';

      const systemInstruction = [
        'You are a fast, precise executive translator for corporate cover letters.',
        resolvedTranslatePrompt?.systemInstruction || '',
        `Translate EVERY sentence, header label, salutation, body paragraph, closing, and job title into ${targetLangName}.`,
        'Preserve personal names, company names, phone numbers, emails, URLs, acronyms (ATS, KPI, OKR, P&L, M&A, NPS, ERP, ROI), metrics, and paragraph breaks exactly.',
        'Respond strictly in JSON matching {"translatedText": "..."}.'
      ]
        .filter(Boolean)
        .join(' ');

      const prompt = `Target language: ${targetLangName}\n\nCover letter:\n${String(text)}`;
      const result = await runFastTranslationJson<{ translatedText?: string }>({
        systemInstruction,
        prompt,
        schema: {
          type: 'object',
          properties: {
            translatedText: { type: 'string' }
          },
          required: ['translatedText']
        },
        temperature: resolvedTranslatePrompt?.temperature,
        validate: (p) => typeof p?.translatedText === 'string' && p.translatedText.trim().length > 0
      });

      const translatedText = result.data?.translatedText?.trim();
      if (!translatedText) {
        return res.status(502).json({ error: 'A IA não retornou o texto traduzido da carta.' });
      }
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'coverLetter',
        tokens: Math.ceil((prompt.length + result.outputLength) / 4)
      });
      return res.json({ translatedText });
    } catch (err: any) {
      console.error('Erro na rota /api/translate-letter:', err);
      const status = Number(err?.statusCode) === 504 ? 504 : 500;
      return res.status(status).json({ error: sanitizeAiErrorMessage(err, 'Falha ao traduzir a carta.') });
    }
  });

  // -------------------------------------------------------------
  // DEDICATED FULL CV TRANSLATION ENDPOINT
  // Extracts unique user-written strings, translates compactly via gemini-3.5-flash-lite,
  // and maps them deterministically back to CVData (fast & zero structural corruption).
  // -------------------------------------------------------------
  app.post('/api/translate-cv', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { cvData, targetLanguage, adminPromptConfig } = req.body;

      if (!cvData) {
        return res.status(400).json({ error: 'Dados do currículo não fornecidos.' });
      }
      if (isOversizedJsonPayload(stripBinaryFromCvData(cvData), 90_000)) {
        return res.status(413).json({ error: 'Os dados do currículo excedem o tamanho máximo permitido para tradução.' });
      }

      const langMap: Record<string, string> = {
        en: 'English (US/UK Executive Standard)',
        es: 'Español (Estándar Ejecutivo Internacional)',
        fr: 'Français (Norme Internationale des Cadres Dirigeants)',
        de: 'Deutsch (Internationaler Führungs- und Akademikerstandard)',
        pt: 'Português (Padrão Corporativo de Alta Liderança)',
        it: 'Italiano (Standard Esecutivo Internazionale)'
      };

      const langKey = String(targetLanguage || 'en').toLowerCase();
      const targetLangName = langMap[langKey] || targetLanguage || 'English';

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true,
          fallback: true
        });
      }

      if (!ai) {
        return res.status(503).json({
          error: 'Serviço de tradução IA indisponível: configure GEMINI_API_KEY no servidor.',
          fallback: true
        });
      }
      const usageCheck = trackAuthenticatedAiUsage(req);
      if (usageCheck.authRequired || usageCheck.suspended || usageCheck.featureBlocked || usageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usageCheck);
      }

      // 1) Collect unique non-empty translatable strings while keeping exact positions
      const uniqueTexts: string[] = [];
      const textToIdx = new Map<string, number>();
      const register = (val: unknown): number | null => {
        if (typeof val !== 'string') return null;
        if (!val.trim()) return null;
        const existingIdx = textToIdx.get(val);
        if (existingIdx !== undefined) return existingIdx;
        const idx = uniqueTexts.length;
        textToIdx.set(val, idx);
        uniqueTexts.push(val);
        return idx;
      };

      const pd = cvData.personalDetails || {};
      const titleIdx = register(pd.title);
      const locationIdx = register(pd.location);
      const summaryIdx = register(cvData.summary);
      const aboutMeIdx = register(cvData.aboutMe);
      const quoteIdx = register(cvData.quote);

      const compRefs = Array.isArray(cvData.competencies)
        ? cvData.competencies.map((c: any) => ({
            category: register(c?.category),
            description: register(c?.description)
          }))
        : [];
      const expRefs = Array.isArray(cvData.experiences)
        ? cvData.experiences.map((e: any) => ({
            role: register(e?.role),
            period: register(e?.period),
            location: register(e?.location),
            donor: register(e?.donor),
            highlights: Array.isArray(e?.highlights) ? e.highlights.map((h: any) => register(h)) : []
          }))
        : [];
      const eduRefs = Array.isArray(cvData.educations)
        ? cvData.educations.map((ed: any) => ({
            degree: register(ed?.degree),
            period: register(ed?.period),
            gpaOrHonors: register(ed?.gpaOrHonors)
          }))
        : [];
      const trainingRefs = Array.isArray(cvData.trainings)
        ? cvData.trainings.map((t: any) => register(t))
        : [];
      const langRefs = Array.isArray(cvData.languages)
        ? cvData.languages.map((l: any) => ({
            language: register(l?.language),
            level: register(l?.level)
          }))
        : [];
      const refRefs = Array.isArray(cvData.references)
        ? cvData.references.map((r: any) => ({
            institutionAndPosition: register(r?.institutionAndPosition)
          }))
        : [];
      const projectRefs = Array.isArray(cvData.projects)
        ? cvData.projects.map((p: any) => ({
            title: register(p?.title),
            period: register(p?.period),
            description: register(p?.description),
            metricLabel: register(p?.metricLabel)
          }))
        : [];
      const interestRefs = Array.isArray(cvData.interests)
        ? cvData.interests.map((it: any) => ({
            label: register(it?.label)
          }))
        : [];

      if (uniqueTexts.length === 0) {
        return res.json({ translatedCV: cvData });
      }

      const resolvedTranslatePrompt = resolveServerPromptConfig('translateDoc', adminPromptConfig);
      const systemInstruction = [
        `You are a fast, elite executive CV translator. Translate every string in the input array into ${targetLangName} (code: ${langKey}).`,
        resolvedTranslatePrompt?.systemInstruction || '',
        'Rules: Keep the EXACT same array length and index order. Do NOT merge, split, drop, or add items.',
        'Translate ALL user-written content including titles, availability/mobility phrases, summaries, competencies, roles, periods (e.g. "Presente"->"Present"), highlights, degrees, trainings, language names & levels, and positions.',
        'Keep numbers, percentages, currencies, proper brand/company names, and acronyms (P&L, KPI, OKR, ROI, NPS, M&A, ERP, AWS, Python) intact.',
        'Respond strictly in JSON: {"translations": ["..."]}.'
      ]
        .filter(Boolean)
        .join(' ');

      // 2) Split large CVs into parallel batches so even long executive CVs finish in ~1.5-3s
      const BATCH_SIZE = 40;
      const batches: string[][] = [];
      for (let i = 0; i < uniqueTexts.length; i += BATCH_SIZE) {
        batches.push(uniqueTexts.slice(i, i + BATCH_SIZE));
      }

      let totalInputChars = 0;
      let totalOutputChars = 0;
      const batchResults = await Promise.all(
        batches.map(async (batch) => {
          const prompt = `Target: ${targetLangName} (${langKey}). Item count: ${batch.length}.\nInput JSON array:\n${JSON.stringify(batch)}`;
          totalInputChars += prompt.length;
          const out = await runFastTranslationJson<{ translations?: string[] }>({
            systemInstruction,
            prompt,
            schema: {
              type: 'object',
              properties: {
                translations: {
                  type: 'array',
                  items: { type: 'string' }
                }
              },
              required: ['translations']
            },
            temperature: resolvedTranslatePrompt?.temperature,
            validate: (p) =>
              Array.isArray(p?.translations) && p.translations.length === batch.length
          });
          totalOutputChars += out.outputLength;
          return out.data.translations!.map((item, idx) =>
            typeof item === 'string' && item.trim() ? item : batch[idx]
          );
        })
      );

      const translatedTexts = batchResults.flat();
      const pick = (idx: number | null, fallback: any) =>
        idx !== null && typeof translatedTexts[idx] === 'string' ? translatedTexts[idx] : fallback;

      recordServerTelemetry({
        type: 'ai_called',
        feature: 'aiTailor',
        tokens: Math.ceil((totalInputChars + totalOutputChars) / 4)
      });

      // 3) Deterministically rebuild CVData preserving all immutable IDs, contacts, brands & styling
      const mergedCV = {
        ...cvData,
        personalDetails: {
          ...cvData.personalDetails,
          title: pick(titleIdx, pd.title),
          location: pick(locationIdx, pd.location),
          name: pd.name || '',
          phone: pd.phone || '',
          email: pd.email || '',
          linkedin: pd.linkedin || '',
          website: pd.website || '',
          photoUrl: pd.photoUrl,
          showPhoto: pd.showPhoto
        },
        summary: pick(summaryIdx, cvData.summary),
        ...(cvData.aboutMe !== undefined ? { aboutMe: pick(aboutMeIdx, cvData.aboutMe) } : {}),
        ...(cvData.quote !== undefined ? { quote: pick(quoteIdx, cvData.quote) } : {}),
        competencies: Array.isArray(cvData.competencies)
          ? cvData.competencies.map((c: any, i: number) => ({
              ...c,
              category: pick(compRefs[i]?.category, c.category),
              description: pick(compRefs[i]?.description, c.description)
            }))
          : cvData.competencies,
        experiences: Array.isArray(cvData.experiences)
          ? cvData.experiences.map((exp: any, i: number) => ({
              ...exp,
              role: pick(expRefs[i]?.role, exp.role),
              period: pick(expRefs[i]?.period, exp.period),
              ...(exp.location !== undefined ? { location: pick(expRefs[i]?.location, exp.location) } : {}),
              ...(exp.donor !== undefined ? { donor: pick(expRefs[i]?.donor, exp.donor) } : {}),
              highlights: Array.isArray(exp.highlights)
                ? exp.highlights.map((h: any, j: number) => pick(expRefs[i]?.highlights?.[j], h))
                : exp.highlights
            }))
          : cvData.experiences,
        educations: Array.isArray(cvData.educations)
          ? cvData.educations.map((edu: any, i: number) => ({
              ...edu,
              degree: pick(eduRefs[i]?.degree, edu.degree),
              period: pick(eduRefs[i]?.period, edu.period),
              ...(edu.gpaOrHonors !== undefined ? { gpaOrHonors: pick(eduRefs[i]?.gpaOrHonors, edu.gpaOrHonors) } : {})
            }))
          : cvData.educations,
        trainings: Array.isArray(cvData.trainings)
          ? cvData.trainings.map((t: any, i: number) => pick(trainingRefs[i], t))
          : cvData.trainings,
        languages: Array.isArray(cvData.languages)
          ? cvData.languages.map((l: any, i: number) => ({
              ...l,
              language: pick(langRefs[i]?.language, l.language),
              level: pick(langRefs[i]?.level, l.level)
            }))
          : cvData.languages,
        references: Array.isArray(cvData.references)
          ? cvData.references.map((r: any, i: number) => ({
              ...r,
              institutionAndPosition: pick(refRefs[i]?.institutionAndPosition, r.institutionAndPosition)
            }))
          : cvData.references,
        ...(Array.isArray(cvData.projects)
          ? {
              projects: cvData.projects.map((p: any, i: number) => ({
                ...p,
                title: pick(projectRefs[i]?.title, p.title),
                ...(p.period !== undefined ? { period: pick(projectRefs[i]?.period, p.period) } : {}),
                description: pick(projectRefs[i]?.description, p.description),
                ...(p.metricLabel !== undefined ? { metricLabel: pick(projectRefs[i]?.metricLabel, p.metricLabel) } : {})
              }))
            }
          : {}),
        ...(Array.isArray(cvData.interests)
          ? {
              interests: cvData.interests.map((it: any, i: number) => ({
                ...it,
                label: pick(interestRefs[i]?.label, it.label)
              }))
            }
          : {}),
        templateStyle: cvData.templateStyle,
        accentColor: cvData.accentColor,
        headerColor: cvData.headerColor,
        barColor: cvData.barColor,
        fontFamily: cvData.fontFamily,
        sectionOrder: cvData.sectionOrder,
        sectionVisibility: cvData.sectionVisibility
      };

      return res.json({ translatedCV: mergedCV });
    } catch (err: any) {
      console.error('Erro na rota /api/translate-cv:', err);
      const status = Number(err?.statusCode) === 504 ? 504 : 500;
      return res.status(status).json({ error: sanitizeAiErrorMessage(err, 'Falha ao traduzir o currículo.') });
    }
  });

  // -------------------------------------------------------------
  // AI CHAT SERVERLESS ROUTE (/api/chat) & CV ASSISTANT COPILOT
  // Strictly gated to authenticated paid subscribers (5/day Pro, 50/day Executive VIP)
  // -------------------------------------------------------------
  const CHAT_MAX_HISTORY_MESSAGES = 8;

  function isInvalidApiKeyError(err: any): boolean {
    const msg = String(err?.message || '').toUpperCase();
    const status = Number(err?.status || err?.code || 0);
    return (
      status === 401 ||
      status === 403 ||
      (status === 400 && (msg.includes('API KEY') || msg.includes('API_KEY'))) ||
      msg.includes('API_KEY_INVALID') ||
      msg.includes('INVALID API KEY') ||
      msg.includes('API KEY NOT VALID')
    );
  }

  async function callGeminiFlashLite(params: {
    apiKey: string;
    prompt: string;
    responseSchema?: any;
    wantJson: boolean;
    timeoutMs?: number;
  }): Promise<string> {
    const client = new GoogleGenAI({
      apiKey: params.apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    const config: Record<string, any> = {};
    if (params.wantJson) {
      config.responseMimeType = 'application/json';
      if (params.responseSchema) {
        config.responseSchema = params.responseSchema;
      }
    }
    const timeoutMs = params.timeoutMs ?? 15000;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const result = await Promise.race([
        client.models.generateContent({
          model: 'gemini-2.5-flash-lite',
          contents: params.prompt,
          config: Object.keys(config).length > 0 ? config : undefined
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Timeout (${timeoutMs}ms) calling gemini-2.5-flash-lite`)), timeoutMs);
        })
      ]);
      const text = typeof result?.text === 'string' ? result.text.trim() : '';
      if (!text) throw new Error('Resposta vazia do gemini-2.5-flash-lite.');
      return text;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function callOpenAiCompatibleChat(params: {
    url: string;
    apiKey: string;
    model: string;
    systemPrompt: string;
    messages: Array<{ role: 'user' | 'assistant'; text: string }>;
    wantJson: boolean;
    extraHeaders?: Record<string, string>;
    allowResponseFormat?: boolean;
  }): Promise<string> {
    const payloadMessages = [
      { role: 'system', content: params.systemPrompt },
      ...params.messages.map((m) => ({
        role: m.role,
        content: m.text
      }))
    ];

    const doFetch = async (useJsonFormat: boolean) => {
      const body: Record<string, any> = {
        model: params.model,
        messages: payloadMessages,
        temperature: 0.5,
        max_tokens: 1200
      };
      if (useJsonFormat) {
        body.response_format = { type: 'json_object' };
      }
      const resp = await fetch(params.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.apiKey}`,
          ...(params.extraHeaders || {})
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        const err: any = new Error(`${params.model} HTTP ${resp.status}: ${errBody.slice(0, 220)}`);
        err.status = resp.status;
        throw err;
      }
      const json: any = await resp.json();
      const content = json?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new Error(`Resposta vazia de ${params.model}.`);
      }
      return content.trim();
    };

    try {
      return await doFetch(Boolean(params.wantJson && params.allowResponseFormat));
    } catch (err: any) {
      // Retry once without strict response_format if the provider rejects JSON mode
      if (params.wantJson && params.allowResponseFormat && err?.status === 400) {
        return await doFetch(false);
      }
      throw err;
    }
  }

  function safeParseChatJson(rawText: string): Record<string, any> | null {
    const cleaned = String(rawText || '').trim();
    if (!cleaned) return null;
    try {
      const parsed = parseAiJson<Record<string, any>>(cleaned);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // ignore parse failure and fall back to plain text wrapper
    }
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // ignore
      }
    }
    return null;
  }

  async function handleChatRequest(req: express.Request, res: express.Response) {
    try {
      const { messages, cvData, jobDescription, language } = req.body || {};

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'Envie pelo menos uma mensagem para conversar com o assistente.' });
      }

      // Token optimization: keep ONLY the last 8 messages sent to AI
      const sanitizedMessages = messages
        .slice(-CHAT_MAX_HISTORY_MESSAGES)
        .filter(
          (m: any) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof (m.text ?? m.content) === 'string' &&
            String(m.text ?? m.content).trim()
        )
        .map((m: any) => ({
          role: m.role as 'user' | 'assistant',
          text: String(m.text ?? m.content).trim().slice(0, 3000)
        }));

      const lastUserMessage = [...sanitizedMessages].reverse().find((m) => m.role === 'user');
      if (!lastUserMessage) {
        return res.status(400).json({ error: 'A mensagem do utilizador está vazia.' });
      }

      // Strict login + active paid plan + shared daily AI quota (Pro: 5/day, Executive: 50/day)
      const preUsageCheck = trackAuthenticatedAiUsage(req, undefined, { dryRun: true });
      if (preUsageCheck.authRequired || preUsageCheck.suspended || preUsageCheck.featureBlocked || preUsageCheck.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, preUsageCheck);
      }

      if (isAiGloballyPaused()) {
        return res.status(503).json({
          error: 'Os recursos de Inteligência Artificial estão temporariamente pausados pelo administrador.',
          aiPaused: true
        });
      }

      // Optional user-supplied Gemini API key (only used as LLM transport after login/plan/daily quota pass)
      const rawUserGeminiKey = req.headers['x-user-gemini-api-key'];
      const userGeminiKey =
        typeof rawUserGeminiKey === 'string' && rawUserGeminiKey.trim().length >= 15
          ? rawUserGeminiKey.trim().slice(0, 200)
          : '';

      const wantCvStructured = Boolean(cvData && typeof cvData === 'object');
      const langNames: Record<string, string> = {
        pt: 'Português',
        en: 'English',
        es: 'Español',
        fr: 'Français',
        de: 'Deutsch',
        it: 'Italiano'
      };
      const fallbackLang = langNames[String(language || 'pt')] || 'Português';
      const safeJobDescription =
        typeof jobDescription === 'string' ? jobDescription.trim().slice(0, 6000) : '';

      const conversationHistoryText = sanitizedMessages
        .map((m) => `${m.role === 'user' ? 'UTILIZADOR' : 'ASSISTENTE'}: ${m.text}`)
        .join('\n\n');

      let systemPrompt = '';
      let geminiFullPrompt = '';
      let responseSchema: any = undefined;

      if (wantCvStructured) {
        const safePersonal =
          cvData.personalDetails && typeof cvData.personalDetails === 'object'
            ? {
                name: String(cvData.personalDetails.name || '').slice(0, 200),
                title: String(cvData.personalDetails.title || '').slice(0, 200),
                location: String(cvData.personalDetails.location || '').slice(0, 200),
                phone: String(cvData.personalDetails.phone || '').slice(0, 80),
                email: String(cvData.personalDetails.email || '').slice(0, 160),
                linkedin: String(cvData.personalDetails.linkedin || '').slice(0, 200),
                website: String(cvData.personalDetails.website || '').slice(0, 200)
              }
            : {};

        const compactCvSnapshot = {
          personalDetails: safePersonal,
          summary: typeof cvData.summary === 'string' ? cvData.summary.slice(0, 3000) : '',
          competencies: Array.isArray(cvData.competencies) ? cvData.competencies.slice(0, 15) : [],
          experiences: Array.isArray(cvData.experiences) ? cvData.experiences.slice(0, 12) : [],
          educations: Array.isArray(cvData.educations) ? cvData.educations.slice(0, 10) : [],
          trainings: Array.isArray(cvData.trainings) ? cvData.trainings.slice(0, 15) : [],
          languages: Array.isArray(cvData.languages) ? cvData.languages.slice(0, 12) : [],
          referencesCount: Array.isArray(cvData.references) ? cvData.references.length : 0
        };

        systemPrompt = `
Você é o Assistente Estratégico de Carreira e Currículos do ResumeSpec — um especialista sénior em recrutamento, sistemas ATS e posicionamento profissional, com conversa natural, clara e colaborativa.

IDIOMA:
- Responda no mesmo idioma da última mensagem do utilizador (se ambíguo, use ${fallbackLang}).

SUA MISSÃO NA CONVERSA:
1. Conversar livremente com o utilizador sobre a vaga que deseja candidatar-se, área/função, empresa, objetivos, experiências ou dúvidas de carreira.
2. Analisar o currículo atual do utilizador e a vaga alvo (se já existir ou tiver sido descrita agora) para sugerir o que preencher/otimizar a seguir e fazer 1 ou 2 perguntas diretas quando faltarem factos reais (SEM inventar datas, empresas ou métricas falsas).
3. Aplicar alterações reais ao currículo (via \`cvPatch\`) quando o utilizador fornecer novos dados ou pedir para reescrever/melhorar/adaptar o CV.
4. Se for apenas conversa exploratória sem pedido de alteração, defina \`cvPatch.hasChanges = false\`.

FORMATO DE RESPOSTA:
Responda EXCLUSIVAMENTE com JSON válido contendo as chaves:
- \`reply\`: string com a sua resposta ao utilizador.
- \`suggestedNextSection\`: 'jobTarget' | 'personalDetails' | 'summary' | 'competencies' | 'experiences' | 'educations' | 'trainings' | 'languages' | 'references' | 'none'.
- \`quickReplies\`: array com 2 ou 3 sugestões curtas (máx. 45 caracteres cada).
- \`cvPatch\`: objeto com \`hasChanges\` (boolean), \`changeSummary\` (array de strings) e, apenas quando aplicável, \`jobDescription\`, \`personalDetails\`, \`summary\`, \`competenciesAction\` ('keep'|'merge'|'replace'), \`competencies\`, \`experiencesAction\` ('keep'|'append'|'update'|'replace'), \`experiences\`, \`educationsAction\` ('keep'|'append'|'replace'), \`educations\`, \`trainingsAction\` ('keep'|'append'|'replace'), \`trainings\`, \`languagesAction\` ('keep'|'merge'|'replace'), \`languages\`.

ESTADO ATUAL DO CURRÍCULO (JSON):
${JSON.stringify(compactCvSnapshot, null, 2)}

VAGA ATUAL:
${safeJobDescription || '(Nenhuma vaga específica definida ainda)'}
        `.trim();

        geminiFullPrompt = `${systemPrompt}\n\nHISTÓRICO DA CONVERSA:\n${conversationHistoryText}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestedNextSection: { type: Type.STRING },
            quickReplies: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            cvPatch: {
              type: Type.OBJECT,
              properties: {
                hasChanges: { type: Type.BOOLEAN },
                changeSummary: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                jobDescription: { type: Type.STRING },
                personalDetails: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    title: { type: Type.STRING },
                    location: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    email: { type: Type.STRING },
                    linkedin: { type: Type.STRING },
                    website: { type: Type.STRING }
                  }
                },
                summary: { type: Type.STRING },
                competenciesAction: { type: Type.STRING },
                competencies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: { type: Type.STRING },
                      description: { type: Type.STRING }
                    },
                    required: ['category', 'description']
                  }
                },
                experiencesAction: { type: Type.STRING },
                experiences: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      company: { type: Type.STRING },
                      role: { type: Type.STRING },
                      period: { type: Type.STRING },
                      location: { type: Type.STRING },
                      donor: { type: Type.STRING },
                      highlights: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                      }
                    },
                    required: ['company', 'role', 'period', 'highlights']
                  }
                },
                educationsAction: { type: Type.STRING },
                educations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      degree: { type: Type.STRING },
                      institution: { type: Type.STRING },
                      period: { type: Type.STRING },
                      gpaOrHonors: { type: Type.STRING }
                    },
                    required: ['degree', 'institution', 'period']
                  }
                },
                trainingsAction: { type: Type.STRING },
                trainings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                languagesAction: { type: Type.STRING },
                languages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      language: { type: Type.STRING },
                      level: { type: Type.STRING }
                    },
                    required: ['language', 'level']
                  }
                }
              },
              required: ['hasChanges', 'changeSummary']
            }
          },
          required: ['reply', 'suggestedNextSection', 'quickReplies', 'cvPatch']
        };
      } else {
        systemPrompt = `Você é um assistente de carreira, currículos e recrutamento do ResumeSpec. Responda de forma clara, objetiva e útil no mesmo idioma da última mensagem do utilizador (padrão: ${fallbackLang}).`;
        geminiFullPrompt = `${systemPrompt}\n\nHISTÓRICO DA CONVERSA:\n${conversationHistoryText}`;
      }

      let rawOutputText = '';
      let usedProvider: 'gemini-user' | 'gemini' | 'groq' | 'openrouter' | '' = '';
      let usedModel = '';

      // 0. Priority: User-supplied Gemini API Key (BYOK from browser header, never logged/saved)
      if (userGeminiKey) {
        try {
          rawOutputText = await callGeminiFlashLite({
            apiKey: userGeminiKey,
            prompt: geminiFullPrompt,
            responseSchema,
            wantJson: wantCvStructured
          });
          usedProvider = 'gemini-user';
          usedModel = 'gemini-2.5-flash-lite';
        } catch (err: any) {
          if (isInvalidApiKeyError(err)) {
            return res.status(400).json({
              error:
                'A sua API Key pessoal do Gemini parece inválida ou sem permissão. Verifique-a nas configurações do chat ou remova-a para usar o serviço gratuito.',
              invalidUserKey: true
            });
          }
          // Transient/429 error on user key -> fall through to server free-tier stack
          console.warn('[chat] BYOK Gemini failed transiently; falling back to server providers.');
        }
      }

      // 1. Server GEMINI_API_KEY -> gemini-2.5-flash-lite
      const serverGeminiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!rawOutputText && serverGeminiKey) {
        try {
          rawOutputText = await callGeminiFlashLite({
            apiKey: serverGeminiKey,
            prompt: geminiFullPrompt,
            responseSchema,
            wantJson: wantCvStructured
          });
          usedProvider = 'gemini';
          usedModel = 'gemini-2.5-flash-lite';
        } catch (err: any) {
          console.warn(
            `[chat] Gemini fallback triggered (${err?.status || 'err'}):`,
            String(err?.message || '').slice(0, 140)
          );
        }
      }

      // 2. Groq -> llama-3.1-8b-instant
      const groqApiKey = (process.env.GROQ_API_KEY || '').trim();
      if (!rawOutputText && groqApiKey) {
        try {
          rawOutputText = await callOpenAiCompatibleChat({
            url: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: groqApiKey,
            model: 'llama-3.1-8b-instant',
            systemPrompt,
            messages: sanitizedMessages,
            wantJson: wantCvStructured,
            allowResponseFormat: true
          });
          usedProvider = 'groq';
          usedModel = 'llama-3.1-8b-instant';
        } catch (err: any) {
          console.warn(
            `[chat] Groq fallback triggered (${err?.status || 'err'}):`,
            String(err?.message || '').slice(0, 140)
          );
        }
      }

      // 3. OpenRouter -> meta-llama/llama-3.2-3b-instruct:free
      const openRouterApiKey = (process.env.OPENROUTER_API_KEY || '').trim();
      if (!rawOutputText && openRouterApiKey) {
        try {
          rawOutputText = await callOpenAiCompatibleChat({
            url: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: openRouterApiKey,
            model: 'meta-llama/llama-3.2-3b-instruct:free',
            systemPrompt,
            messages: sanitizedMessages,
            wantJson: wantCvStructured,
            allowResponseFormat: false,
            extraHeaders: {
              'HTTP-Referer': 'https://www.resumespec.com',
              'X-Title': 'ResumeSpec'
            }
          });
          usedProvider = 'openrouter';
          usedModel = 'meta-llama/llama-3.2-3b-instruct:free';
        } catch (err: any) {
          console.warn(
            `[chat] OpenRouter fallback failed (${err?.status || 'err'}):`,
            String(err?.message || '').slice(0, 140)
          );
        }
      }

      // 4. All providers failed -> return friendly HTTP 429 in Portuguese
      if (!rawOutputText) {
        return res.status(429).json({
          error:
            'O limite gratuito de IA foi atingido temporariamente em todos os servidores. Por favor, aguarde 1 minuto e tente novamente.',
          allProvidersFailed: true
        });
      }

      // Commit 1 call to the shared daily AI quota (chat + all AI tools combined)
      const committedUsage = trackAuthenticatedAiUsage(req);
      const effectiveDailyLimit = committedUsage.dailyLimit ?? preUsageCheck.dailyLimit ?? null;
      const effectiveDailyUsed = committedUsage.dailyUsed ?? (preUsageCheck.dailyUsed || 0) + 1;
      const remainingToday = committedUsage.dailyRemaining ?? null;

      recordServerTelemetry({
        type: 'ai_called',
        feature: 'aiTailor',
        tokens: Math.ceil((geminiFullPrompt.length + rawOutputText.length) / 4)
      });

      if (!wantCvStructured) {
        return res.json({
          reply: rawOutputText,
          provider: usedProvider,
          model: usedModel,
          dailyLimit: effectiveDailyLimit,
          dailyUsed: effectiveDailyUsed,
          remainingToday,
          usedOwnKey: usedProvider === 'gemini-user'
        });
      }

      const parsed = safeParseChatJson(rawOutputText);
      const safeReply =
        typeof parsed?.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : rawOutputText.trim() ||
            'Recebi a sua mensagem. Diga-me qual a vaga ou secção do currículo gostaria de melhorar agora.';

      const rawPatch = parsed?.cvPatch && typeof parsed.cvPatch === 'object' ? parsed.cvPatch : {};
      const normalizedPatch = {
        hasChanges: Boolean(rawPatch.hasChanges),
        changeSummary: Array.isArray(rawPatch.changeSummary)
          ? rawPatch.changeSummary.filter((s: any) => typeof s === 'string' && s.trim()).slice(0, 6)
          : [],
        ...(typeof rawPatch.jobDescription === 'string' && rawPatch.jobDescription.trim()
          ? { jobDescription: rawPatch.jobDescription.trim().slice(0, 6000) }
          : {}),
        ...(rawPatch.personalDetails && typeof rawPatch.personalDetails === 'object'
          ? { personalDetails: rawPatch.personalDetails }
          : {}),
        ...(typeof rawPatch.summary === 'string' && rawPatch.summary.trim()
          ? { summary: rawPatch.summary.trim() }
          : {}),
        competenciesAction: ['keep', 'merge', 'replace'].includes(rawPatch.competenciesAction)
          ? rawPatch.competenciesAction
          : 'keep',
        ...(Array.isArray(rawPatch.competencies) ? { competencies: rawPatch.competencies } : {}),
        experiencesAction: ['keep', 'append', 'update', 'replace'].includes(rawPatch.experiencesAction)
          ? rawPatch.experiencesAction
          : 'keep',
        ...(Array.isArray(rawPatch.experiences) ? { experiences: rawPatch.experiences } : {}),
        educationsAction: ['keep', 'append', 'replace'].includes(rawPatch.educationsAction)
          ? rawPatch.educationsAction
          : 'keep',
        ...(Array.isArray(rawPatch.educations) ? { educations: rawPatch.educations } : {}),
        trainingsAction: ['keep', 'append', 'replace'].includes(rawPatch.trainingsAction)
          ? rawPatch.trainingsAction
          : 'keep',
        ...(Array.isArray(rawPatch.trainings) ? { trainings: rawPatch.trainings } : {}),
        languagesAction: ['keep', 'merge', 'replace'].includes(rawPatch.languagesAction)
          ? rawPatch.languagesAction
          : 'keep',
        ...(Array.isArray(rawPatch.languages) ? { languages: rawPatch.languages } : {})
      };

      return res.json({
        reply: safeReply,
        suggestedNextSection:
          typeof parsed?.suggestedNextSection === 'string' ? parsed.suggestedNextSection : 'none',
        quickReplies: Array.isArray(parsed?.quickReplies)
          ? parsed.quickReplies.filter((q: any) => typeof q === 'string' && q.trim()).slice(0, 3)
          : [],
        cvPatch: normalizedPatch,
        provider: usedProvider,
        model: usedModel,
        dailyLimit: effectiveDailyLimit,
        dailyUsed: effectiveDailyUsed,
        remainingToday,
        usedOwnKey: usedProvider === 'gemini-user'
      });
    } catch (err: any) {
      console.error('Erro na rota /api/chat:', String(err?.message || err));
      return res.status(429).json({
        error:
          'O limite gratuito de IA foi atingido temporariamente. Por favor, aguarde 1 minuto e tente novamente.'
      });
    }
  }

  app.post('/api/chat', aiRateLimitMiddleware, handleChatRequest);
  app.post('/api/cv-assistant-chat', aiRateLimitMiddleware, handleChatRequest);


  // -------------------------------------------------------------
  // LINKEDIN FULL PROFILE EXTRACTION ENGINE (URL + HTML/JSON-LD + Google Search/URL Grounding + PDF/Text)
  // -------------------------------------------------------------
  function normalizeLinkedInUrl(rawInput: string): { normalizedUrl: string; slug: string } {
    let trimmed = String(rawInput || '').trim().slice(0, 500);
    if (!trimmed) return { normalizedUrl: '', slug: '' };
    if (!/^https?:\/\//i.test(trimmed)) {
      if (/linkedin\.com/i.test(trimmed)) {
        trimmed = `https://${trimmed.replace(/^\/+/, '')}`;
      } else if (/^in\/[a-zA-Z0-9_-]+/i.test(trimmed)) {
        trimmed = `https://www.linkedin.com/${trimmed}`;
      } else if (/^[a-zA-Z0-9-]{3,80}$/.test(trimmed)) {
        trimmed = `https://www.linkedin.com/in/${trimmed}`;
      }
    }
    const match = trimmed.match(/linkedin\.com\/in\/([^/?#]+)/i);
    const rawSlug = match ? decodeURIComponent(match[1]) : '';
    const cleanSlug = rawSlug.replace(/[^a-zA-Z0-9À-ÿ._-]/g, '');
    const normalizedUrl = cleanSlug
      ? `https://www.linkedin.com/in/${encodeURIComponent(cleanSlug)}/`
      : trimmed;
    return { normalizedUrl, slug: cleanSlug };
  }

  function decodeLinkedInHtmlEntities(input: string): string {
    return input
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
      .replace(/&nbsp;/g, ' ');
  }

  async function fetchLinkedInPublicProfileData(targetUrl: string): Promise<{
    status: 'public_html' | 'authwall_blocked' | 'not_found' | 'skipped';
    ogTitle: string;
    ogDescription: string;
    ogImage: string;
    jsonLdObjects: any[];
    visibleText: string;
  }> {
    if (!targetUrl) {
      return { status: 'skipped', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
    }

    try {
      let currentUrl = await assertSafeExternalUrl(targetUrl);
      if (!currentUrl.hostname.toLowerCase().endsWith('linkedin.com')) {
        return { status: 'not_found', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
      }

      let html = '';
      let finalStatus = 0;

      for (let hop = 0; hop < 3; hop += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        try {
          const resp = await fetch(currentUrl.toString(), {
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7'
            }
          });
          finalStatus = resp.status;
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get('location');
            if (!loc) break;
            if (/authwall|uas\/login|checkpoint/i.test(loc)) {
              return { status: 'authwall_blocked', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
            }
            const nextUrl = await assertSafeExternalUrl(new URL(loc, currentUrl).toString());
            if (!nextUrl.hostname.toLowerCase().endsWith('linkedin.com')) {
              return { status: 'authwall_blocked', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
            }
            currentUrl = nextUrl;
            continue;
          }
          html = await resp.text();
          break;
        } finally {
          clearTimeout(timer);
        }
      }

      if (finalStatus === 999 || finalStatus === 403 || finalStatus === 401) {
        return { status: 'authwall_blocked', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
      }
      if (!html) {
        return { status: 'not_found', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
      }

      const extractMeta = (attr: string, name: string): string => {
        const re1 = new RegExp(`<meta[^>]+${attr}=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i');
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${name}["']`, 'i');
        const m = html.match(re1) || html.match(re2);
        return m ? decodeLinkedInHtmlEntities(m[1]).trim() : '';
      };

      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const pageTitle = titleMatch ? decodeLinkedInHtmlEntities(titleMatch[1]).trim() : '';
      const ogTitle = extractMeta('property', 'og:title') || pageTitle;
      const ogDescription =
        extractMeta('property', 'og:description') || extractMeta('name', 'description');
      const rawOgImage = extractMeta('property', 'og:image');
      const isGhostAvatar =
        !rawOgImage ||
        /ghost|static\.licdn\.com\/aero-v1\/sc\/h\/|default|placeholder|icon/i.test(rawOgImage);
      const ogImage = isGhostAvatar ? '' : rawOgImage;

      const jsonLdObjects: any[] = [];
      const ldMatches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
      for (const m of ldMatches) {
        try {
          const parsed = JSON.parse(m[1].trim());
          jsonLdObjects.push(parsed);
        } catch {
          // ignore malformed ld+json block
        }
      }

      const isAuthwallPage =
        /authwall|uas\/login|join linkedin|sign in \| linkedin|entrar \| linkedin|cadastre-se no linkedin/i.test(
          `${pageTitle} ${ogTitle}`
        ) && jsonLdObjects.length === 0;

      if (isAuthwallPage) {
        return { status: 'authwall_blocked', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
      }

      const visibleText = decodeLinkedInHtmlEntities(
        html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
          .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
          .replace(/<\/(p|div|li|h[1-6]|section|article|tr|br)>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
      )
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 26000);

      return {
        status: visibleText.length > 180 || jsonLdObjects.length > 0 || ogDescription.length > 40 ? 'public_html' : 'authwall_blocked',
        ogTitle,
        ogDescription,
        ogImage,
        jsonLdObjects,
        visibleText
      };
    } catch (err) {
      console.warn('Aviso ao tentar fetch público do LinkedIn:', (err as any)?.message || err);
      return { status: 'authwall_blocked', ogTitle: '', ogDescription: '', ogImage: '', jsonLdObjects: [], visibleText: '' };
    }
  }

  function parseLinkedInRawTextFallback(rawText: string, cleanName: string, cleanUrl: string, usernameSlug: string, templateStyle: string) {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^---/.test(l) && !/^(linkedin|page \d+ of \d+|página \d+ de \d+)$/i.test(l));

    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const phoneMatch = rawText.match(/(\+?\d[\d\s().-]{7,18}\d)/);
    const siteMatch = rawText.match(/https?:\/\/(?![^\s]*linkedin\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s)]*/i);

    const detectedName =
      lines[0] && lines[0].length >= 3 && lines[0].length <= 65 && !lines[0].includes('@')
        ? lines[0].replace(/\|.*$/, '').trim()
        : cleanName;
    const detectedTitle =
      lines[1] && lines[1].length >= 4 && lines[1].length <= 120 && !lines[1].includes('@')
        ? lines[1]
        : 'Especialista / Líder Profissional';

    const sections: Record<string, string[]> = {
      summary: [],
      experience: [],
      education: [],
      skills: [],
      trainings: [],
      languages: [],
      references: []
    };
    let currentSection: keyof typeof sections = 'summary';
    const isHeading = (line: string): keyof typeof sections | null => {
      const clean = line.replace(/[:\-–—_]+$/g, '').trim().toLowerCase();
      if (clean.length > 48) return null;
      if (/^(resumo|sobre|about|summary|profile|perfil|objetivo)$/.test(clean)) return 'summary';
      if (/^(experi[eê]ncias?|experience|hist[oó]rico profissional|work history|empregos)$/.test(clean)) return 'experience';
      if (/^(forma[cç][aã]o|educa[cç][aã]o|education|academic|estudos|habilita[cç][oõ]es)/.test(clean)) return 'education';
      if (/^(compet[eê]ncias?|skills?|habilidades|principais compet[eê]ncias|tecnologias|ferramentas|stack)/.test(clean)) return 'skills';
      if (/^(certifica[cç][oõ]es?|certifications?|licenses?|licen[cç]as|cursos|form[aã][cç][aã]o complementar|trainings?|projetos|projects?|pr[eê]mios|awards?|publica[cç][oõ]es|voluntariado|volunteer)/.test(clean)) return 'trainings';
      if (/^(idiomas?|l[ií]nguas?|languages?)/.test(clean)) return 'languages';
      if (/^(refer[eê]ncias?|references?|recomenda[cç][oõ]es|recommendations?)/.test(clean)) return 'references';
      return null;
    };

    for (let i = 2; i < lines.length; i += 1) {
      const line = lines[i];
      const heading = isHeading(line);
      if (heading) {
        currentSection = heading;
        continue;
      }
      sections[currentSection].push(line);
    }

    const expLines = sections.experience.length > 0
      ? sections.experience.map((l) => l.replace(/^[-•*▪●]\s+/, '').trim()).filter(Boolean)
      : lines
          .slice(2)
          .filter((l) => /^[-•*▪●]\s+/.test(l) || l.length > 35)
          .map((l) => l.replace(/^[-•*▪●]\s+/, '').trim())
          .filter(Boolean);

    const parsedEducations = sections.education.map((l, idx) => ({
      id: `edu-lk-${idx + 1}`,
      degree: l.replace(/^[-•*▪●]\s+/, '').trim(),
      institution: '',
      period: ''
    })).filter((e) => e.degree.length > 1);

    const parsedTrainings = sections.trainings
      .map((l) => l.replace(/^[-•*▪●]\s+/, '').trim())
      .filter((l) => l.length > 1);

    const parsedLanguages = sections.languages
      .map((l) => {
        const clean = l.replace(/^[-•*▪●]\s+/, '').trim();
        const parts = clean.split(/\s*[:\-–—|/(]\s*/);
        return {
          language: (parts[0] || clean).trim(),
          level: (parts[1] || '').replace(/\)$/, '').trim()
        };
      })
      .filter((lg) => lg.language.length > 1);

    const parsedReferences = sections.references
      .map((l, idx) => ({
        id: `ref-lk-${idx + 1}`,
        name: l.replace(/^[-•*▪●]\s+/, '').trim(),
        institutionAndPosition: '',
        contact: ''
      }))
      .filter((r) => r.name.length > 1);

    return {
      personalDetails: {
        name: detectedName.toUpperCase(),
        title: detectedTitle,
        location: '',
        phone: phoneMatch ? phoneMatch[0].trim() : '',
        email: emailMatch ? emailMatch[0] : '',
        linkedin: cleanUrl || `https://www.linkedin.com/in/${usernameSlug}`,
        website: siteMatch ? siteMatch[0] : ''
      },
      summary:
        sections.summary.join(' ').trim() ||
        lines.slice(2, 8).filter((l) => l.length > 45).join(' ').slice(0, 1200) ||
        '',
      competencies: sections.skills.length > 0
        ? [
            {
              id: 'comp-lk-1',
              category: 'Competências & Especialidades',
              description: sections.skills.map((s) => s.replace(/^[-•*▪●]\s+/, '').trim()).filter(Boolean).join(', ')
            }
          ]
        : [],
      experiences: expLines.length > 0
        ? [
            {
              id: 'exp-lk-1',
              company: 'Experiência Extraída do Documento',
              role: detectedTitle,
              period: '',
              location: '',
              highlights: expLines
            }
          ]
        : [],
      educations: parsedEducations,
      trainings: parsedTrainings,
      languages: parsedLanguages,
      references: parsedReferences,
      templateStyle
    };
  }

  app.post('/api/extract-linkedin', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { url, rawText, targetStandard, preferredTemplate, accentColor, fontFamily, language } = req.body || {};
      const jobId = `job_lk_${crypto.randomUUID().slice(0, 8)}`;

      if (!url && !rawText) {
        return res.status(400).json({ error: 'URL do perfil do LinkedIn ou texto/PDF do perfil não fornecido.' });
      }

      const lkPreUsage = trackAuthenticatedAiUsage(req, undefined, { dryRun: true });
      if (lkPreUsage.authRequired || lkPreUsage.suspended || lkPreUsage.featureBlocked || lkPreUsage.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, lkPreUsage);
      }

      const { normalizedUrl, slug } = normalizeLinkedInUrl(String(url || ''));
      const usernameSlug = slug || 'perfil-profissional';
      const cleanUrl = normalizedUrl || String(url || '').trim().slice(0, 500);
      const boundedRawText = String(rawText || '').trim().slice(0, 65000);
      const cleanName = usernameSlug
        .replace(/-\d{4,}$/, '')
        .replace(/[-_.]/g, ' ')
        .replace(/\b\w/g, (c: string) => c.toUpperCase())
        .trim();

      const resolvedTemplateStyle =
        preferredTemplate ||
        (targetStandard === 'tech'
          ? 'tech_modern'
          : targetStandard === 'harvard'
          ? 'executive_harvard'
          : targetStandard === 'europass'
          ? 'european_europass'
          : targetStandard === 'ats'
          ? 'ats_compact'
          : 'executive_harvard');

      const logs: string[] = [];

      // STAGE 1: Direct SSRF-safe public LinkedIn HTML + JSON-LD + OpenGraph inspection
      const publicData = await fetchLinkedInPublicProfileData(cleanUrl);
      if (publicData.status === 'public_html') {
        logs.push('Perfil público LinkedIn acedido com sucesso (HTML/JSON-LD/OpenGraph).');
      } else if (publicData.status === 'authwall_blocked') {
        logs.push('LinkedIn aplicou barreira de sessão direta — ativando busca web indexada e análise profunda.');
      }

      // STAGE 2: Google Search Grounding via Gemini to recover full public career details
      let groundingDossier = '';
      let groundingSources: Array<{ title: string; uri: string }> = [];

      if (ai && !isAiGloballyPaused() && cleanUrl && /linkedin\.com\/in\//i.test(cleanUrl) && boundedRawText.length < 1200) {
        const researchPrompt = `
Pesquise publicamente na web e em páginas indexadas do LinkedIn, GitHub, portfólios e imprensa sobre este profissional:
URL do LinkedIn: ${cleanUrl}
Nome / identificador: ${cleanName}

OBJETIVO: Recolher ABSOLUTAMENTE TUDO o que estiver indexado publicamente sobre este profissional:
1. Nome completo exato e Título profissional (Headline)
2. Localização (cidade/país)
3. Resumo / Biografia profissional ("Sobre")
4. TODAS as Experiências Profissionais encontradas (empresa, cargo exato, datas de início/fim, localização, conquistas e projetos)
5. TODA a Formação Académica (universidades, cursos, graus, datas, honras)
6. TODAS as Competências (Skills), Tecnologias, Ferramentas e Metodologias
7. TODAS as Licenças, Certificações, Cursos, Projetos, Publicações, Prémios e Voluntariado
8. TODOS os Idiomas e links externos (website, portfólio, GitHub)

REGRAS ESTRITAS:
- Baseie-se estritamente nos resultados de pesquisa encontrados. NÃO invente empregos, empresas ou números fictícios.
- Liste o máximo de factos reais e detalhados possível.
        `.trim();

        const searchErrors: string[] = [];
        for (const searchModel of ['gemini-4-hydrogen', 'gemini-2.5-flash', 'gemini-3.1-flash-lite']) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 16000);
          try {
            const researchRes = await Promise.race([
              ai.models.generateContent({
                model: searchModel,
                contents: researchPrompt,
                config: {
                  tools: [{ googleSearch: {} }],
                  ...(searchModel === 'gemini-4-hydrogen'
                    ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                    : {}),
                  abortSignal: controller.signal
                }
              }),
              new Promise<never>((_, reject) => {
                controller.signal.addEventListener('abort', () => reject(new Error('Timeout na pesquisa LinkedIn')), {
                  once: true
                });
              })
            ]);

            groundingDossier = (researchRes.text || '').trim().slice(0, 28000);
            const rawChunks = researchRes.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
            const seenUris = new Set<string>();
            for (const ch of rawChunks as any[]) {
              const uri = ch?.web?.uri;
              const title = ch?.web?.title;
              if (uri && !seenUris.has(uri)) {
                seenUris.add(uri);
                groundingSources.push({ title: String(title || uri).slice(0, 120), uri: String(uri) });
              }
              if (groundingSources.length >= 6) break;
            }
            if (groundingDossier.length > 80) {
              logs.push(
                `Pesquisa web indexada concluída via ${searchModel} (${groundingSources.length} fonte(s) pública(s) verificada(s)).`
              );
              break;
            }
          } catch (groundErr: any) {
            const safeMsg = sanitizeTelemetryText(groundErr?.message || String(groundErr), 180);
            searchErrors.push(`${searchModel}: ${safeMsg}`);
            console.warn(`Grounding LinkedIn falhou em ${searchModel}:`, safeMsg);
          } finally {
            clearTimeout(timer);
          }
        }
        if (!groundingDossier && searchErrors.length > 0) {
          logs.push('Pesquisa web indexada temporariamente limitada — usando metadados públicos e PDF/texto se anexado.');
        }
      }

      const evidenceSegments: string[] = [];
      if (publicData.ogTitle || publicData.ogDescription) {
        evidenceSegments.push(
          `[METADATA OPENGRAPH LINKEDIN]\nog:title: ${publicData.ogTitle}\nog:description: ${publicData.ogDescription}\nog:image: ${publicData.ogImage || 'Nenhuma'}`
        );
      }
      if (publicData.jsonLdObjects.length > 0) {
        evidenceSegments.push(
          `[DADOS ESTRUTURADOS JSON-LD DO PERFIL]\n${JSON.stringify(publicData.jsonLdObjects, null, 2).slice(0, 12000)}`
        );
      }
      if (publicData.visibleText.length > 120) {
        evidenceSegments.push(`[TEXTO EXTRAÍDO DA PÁGINA PÚBLICA LINKEDIN]\n${publicData.visibleText.slice(0, 18000)}`);
      }
      if (groundingDossier.length > 80) {
        evidenceSegments.push(`[PESQUISA WEB PROFUNDA & URL GROUNDING]\n${groundingDossier}`);
      }
      if (boundedRawText.length > 20) {
        evidenceSegments.push(`[PDF / TEXTO COMPLETO DO LINKEDIN ENVIADO PELO UTILIZADOR]\n${boundedRawText}`);
      }

      const combinedEvidence = evidenceSegments.join('\n\n====================================\n\n');
      const hasStrongEvidence =
        boundedRawText.length > 80 ||
        publicData.visibleText.length > 250 ||
        publicData.jsonLdObjects.length > 0 ||
        groundingDossier.length > 260;

      // STAGE 3: Full-Profile Executive CVData Synthesis via Gemini
      if (ai && !isAiGloballyPaused()) {
        try {
          const lkUsage = trackAuthenticatedAiUsage(req);
          if (lkUsage.authRequired || lkUsage.suspended || lkUsage.featureBlocked || lkUsage.quotaExceeded) {
            return sendAiUsageBlockedResponse(res, lkUsage);
          }
          const outLangHint =
            language === 'en'
              ? 'English (preserve original proper nouns, translate/format section descriptions cleanly in English)'
              : language === 'es'
              ? 'Español'
              : language === 'fr'
              ? 'Français'
              : language === 'de'
              ? 'Deutsch'
              : language === 'it'
              ? 'Italiano'
              : 'Português (ou idioma predominante dos dados reais do perfil)';

          const synthesisPrompt = `
Você é o principal arquiteto de currículos executivos e parser de dados de carreira ATS.
O utilizador pediu para IMPORTAR TUDO DO LINKEDIN (sem omitir nada) e transformar num currículo visualmente bonito, completo e rigoroso.

URL do LinkedIn: ${cleanUrl || 'Não informada'}
Nome de referência: ${cleanName}
Idioma preferido: ${outLangHint}
Modelo visual alvo: ${resolvedTemplateStyle}

EVIDÊNCIAS REAIS RECOLHIDAS DO PERFIL:
${combinedEvidence || 'Apenas URL pública fornecida sem texto adicional acessível (perfil possivelmente privado).'}

INSTRUÇÕES CRÍTICAS — PRESERVAÇÃO 100% INTEGRAL (ZERO OMISSÃO):
1. EXTRAÇÃO EXAUSTIVA: Extraia 100% das informações presentes nas evidências! NÃO omita, NÃO elimine e NÃO resuma em excesso nenhum item:
   - Extraia TODAS as experiências profissionais encontradas (não pare em 2 — se houver 5, 8 ou 12 cargos, inclua TODOS em ordem cronológica reversa!).
   - Para cada cargo, mantenha empresa, cargo, datas e localização reais e preserve TODOS os bullet points/responsabilidades/conquistas encontrados (melhore a clareza sem eliminar nenhum ponto).
   - Extraia TODAS as competências, tecnologias, stacks e metodologias, agrupando-as em quantas categorias forem necessárias em "competencies" (sem limite máximo).
   - Extraia TODAS as formações académicas em "educations" (inclua grau, instituição, período e gpaOrHonors quando existir).
   - Em "trainings", inclua ABSOLUTAMENTE TODAS as certificações, licenças, cursos relevantes, projetos de destaque, publicações, prémios/honras e trabalho voluntário encontrados no perfil (ex: "Certificação: ...", "Projeto: ...", "Prémio: ...", "Voluntariado: ...").
   - Extraia TODOS os idiomas em "languages" com o nível exato.
   - Em "references", inclua TODAS as recomendações/referências encontradas nas evidências; caso contrário retorne lista vazia [].
2. FIDELIDADE ABSOLUTA:
   - Use apenas informações reais das evidências fornecidas. NÃO invente telefones fictícios, emails falsos ou empresas inexistentes. Se faltar email ou telefone, deixe string vazia "" (não coloque dados falsos).
   - Se o perfil tiver poucos dados públicos porque o LinkedIn bloqueou o acesso privado, preencha apenas o que foi verificado e indique em "extractionNotes" o que faltou.
3. ESTÉTICA & TEMPLATE ("Currículo Bonito"):
   - Escolha o melhor "recommendedAccentColor" em hex executivo (ex: "#0f172a", "#1e3a8a", "#0f766e", "#1d4ed8") e "recommendedFontFamily" ("jakarta" | "garamond" | "mono" | "cinzel") conforme a área real do candidato.
   - Mantenha "templateStyle": "${resolvedTemplateStyle}" (ou sugira "tech_modern" se for engenharia/TI e targetStandard não tiver forçado outro).

Retorne ESTRITAMENTE JSON válido com esta estrutura exata:
{
  "personalDetails": {
    "name": "NOME COMPLETO EM MAIÚSCULAS",
    "title": "Headline / Título Profissional Real",
    "location": "Cidade, País",
    "phone": "",
    "email": "",
    "linkedin": "${cleanUrl || 'linkedin.com/in/' + usernameSlug}",
    "website": ""
  },
  "summary": "Resumo executivo completo e persuasivo (4 a 6 linhas) fiel ao perfil.",
  "competencies": [
    { "id": "comp-lk-1", "category": "Categoria Temática", "description": "Lista completa de competências e ferramentas desta categoria" }
  ],
  "experiences": [
    {
      "id": "exp-lk-1",
      "company": "Nome Real da Empresa",
      "role": "Cargo Real",
      "period": "MM/AAAA – MM/AAAA ou Presente",
      "location": "Cidade / Remoto",
      "donor": "Área / Unidade (opcional)",
      "highlights": ["Realização detalhada 1", "Realização detalhada 2", "Realização detalhada 3"]
    }
  ],
  "educations": [
    {
      "id": "edu-lk-1",
      "degree": "Curso / Grau Académico",
      "institution": "Instituição de Ensino",
      "period": "AAAA – AAAA",
      "gpaOrHonors": ""
    }
  ],
  "trainings": ["Certificação / Projeto / Curso / Prémio / Voluntariado"],
  "languages": [
    { "language": "Idioma", "level": "Nível" }
  ],
  "references": [],
  "recommendedAccentColor": "#0f172a",
  "recommendedFontFamily": "jakarta",
  "templateStyle": "${resolvedTemplateStyle}",
  "extractionNotes": "Breve nota factual sobre as secções encontradas."
}
          `.trim();

          const synthesisRes = await generateContentWithRetry(synthesisPrompt, {
            responseMimeType: 'application/json',
            maxOutputTokens: 16384,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
          });

          const rawParsed = parseAiJson(synthesisRes.text);
          const experiences = Array.isArray(rawParsed?.experiences) ? rawParsed.experiences : [];
          const competencies = Array.isArray(rawParsed?.competencies) ? rawParsed.competencies : [];
          const educations = Array.isArray(rawParsed?.educations) ? rawParsed.educations : [];
          const trainings = Array.isArray(rawParsed?.trainings) ? rawParsed.trainings : [];
          const languages = Array.isArray(rawParsed?.languages) ? rawParsed.languages : [];
          const references = Array.isArray(rawParsed?.references) ? rawParsed.references : [];

          const extractedCV = {
            personalDetails: {
              name: String(rawParsed?.personalDetails?.name || cleanName).toUpperCase(),
              title: String(rawParsed?.personalDetails?.title || publicData.ogTitle || 'Especialista Profissional'),
              location: String(rawParsed?.personalDetails?.location || ''),
              phone: String(rawParsed?.personalDetails?.phone || ''),
              email: String(rawParsed?.personalDetails?.email || ''),
              linkedin: String(rawParsed?.personalDetails?.linkedin || cleanUrl || `https://www.linkedin.com/in/${usernameSlug}`),
              website: String(rawParsed?.personalDetails?.website || ''),
              ...(publicData.ogImage
                ? {
                    photoUrl: `/api/proxy-image?url=${encodeURIComponent(publicData.ogImage)}`,
                    showPhoto: resolvedTemplateStyle === 'european_europass' || resolvedTemplateStyle === 'creative_split'
                  }
                : {})
            },
            summary: String(rawParsed?.summary || publicData.ogDescription || ''),
            competencies: competencies.map((c: any, idx: number) => ({
              id: c.id || `comp-lk-${idx + 1}`,
              category: String(c.category || 'Competências'),
              description: String(c.description || '')
            })),
            experiences: experiences.map((e: any, idx: number) => ({
              id: e.id || `exp-lk-${idx + 1}`,
              company: String(e.company || ''),
              role: String(e.role || ''),
              period: String(e.period || ''),
              location: e.location ? String(e.location) : undefined,
              donor: e.donor ? String(e.donor) : undefined,
              highlights: Array.isArray(e.highlights) ? e.highlights.map((h: any) => String(h)) : []
            })),
            educations: educations.map((ed: any, idx: number) => ({
              id: ed.id || `edu-lk-${idx + 1}`,
              degree: String(ed.degree || ''),
              institution: String(ed.institution || ''),
              period: String(ed.period || ''),
              gpaOrHonors: ed.gpaOrHonors ? String(ed.gpaOrHonors) : undefined
            })),
            trainings: trainings.map((t: any) => String(t)).filter(Boolean),
            languages: languages.map((lng: any) => ({
              language: String(lng.language || ''),
              level: String(lng.level || '')
            })),
            references: references.map((r: any, idx: number) => ({
              id: r.id || `ref-lk-${idx + 1}`,
              name: String(r.name || ''),
              institutionAndPosition: String(r.institutionAndPosition || ''),
              contact: String(r.contact || '')
            })),
            templateStyle: rawParsed?.templateStyle || resolvedTemplateStyle,
            accentColor: accentColor || rawParsed?.recommendedAccentColor || '#0f172a',
            fontFamily: fontFamily || rawParsed?.recommendedFontFamily || 'jakarta'
          };

          const highlightsTotal = extractedCV.experiences.reduce(
            (sum: number, exp: any) => sum + (exp.highlights?.length || 0),
            0
          );

          const needsSupplementalPdfOrPaste =
            !boundedRawText &&
            publicData.status === 'authwall_blocked' &&
            (extractedCV.experiences.length <= 1 || !hasStrongEvidence);

          const completenessScore = Math.min(
            100,
            Math.round(
              (extractedCV.personalDetails.name ? 15 : 0) +
                (extractedCV.summary.length > 40 ? 15 : 0) +
                Math.min(35, extractedCV.experiences.length * 10) +
                Math.min(15, extractedCV.competencies.length * 3) +
                Math.min(10, extractedCV.educations.length * 5) +
                Math.min(5, extractedCV.trainings.length * 2) +
                Math.min(5, extractedCV.languages.length * 2.5)
            )
          );

          logs.push(
            `Extração estruturada: ${extractedCV.experiences.length} cargo(s), ${highlightsTotal} conquista(s), ${extractedCV.competencies.length} bloco(s) de competências, ${extractedCV.trainings.length} certificação(ões)/projeto(s).`
          );

          incrementUserCvGeneratedRecord(req, 1);
          recordServerTelemetry({ type: 'resume_started' });

          return res.json({
            jobId,
            status: 'completed',
            source: boundedRawText ? 'linkedin_pdf_and_ai' : groundingDossier ? 'linkedin_grounding_ai' : 'gemini_extraction',
            url: cleanUrl,
            extractedCV,
            extractionReport: {
              directFetchStatus: publicData.status,
              groundingUsed: groundingDossier.length > 100,
              rawTextUsed: boundedRawText.length > 20,
              profilePhotoFound: Boolean(publicData.ogImage),
              groundingSources,
              completenessScore,
              needsSupplementalPdfOrPaste,
              extractionNotes: String(rawParsed?.extractionNotes || ''),
              counts: {
                experiences: extractedCV.experiences.length,
                competencies: extractedCV.competencies.length,
                educations: extractedCV.educations.length,
                trainings: extractedCV.trainings.length,
                languages: extractedCV.languages.length,
                highlightsTotal
              }
            },
            logs
          });
        } catch (aiErr: any) {
          console.warn('Falha no Gemini para extração LinkedIn, aplicando parser local:', aiErr?.message || aiErr);
        }
      }

      // Fallback when Gemini API key is unavailable or all AI models fail
      const fallbackCV = boundedRawText
        ? parseLinkedInRawTextFallback(boundedRawText, cleanName, cleanUrl, usernameSlug, resolvedTemplateStyle)
        : {
            personalDetails: {
              name: cleanName.toUpperCase(),
              title: publicData.ogTitle || 'Especialista Profissional',
              location: '',
              phone: '',
              email: '',
              linkedin: cleanUrl || `https://www.linkedin.com/in/${usernameSlug}`,
              website: '',
              ...(publicData.ogImage
                ? {
                    photoUrl: `/api/proxy-image?url=${encodeURIComponent(publicData.ogImage)}`,
                    showPhoto: false
                  }
                : {})
            },
            summary:
              publicData.ogDescription ||
              'Perfil conectado via URL do LinkedIn. Para importar todos os cargos, competências, formações e certificações automaticamente, anexe o PDF do seu LinkedIn ("Mais -> Guardar como PDF") ou cole o texto completo do perfil.',
            competencies: [],
            experiences: [],
            educations: [],
            trainings: [],
            languages: [],
            references: [],
            templateStyle: resolvedTemplateStyle,
            accentColor: accentColor || '#0f172a',
            fontFamily: fontFamily || 'jakarta'
          };

      return res.json({
        jobId,
        status: 'completed',
        source: boundedRawText ? 'local_text_parser' : 'public_meta_only',
        url: cleanUrl,
        extractedCV: fallbackCV,
        extractionReport: {
          directFetchStatus: publicData.status,
          groundingUsed: false,
          rawTextUsed: boundedRawText.length > 20,
          profilePhotoFound: Boolean(publicData.ogImage),
          groundingSources,
          completenessScore: boundedRawText ? 55 : 20,
          needsSupplementalPdfOrPaste: !boundedRawText,
          extractionNotes: !boundedRawText
            ? 'LinkedIn restringiu secções privadas sem login. Anexe o PDF do LinkedIn para extração 100% completa.'
            : 'Extraído a partir do texto/PDF fornecido.',
          counts: {
            experiences: fallbackCV.experiences.length,
            competencies: fallbackCV.competencies.length,
            educations: fallbackCV.educations.length,
            trainings: fallbackCV.trainings.length,
            languages: fallbackCV.languages.length,
            highlightsTotal: fallbackCV.experiences.reduce((s: number, e: any) => s + (e.highlights?.length || 0), 0)
          }
        },
        logs: [
          ...logs,
          boundedRawText
            ? 'Dados do perfil extraídos localmente a partir do texto/PDF enviado.'
            : 'Cabeçalho público importado; anexe o PDF do LinkedIn para carregar todas as experiências.'
        ]
      });
    } catch (err: any) {
      console.error('Erro na rota /api/extract-linkedin:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // -------------------------------------------------------------
  // INTERVIEW SIMULATION API ROUTES
  // -------------------------------------------------------------
  app.post('/api/interview/generate-questions', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { jobDescription, cvData, adminPromptConfig } = req.body;

      const interviewUsage = trackAuthenticatedAiUsage(req, 'interviewSim');
      if (interviewUsage.authRequired || interviewUsage.suspended || interviewUsage.featureBlocked || interviewUsage.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, interviewUsage);
      }

      if (!ai || isAiGloballyPaused()) {
        // High quality fallback questions based on job or executive standards
        return res.json({
          questions: [
            {
              id: 'q-1',
              type: 'behavioral',
              question: 'Descreva uma situação em que liderou uma equipa através de uma crise operacional imprevista ou reestruturação de metas. Como alinhou os stakeholders e qual foi o resultado mensurável?',
              context: 'Avaliadores buscam resiliência, liderança sob pressão e comunicação clara de decisões difíceis.',
              keyCriteria: ['Situação de alta pressão', 'Comunicação proativa', 'Resultado quantificado (tempo, custos ou continuidade)'],
              suggestedStructure: 'Estrutura STAR: Situação, Tarefa, Ação concreta e Resultado final.'
            },
            {
              id: 'q-2',
              type: 'technical',
              question: 'Considerando os requisitos desta vaga, como você estrutura a alocação de recursos e priorização de projetos quando os orçamentos e prazos são severamente restringidos?',
              context: 'Testa competência técnica em governança, gestão de P&L / CAPEX e visão estratégica de trade-offs.',
              keyCriteria: ['Critérios de corte/priorização', 'Uso de dados/KPIs para tomada de decisão', 'Mitigação de riscos'],
              suggestedStructure: 'Apresente sua metodologia analítica e um exemplo real com números de eficiência.'
            },
            {
              id: 'q-3',
              type: 'situational',
              question: 'Imagine que um diretor executivo ou cliente estratégico exige uma mudança substancial no escopo a 2 semanas do lançamento. Como gere essa negociação sem comprometer a qualidade?',
              context: 'Mede capacidade de diplomacia corporativa, gestão de expectativas e firmeza técnica.',
              keyCriteria: ['Escuta ativa', 'Apresentação de dados de impacto', 'Solução de compromisso (compromise solution)'],
              suggestedStructure: 'Foco em como negociou opções alternativas mantendo o relacionamento e a entrega.'
            },
            {
              id: 'q-4',
              type: 'behavioral',
              question: 'Conte sobre um projeto ou iniciativa em que as coisas não correram como o planejado. O que assumiu como sua responsabilidade, o que aprendeu e o que implementou diferente a partir dali?',
              context: 'Identifica maturidade executiva, ausência de vitimismo e cultura de melhoria contínua (blameless post-mortem).',
              keyCriteria: ['Autorresponsabilidade sincera', 'Análise de causa raiz', 'Processo preventivo criado'],
              suggestedStructure: 'Seja direto sobre o erro ou desvio, enfatizando o aprendizado e o novo padrão estabelecido.'
            },
            {
              id: 'q-5',
              type: 'technical',
              question: 'Quais métricas e indicadores-chave (KPIs/OKRs) você monitora diariamente para garantir que as operações e a equipa estejam no caminho do sucesso sustentável?',
              context: 'Verifica domínio analítico da função e capacidade de liderar com base em evidências.',
              keyCriteria: ['Métricas líderes (leading) e de resultado (lagging)', 'Frequência de acompanhamento', 'Ações tomadas com base em desvios'],
              suggestedStructure: 'Destaque 3 a 4 indicadores críticos e a rotina executiva de acompanhamento.'
            }
          ]
        });
      }

      const resolvedInterviewPrompt = resolveServerPromptConfig('interviewSim', adminPromptConfig);
      const prompt = `
Você é um Diretor de RH e Headhunter Executivo especialista em simulação de entrevistas de alta contratação para posições corporativas internacionais, Big Tech e liderança executiva.
${resolvedInterviewPrompt?.systemInstruction ? `\nDIRETRIZ PERSONALIZADA DO ADMINISTRADOR:\n${resolvedInterviewPrompt.systemInstruction}\n` : ''}
Com base na descrição da vaga e no perfil do candidato abaixo, gere EXATAMENTE 5 perguntas de entrevista personalizadas, combinando perguntas comportamentais (baseadas no método STAR) e técnicas/situacionais desafiadoras.

DESCRIÇÃO DA VAGA:
${jobDescription || 'Liderança Executiva, Direção de Operações, Estratégia ou Tecnologia.'}

PERFIL DO CANDIDATO:
Nome: ${cvData?.personalDetails?.name || 'Candidato'}
Cargo: ${cvData?.personalDetails?.title || 'Profissional Executivo'}
Resumo: ${cvData?.summary || ''}

Gere 5 perguntas com a seguinte estrutura em formato JSON:
{
  "questions": [
    {
      "id": "q-1",
      "type": "behavioral",
      "question": "Texto detalhado e profissional da pergunta 1",
      "context": "Por que o entrevistador faz esta pergunta nesta vaga",
      "keyCriteria": ["Critério 1 que a resposta deve conter", "Critério 2", "Critério 3"],
      "suggestedStructure": "Guia de resposta recomendado (ex: STAR)"
    }
  ]
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        {
          responseMimeType: 'application/json',
          ...(typeof resolvedInterviewPrompt?.temperature === 'number'
            ? { temperature: resolvedInterviewPrompt.temperature }
            : {})
        },
        resolvedInterviewPrompt
      );

      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'interviewSim',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/interview/generate-questions:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Falha ao gerar perguntas de entrevista.')
      });
    }
  });

  app.post('/api/interview/score-answer', aiRateLimitMiddleware, async (req, res) => {
    try {
      const { question, answer, jobDescription, adminPromptConfig } = req.body;

      if (!answer || answer.trim().length < 15) {
        return res.json({
          score: 25,
          verdict: 'Incompleto',
          strengths: ['Iniciou a elaboração da resposta.'],
          improvements: [
            'A resposta foi muito curta para uma entrevista executiva.',
            'Aplique o método STAR: contextualize a Situação, Tarefa, Ação tomada e Resultado com números.'
          ],
          recommendedAnswer: 'Em uma situação similar, atuei diretamente liderando... alcançando uma redução de 28% no tempo de ciclo e gerando valor comprovado para a organização.'
        });
      }

      const scoreUsage = trackAuthenticatedAiUsage(req, 'interviewSim');
      if (scoreUsage.authRequired || scoreUsage.suspended || scoreUsage.featureBlocked || scoreUsage.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, scoreUsage);
      }

      if (!ai || isAiGloballyPaused()) {
        const hasNumbers = /\d+%|\$\d+|\b\d+\b/.test(answer);
        const lengthScore = Math.min(40, Math.floor(answer.length / 10));
        const metricScore = hasNumbers ? 30 : 10;
        const starScore = answer.toLowerCase().includes('resultado') || answer.toLowerCase().includes('concluí') || answer.toLowerCase().includes('consegui') ? 25 : 15;
        const total = Math.min(95, Math.max(45, lengthScore + metricScore + starScore));

        return res.json({
          score: total,
          verdict: total >= 85 ? 'Excelente' : total >= 70 ? 'Bom' : 'Precisa Melhorar',
          strengths: [
            'Comunicação articulada e postura profissional.',
            hasNumbers ? 'Inclusão positiva de dados e métricas concretas.' : 'Clareza na descrição das responsabilidades assumidas.'
          ],
          improvements: [
            !hasNumbers ? 'Adicione percentuais (%) ou volume financeiro ($) para comprovar o impacto da sua ação.' : 'Torne o resultado final ainda mais conectado aos objetivos estratégicos da vaga.',
            'Enfatize como a sua liderança influenciou positivamente o restante da equipa.'
          ],
          recommendedAnswer: `No meu cargo anterior, enfrentei um desafio similar ao lidar com essa exigência. Defini uma estratégia em 3 etapas com foco em governança e entrega ágil, resultando em 98% de conformidade com os SLAs contratuais e redução de 25% no tempo de resposta.`
        });
      }

      const resolvedInterviewPrompt = resolveServerPromptConfig('interviewSim', adminPromptConfig);
      const customInstructionBlock = resolvedInterviewPrompt?.systemInstruction
        ? `\nDIRETRIZ PERSONALIZADA DO ADMINISTRADOR:\n${resolvedInterviewPrompt.systemInstruction}\n`
        : '';

      const prompt = `
Você é um Avaliador de Entrevistas Executivas de topo (Top Executive Interview Coach).
${customInstructionBlock}
Analise a resposta do candidato para a pergunta formulada, considerando a descrição da vaga e as melhores práticas do método STAR (Situação, Tarefa, Ação, Resultado) e Google XYZ (Realizou X, medido por Y, fazendo Z).

PERGUNTA:
${question?.question || 'Pergunta da entrevista'}
CRITÉRIOS ESPERADOS:
${JSON.stringify(question?.keyCriteria || [])}

RESPOSTA DO CANDIDATO:
${answer}

DESCRIÇÃO DA VAGA:
${jobDescription || 'Posição de Liderança Executiva'}

Forneça uma avaliação rigorosa, construtiva e realista em formato JSON:
{
  "score": 88,
  "verdict": "Excelente",
  "strengths": [
    "Ponto forte 1 observado na fala",
    "Ponto forte 2"
  ],
  "improvements": [
    "Ponto de melhoria 1 específico",
    "Ponto de melhoria 2"
  ],
  "recommendedAnswer": "Exemplo de resposta modelo de alto nível para esta pergunta, usando dados concretos e padrão executivo."
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        {
          responseMimeType: 'application/json',
          ...(typeof resolvedInterviewPrompt?.temperature === 'number'
            ? { temperature: resolvedInterviewPrompt.temperature }
            : {})
        },
        resolvedInterviewPrompt
      );

      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'interviewSim',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Erro na rota /api/interview/score-answer:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Falha ao avaliar resposta da entrevista.')
      });
    }
  });

  // -------------------------------------------------------------
  // LINKEDIN FULL-PROFILE & SECTION OPTIMIZER API ROUTES (EXECUTIVE VIP)
  // -------------------------------------------------------------
  const buildLinkedInFallback = (
    cvData: any,
    targetRole: string,
    linkedinUrl: string,
    lang: string
  ) => {
    const pd = cvData?.personalDetails || {};
    const name = String(pd.name || 'Candidate').trim();
    const role = String(targetRole || pd.title || 'Senior Leader').trim();
    const location = String(pd.location || '').trim();
    const summary = String(cvData?.summary || '').trim();
    const isPt = lang === 'pt';
    const rawSlug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const customUrl = linkedinUrl?.includes('linkedin.com/in/')
      ? linkedinUrl.trim()
      : `https://www.linkedin.com/in/${rawSlug || 'professional-profile'}`;

    const exps = Array.isArray(cvData?.experiences) ? cvData.experiences : [];
    const edus = Array.isArray(cvData?.educations) ? cvData.educations : [];
    const comps = Array.isArray(cvData?.competencies) ? cvData.competencies : [];
    const langs = Array.isArray(cvData?.languages) ? cvData.languages : [];
    const certs = Array.isArray(cvData?.trainings) ? cvData.trainings : [];

    const allSkills: string[] = comps
      .map((c: any) => String(c?.category || c?.name || '').trim())
      .filter(Boolean);

    return {
      headlines: [
        `${role}${location ? ` | ${location}` : ''} | Driving Measurable Growth & Strategy`,
        `${role} · ${allSkills.slice(0, 3).join(' · ') || 'Strategy · Execution · Leadership'}`,
        isPt
          ? `${role} | Transformação Digital, Resultados & Liderança de Equipas`
          : `${role} | Scaling Operations, Digital Impact & Cross-Functional Teams`
      ],
      about:
        summary ||
        (isPt
          ? `Profissional focado em ${role}, com histórico comprovado em liderança, execução estratégica e entrega de resultados mensuráveis.\n\nPrincipais competências:\n• ${allSkills.slice(0, 5).join('\n• ') || 'Liderança Estratégica'}\n\nAberto a conexões e oportunidades de impacto internacional.`
          : `Results-driven ${role} with a track record of strategic leadership, cross-functional execution, and measurable business outcomes.\n\nCore strengths:\n• ${allSkills.slice(0, 5).join('\n• ') || 'Strategic Leadership'}\n\nAlways open to connecting with leaders and exploring high-impact opportunities.`),
      experiences: exps.map((exp: any) => ({
        role: String(exp?.role || '').trim(),
        company: String(exp?.company || '').trim(),
        period: String(exp?.period || '').trim(),
        location: String(exp?.location || '').trim(),
        description: Array.isArray(exp?.highlights)
          ? exp.highlights.map((h: string) => `• ${String(h).replace(/^[•\-\*]\s*/, '')}`).join('\n')
          : '',
        skills: allSkills.slice(0, 4)
      })),
      education: edus.map((edu: any) => ({
        degree: String(edu?.degree || '').trim(),
        institution: String(edu?.institution || '').trim(),
        period: String(edu?.period || '').trim(),
        notes: String(edu?.gpaOrHonors || '').trim()
      })),
      pinnedSkills: allSkills.slice(0, 5),
      recommendedSkills: allSkills.slice(5, 20),
      certifications: certs.map((c: any) => String(c || '').trim()).filter(Boolean),
      languages: langs
        .map((l: any) => ({
          language: String(l?.language || '').trim(),
          proficiency: String(l?.level || '').trim()
        }))
        .filter((l: any) => l.language),
      featured: isPt
        ? [
            `Resumo executivo ou portfólio em destaque focado em ${role}`,
            'Estudo de caso com métricas reais de impacto (antes e depois)',
            'Publicação ou certificação principal que reforce autoridade na área'
          ]
        : [
            `Executive one-pager or portfolio highlighting ${role} outcomes`,
            'Flagship case study with verified before/after business metrics',
            'Key certification, talk, or article proving domain authority'
          ],
      customUrl,
      recommendationTemplate: isPt
        ? `Olá [Nome], foi um prazer trabalharmos juntos em [Projeto/Empresa]. Estou a atualizar o meu perfil LinkedIn focado em ${role} e ficaria muito grato se pudesses deixar uma breve recomendação destacando o nosso trabalho em [tema]. Se precisares, também escrevo uma para ti!`
        : `Hi [Name], it was a pleasure working together on [Project/Company]. I'm updating my LinkedIn profile around ${role} and would truly appreciate a short recommendation highlighting our work on [focus]. Happy to write one for you in return!`,
      checklist: isPt
        ? [
            'Use foto profissional nítida com fundo neutro e banner alinhado à sua área',
            'Ative o modo "Open to Work" apenas para recrutadores se estiver empregado',
            'Fixe as 5 competências mais pesquisadas no topo da secção de Competências',
            'Personalize o URL removendo números aleatórios no final'
          ]
        : [
            'Use a sharp headshot with neutral lighting plus a custom industry banner',
            'Enable "Open to Work" for recruiters only if currently employed',
            'Pin your top 5 recruiter-searched skills at the top of the Skills section',
            'Claim a clean custom URL without trailing random numbers'
          ]
    };
  };

  app.post('/api/linkedin/optimize', aiRateLimitMiddleware, async (req, res) => {
    try {
      const {
        cvData,
        targetRole = '',
        currentProfileText = '',
        linkedinUrl = '',
        language = 'pt'
      } = req.body || {};

      const usage = trackAuthenticatedAiUsage(req, 'interviewSim');
      if (usage.authRequired || usage.suspended || usage.featureBlocked || usage.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usage);
      }
      if (!usage.isAdmin && usage.plan !== 'executive') {
        return res.status(403).json({
          error: 'O Otimizador Completo de LinkedIn é exclusivo do plano Executivo VIP.',
          featureBlocked: true,
          requiredPlan: 'executive'
        });
      }

      if (!ai || isAiGloballyPaused()) {
        return res.json(buildLinkedInFallback(cvData, targetRole, linkedinUrl, language));
      }

      const langNames: Record<string, string> = {
        pt: 'Portuguese',
        en: 'English',
        es: 'Spanish',
        fr: 'French',
        de: 'German',
        it: 'Italian'
      };
      const outLang = langNames[String(language)] || 'Portuguese';
      const resolvedPrompt = resolveServerPromptConfig('interviewSim');

      const prompt = `
You are an executive LinkedIn branding strategist and global recruiter SEO expert.
Transform the candidate's CV (and optional existing LinkedIn profile text) into a COMPLETE, recruiter-ready LinkedIn profile with ALL sections populated and written strictly in ${outLang}.

Rules:
- Never invent employers, degrees, dates, or fake metrics not supported by the CV or provided profile text.
- Use strong action verbs, scannable formatting, recruiter-searched keywords, and natural phrasing (avoid clichés like "rockstar" or "passionate guru").
- Write dates cleanly (e.g., "Jan 2022 – Present", not "CURRENT").
- Avoid unnecessary personal info (date of birth, gender, marital status).
- About section should have a hook, core value proposition, key quantified achievements, core skills, and a subtle CTA (under 2,400 characters).
- Headline options should each be under 220 characters.

TARGET ROLE / INDUSTRY: ${String(targetRole || cvData?.personalDetails?.title || '').slice(0, 180)}
LINKEDIN URL: ${String(linkedinUrl || cvData?.personalDetails?.linkedin || '').slice(0, 220)}
CURRENT LINKEDIN PROFILE TEXT (if any):
${String(currentProfileText || '').slice(0, 6000)}

CANDIDATE CV JSON:
${JSON.stringify({
  personalDetails: {
    name: cvData?.personalDetails?.name || '',
    title: cvData?.personalDetails?.title || '',
    location: cvData?.personalDetails?.location || '',
    linkedin: cvData?.personalDetails?.linkedin || ''
  },
  summary: cvData?.summary || '',
  competencies: cvData?.competencies || [],
  experiences: cvData?.experiences || [],
  educations: cvData?.educations || [],
  trainings: cvData?.trainings || [],
  languages: cvData?.languages || []
}).slice(0, 12000)}

Return ONLY valid JSON with this exact shape:
{
  "headlines": ["option 1", "option 2", "option 3"],
  "about": "complete LinkedIn About section with line breaks",
  "experiences": [
    { "role": "", "company": "", "period": "", "location": "", "description": "scannable bullets with \\n", "skills": ["skill1", "skill2"] }
  ],
  "education": [
    { "degree": "", "institution": "", "period": "", "notes": "" }
  ],
  "pinnedSkills": ["top 5 skills"],
  "recommendedSkills": ["10-15 additional SEO skills"],
  "certifications": ["cert 1", "cert 2"],
  "languages": [{ "language": "", "proficiency": "Native / Full professional / Professional working / Limited working" }],
  "featured": ["idea 1", "idea 2", "idea 3"],
  "customUrl": "https://www.linkedin.com/in/clean-slug",
  "recommendationTemplate": "ready-to-send message asking for a LinkedIn recommendation",
  "checklist": ["actionable tip 1", "actionable tip 2", "actionable tip 3", "actionable tip 4"]
}
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        { responseMimeType: 'application/json' },
        resolvedPrompt
      );
      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'interviewSim',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json(parsed);
    } catch (err: any) {
      console.error('Error in /api/linkedin/optimize:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Falha ao otimizar o perfil LinkedIn.')
      });
    }
  });

  app.post('/api/linkedin/improve-section', aiRateLimitMiddleware, async (req, res) => {
    try {
      const {
        sectionName = '',
        currentContent = '',
        instruction = '',
        targetRole = '',
        language = 'pt'
      } = req.body || {};

      const usage = trackAuthenticatedAiUsage(req, 'interviewSim');
      if (usage.authRequired || usage.suspended || usage.featureBlocked || usage.quotaExceeded) {
        return sendAiUsageBlockedResponse(res, usage);
      }
      if (!usage.isAdmin && usage.plan !== 'executive') {
        return res.status(403).json({
          error: 'A melhoria individual de secções do LinkedIn é exclusiva do plano Executivo VIP.',
          featureBlocked: true,
          requiredPlan: 'executive'
        });
      }

      if (!String(currentContent).trim()) {
        return res.status(400).json({ error: 'Conteúdo da secção vazio.' });
      }

      if (!ai || isAiGloballyPaused()) {
        return res.json({ improvedText: String(currentContent).trim() });
      }

      const langNames: Record<string, string> = {
        pt: 'Portuguese',
        en: 'English',
        es: 'Spanish',
        fr: 'French',
        de: 'German',
        it: 'Italian'
      };
      const outLang = langNames[String(language)] || 'Portuguese';
      const resolvedPrompt = resolveServerPromptConfig('interviewSim');

      const prompt = `
You are an executive LinkedIn copywriter. Improve ONLY the provided LinkedIn section text while keeping all facts truthful.
Write strictly in ${outLang}.
- Never invent fake metrics, employers, or credentials.
- Strengthen clarity, recruiter SEO keywords, executive tone, and scannability.
- If the section is "Headline", keep it under 220 characters.
- If the section is "About", keep it under 2,500 characters.

SECTION: ${String(sectionName).slice(0, 120)}
TARGET ROLE: ${String(targetRole).slice(0, 180)}
USER INSTRUCTION: ${String(instruction || 'Make it sharper, more impactful, and recruiter-friendly.').slice(0, 500)}

CURRENT CONTENT:
${String(currentContent).slice(0, 6000)}

Return ONLY valid JSON: { "improvedText": "..." }
      `.trim();

      const response = await generateContentWithRetry(
        prompt,
        { responseMimeType: 'application/json' },
        resolvedPrompt
      );
      const parsed = parseAiJson(response.text);
      recordServerTelemetry({
        type: 'ai_called',
        feature: 'interviewSim',
        tokens: Math.ceil((prompt.length + (response.text?.length || 0)) / 4)
      });
      return res.json({ improvedText: String(parsed?.improvedText || currentContent).trim() });
    } catch (err: any) {
      console.error('Error in /api/linkedin/improve-section:', err);
      return res.status(500).json({
        error: sanitizeAiErrorMessage(err, 'Falha ao melhorar a secção do LinkedIn.')
      });
    }
  });

  // -------------------------------------------------------------
  // PAYMENT & RECURRING SUBSCRIPTION API ROUTES (ALL 4 CYCLES)
  // -------------------------------------------------------------

  type ServerBillingCycle = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';

  function normalizeServerCycle(raw?: string | null): ServerBillingCycle {
    if (raw === 'quarterly' || raw === 'semiannual' || raw === 'yearly' || raw === 'monthly') {
      return raw;
    }
    return 'monthly';
  }

  function getServerCycleSpec(cycle: ServerBillingCycle) {
    switch (cycle) {
      case 'quarterly':
        return {
          months: 3,
          days: 90,
          defaultDiscountPct: 10,
          label: 'Trimestral',
          recurringInterval: 'month' as const,
          recurringIntervalCount: 3
        };
      case 'semiannual':
        return {
          months: 6,
          days: 180,
          defaultDiscountPct: 18,
          label: 'Semestral',
          recurringInterval: 'month' as const,
          recurringIntervalCount: 6
        };
      case 'yearly':
        return {
          months: 12,
          days: 365,
          defaultDiscountPct: 25,
          label: 'Anual',
          recurringInterval: 'year' as const,
          recurringIntervalCount: 1
        };
      default:
        return {
          months: 1,
          days: 30,
          defaultDiscountPct: 0,
          label: 'Mensal',
          recurringInterval: 'month' as const,
          recurringIntervalCount: 1
        };
    }
  }

  function addServerCalendarMonths(baseDateOrMs: number | Date | string, months: number): string {
    const safeMonths = Math.max(1, Math.round(Number(months) || 1));
    const origin =
      baseDateOrMs instanceof Date
        ? new Date(baseDateOrMs.getTime())
        : typeof baseDateOrMs === 'number'
        ? new Date(baseDateOrMs)
        : new Date(String(baseDateOrMs));
    const safeOrigin = Number.isFinite(origin.getTime()) ? origin : new Date();

    const year = safeOrigin.getUTCFullYear();
    const month = safeOrigin.getUTCMonth();
    const day = safeOrigin.getUTCDate();
    const hours = safeOrigin.getUTCHours();
    const minutes = safeOrigin.getUTCMinutes();
    const seconds = safeOrigin.getUTCSeconds();
    const ms = safeOrigin.getUTCMilliseconds();

    const totalMonths = year * 12 + month + safeMonths;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = totalMonths % 12;
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(day, lastDayOfTargetMonth);

    return new Date(Date.UTC(targetYear, targetMonth, clampedDay, hours, minutes, seconds, ms)).toISOString();
  }

  function extractStripeSubPeriodEndIso(sub?: Stripe.Subscription | null): string | undefined {
    if (!sub) return undefined;
    const rawPeriodEnd =
      Number((sub as any)?.current_period_end || 0) ||
      Number((sub as any)?.items?.data?.[0]?.current_period_end || 0);
    if (Number.isFinite(rawPeriodEnd) && rawPeriodEnd > 0) {
      const ms = rawPeriodEnd * 1000;
      if (ms > Date.now()) {
        return new Date(ms).toISOString();
      }
    }
    return undefined;
  }

  function activateUserSubscriptionForCycle(params: {
    user?: BackendUserRecord | null;
    plan: 'pro' | 'executive';
    billingCycle?: string | null;
    monthsPaid?: number;
    explicitExpiresAtIso?: string;
    order?: any;
    customerId?: string;
    subscriptionId?: string;
    stackRemaining?: boolean;
  }): { monthsPaid: number; subscriptionExpiresAt: string } {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const normalizedCycle = normalizeServerCycle(params.billingCycle);
    const spec = getServerCycleSpec(normalizedCycle);
    const resolvedMonths = Math.max(
      1,
      Math.round(Number(params.monthsPaid) > 0 ? Number(params.monthsPaid) : spec.months)
    );

    const orderAlreadyActivated = Boolean(
      params.order?.activatedAt && params.order?.subscriptionExpiresAt
    );

    let targetExpiresIso: string;
    let finalMonthsPaid = resolvedMonths;

    if (orderAlreadyActivated) {
      targetExpiresIso = String(params.order.subscriptionExpiresAt);
      finalMonthsPaid = Math.max(
        1,
        Math.round(Number(params.order.monthsPaid) > 0 ? Number(params.order.monthsPaid) : resolvedMonths)
      );
    } else {
      const existingExpiresMs = params.user?.subscriptionExpiresAt
        ? Date.parse(params.user.subscriptionExpiresAt)
        : 0;
      const hasFuturePaidPlan = Boolean(
        params.stackRemaining &&
          params.user &&
          params.user.plan !== 'free' &&
          Number.isFinite(existingExpiresMs) &&
          existingExpiresMs > nowMs
      );
      const baseMs = hasFuturePaidPlan ? existingExpiresMs : nowMs;
      const calendarExpiresIso = addServerCalendarMonths(baseMs, resolvedMonths);
      const calendarMs = Date.parse(calendarExpiresIso);
      const explicitMs = params.explicitExpiresAtIso ? Date.parse(params.explicitExpiresAtIso) : 0;

      if (Number.isFinite(explicitMs) && explicitMs > nowMs) {
        if (resolvedMonths > spec.months && calendarMs > explicitMs) {
          targetExpiresIso = calendarExpiresIso;
        } else if (hasFuturePaidPlan && calendarMs > explicitMs) {
          targetExpiresIso = calendarExpiresIso;
        } else {
          targetExpiresIso = new Date(explicitMs).toISOString();
        }
      } else {
        targetExpiresIso = calendarExpiresIso;
      }

      if (params.order) {
        params.order.status = 'paid';
        params.order.monthsPaid = finalMonthsPaid;
        params.order.subscriptionExpiresAt = targetExpiresIso;
        params.order.activatedAt = nowIso;
        params.order.updatedAt = nowIso;
      }
    }

    if (params.user && ['pro', 'executive'].includes(params.plan)) {
      params.user.plan = params.plan;
      params.user.billingCycle = normalizedCycle;
      params.user.monthsPaid = finalMonthsPaid;
      params.user.creditsRemaining = 9999;
      params.user.subscriptionExpiresAt = targetExpiresIso;
      if (params.customerId) params.user.stripeCustomerId = params.customerId;
      if (params.subscriptionId) params.user.stripeSubscriptionId = params.subscriptionId;
      params.user.stripeStatus = 'active';
      params.user.cancelAtPeriodEnd = false;
      params.user.canceledAt = undefined;
      params.user.syncStatus = 'ok';
      params.user.syncError = undefined;
      params.user.lastSyncAt = nowIso;
      params.user.status = 'active';
      params.user.planUpdatedAt = nowMs;
      params.user.updatedAt = nowIso;
      syncDuplicateBackendUsers(params.user);
    }

    return {
      monthsPaid: finalMonthsPaid,
      subscriptionExpiresAt: targetExpiresIso
    };
  }

  function applySyncSubscriptionExpiration(
    record?: BackendUserRecord | null,
    allowImmediateForRecurring = false
  ): boolean {
    if (!record || record.plan === 'free') return false;
    const cleanEmail = String(record.email || '').trim().toLowerCase();
    if (record.role === 'admin' || ADMIN_EMAILS_BACKEND.has(cleanEmail)) return false;
    if (!record.subscriptionExpiresAt) return false;

    const expMs = Date.parse(record.subscriptionExpiresAt);
    if (!Number.isFinite(expMs) || expMs > Date.now()) return false;

    const hasLiveRecurringStripeSub = Boolean(
      record.stripeSubscriptionId &&
        record.stripeSubscriptionId.startsWith('sub_') &&
        !record.stripeSubscriptionId.startsWith('sub_promo_') &&
        record.stripeStatus !== 'canceled'
    );

    if (
      !hasLiveRecurringStripeSub ||
      allowImmediateForRecurring ||
      expMs < Date.now() - 24 * 60 * 60 * 1000
    ) {
      const nowMs = Date.now();
      const freeDefault = getFreePlanDefaultCredits();
      record.plan = 'free';
      record.creditsRemaining = Math.min(record.creditsRemaining ?? freeDefault, freeDefault);
      record.stripeStatus = 'canceled';
      record.cancelAtPeriodEnd = false;
      record.subscriptionExpiresAt = undefined;
      record.monthsPaid = 0;
      record.planUpdatedAt = nowMs;
      record.updatedAt = new Date(nowMs).toISOString();
      syncDuplicateBackendUsers(record);
      return true;
    }
    return false;
  }

  const cachedGatewayProductIds: Record<'pro' | 'executive', string | null> = {
    pro: null,
    executive: null
  };

  async function ensureGatewayProductId(plan: 'pro' | 'executive'): Promise<string> {
    if (!stripeClient) throw new Error('Processador de cartão indisponível.');
    const existingCached = cachedGatewayProductIds[plan];
    if (existingCached) return existingCached;

    const targetName =
      plan === 'executive'
        ? 'ResumeSpec - Plano Executivo VIP'
        : 'ResumeSpec - Plano Profissional Pro';

    const list = await stripeClient.products.list({ active: true, limit: 25 });
    const found = list.data.find((p) => p.metadata?.saasPlanId === plan || p.name === targetName);
    if (found) {
      cachedGatewayProductIds[plan] = found.id;
      return found.id;
    }

    const created = await stripeClient.products.create({
      name: targetName,
      description:
        plan === 'executive'
          ? 'Acesso Executivo VIP com Simulador de Entrevistas STAR, Radar ATS e Exportações Ilimitadas.'
          : 'Acesso Profissional Pro com Radar ATS, Otimizador IA e Exportações Word/PDF Ilimitadas.',
      metadata: { saasPlanId: plan }
    });
    cachedGatewayProductIds[plan] = created.id;
    return created.id;
  }

  function normalizeCouponRecord(raw: any): any | null {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '').trim().slice(0, 128);
    const code = String(raw.code || '').trim().toUpperCase().slice(0, 40);
    if (!id || !code) return null;
    const rawPct = Number(raw.discountPercent);
    const discountPercent = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
    const rawMax = Number(raw.maxUses);
    const maxUses = Number.isFinite(rawMax) && rawMax >= 0 ? Math.floor(rawMax) : 100;
    const rawUsed = Number(raw.usedCount);
    const usedCount = Number.isFinite(rawUsed) && rawUsed >= 0 ? Math.floor(rawUsed) : 0;
    const expiresAtRaw = typeof raw.expiresAt === 'string' ? raw.expiresAt.trim().slice(0, 50) : '';
    const expiresAt = expiresAtRaw && Number.isFinite(Date.parse(expiresAtRaw)) ? expiresAtRaw : '';
    const redeemedOrderIds = Array.isArray(raw.redeemedOrderIds)
      ? raw.redeemedOrderIds.map((v: any) => String(v)).filter(Boolean).slice(-500)
      : [];
    return {
      id,
      code,
      discountPercent,
      maxUses,
      usedCount,
      expiresAt,
      active: Boolean(raw.active),
      createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt.slice(0, 50) : new Date().toISOString(),
      ...(typeof raw.updatedAt === 'string' && raw.updatedAt ? { updatedAt: raw.updatedAt.slice(0, 50) } : {}),
      ...(redeemedOrderIds.length > 0 ? { redeemedOrderIds } : {})
    };
  }

  function sanitizePublicCoupon(raw: any) {
    const norm = normalizeCouponRecord(raw);
    if (!norm) return null;
    return {
      id: norm.id,
      code: norm.code,
      discountPercent: norm.discountPercent,
      maxUses: norm.maxUses,
      usedCount: norm.usedCount,
      expiresAt: norm.expiresAt,
      active: norm.active,
      createdAt: norm.createdAt
    };
  }

  function evaluateCouponCandidate(couponCode?: string): {
    status: 'none' | 'applied' | 'invalid' | 'expired' | 'limit_reached';
    coupon: any | null;
    discountPercent: number;
    error?: string;
  } {
    const codeClean = String(couponCode || '').trim().toUpperCase();
    if (!codeClean) {
      return { status: 'none', coupon: null, discountPercent: 0 };
    }
    const matches = (authStore.coupons || []).filter(
      (c) => String(c?.code || '').trim().toUpperCase() === codeClean
    );
    if (matches.length === 0) {
      return {
        status: 'invalid',
        coupon: null,
        discountPercent: 0,
        error: 'Cupom inválido ou não encontrado. Verifique o código digitado.'
      };
    }

    const now = Date.now();
    const checkCoupon = (c: any) => {
      const isActive = Boolean(c?.active);
      const expMs = c?.expiresAt ? Date.parse(String(c.expiresAt)) : NaN;
      const isExpired = Number.isFinite(expMs) && expMs < now;
      const maxUses = Number(c?.maxUses) || 0;
      const usedCount = Number(c?.usedCount) || 0;
      const isLimitReached = maxUses > 0 && usedCount >= maxUses;
      const pct = Math.min(100, Math.max(0, Number(c?.discountPercent) || 0));
      return { isActive, isExpired, isLimitReached, pct };
    };

    const activeMatches = matches.filter((c) => c?.active);
    if (activeMatches.length === 0) {
      return {
        status: 'invalid',
        coupon: null,
        discountPercent: 0,
        error: 'Este cupom está pausado ou desativado.'
      };
    }

    // Prefer an active, valid, non-expired, non-exhausted coupon if duplicate codes exist
    const validMatch = activeMatches.find((c) => {
      const st = checkCoupon(c);
      return !st.isExpired && !st.isLimitReached && st.pct > 0;
    });
    if (validMatch) {
      const st = checkCoupon(validMatch);
      return {
        status: 'applied',
        coupon: validMatch,
        discountPercent: st.pct
      };
    }

    const first = activeMatches[0];
    const firstState = checkCoupon(first);
    if (firstState.isExpired) {
      return {
        status: 'expired',
        coupon: null,
        discountPercent: 0,
        error: 'Este cupom já expirou.'
      };
    }
    if (firstState.isLimitReached) {
      return {
        status: 'limit_reached',
        coupon: null,
        discountPercent: 0,
        error: 'Este cupom atingiu o limite máximo de utilizações.'
      };
    }
    return {
      status: 'invalid',
      coupon: null,
      discountPercent: 0,
      error: 'Cupom inválido ou sem desconto configurado.'
    };
  }

  function resolveServerPlanPricing(
    rawPlan?: string,
    rawCycle?: string,
    couponCode?: string
  ) {
    const plan: 'pro' | 'executive' = rawPlan === 'executive' ? 'executive' : 'pro';
    const billingCycle = normalizeServerCycle(rawCycle);
    const spec = getServerCycleSpec(billingCycle);

    const editablePlans: any[] = Array.isArray(authStore.adminConfig?.editablePlans)
      ? authStore.adminConfig.editablePlans
      : [];
    const matchedPlan = editablePlans.find((p) => p?.id === plan);

    const monthlyUSD = Number(matchedPlan?.priceMonthlyValue) > 0
      ? Number(matchedPlan.priceMonthlyValue)
      : plan === 'executive'
      ? 12
      : 8;

    let baseUSD = monthlyUSD;
    if (billingCycle === 'quarterly') {
      baseUSD =
        Number(matchedPlan?.priceQuarterlyValue) > 0
          ? Number(matchedPlan.priceQuarterlyValue)
          : Math.round(monthlyUSD * 3 * 0.9 * 100) / 100;
    } else if (billingCycle === 'semiannual') {
      baseUSD =
        Number(matchedPlan?.priceSemiannualValue) > 0
          ? Number(matchedPlan.priceSemiannualValue)
          : Math.round(monthlyUSD * 6 * 0.82 * 100) / 100;
    } else if (billingCycle === 'yearly') {
      baseUSD =
        Number(matchedPlan?.priceYearlyValue) > 0
          ? Number(matchedPlan.priceYearlyValue)
          : Math.round(monthlyUSD * 12 * 0.75 * 100) / 100;
    }

    const couponEval = evaluateCouponCandidate(couponCode);
    const validDiscountPct = couponEval.status === 'applied' ? couponEval.discountPercent : 0;
    const appliedCoupon = couponEval.status === 'applied' ? couponEval.coupon : null;

    const finalPriceUSD = Math.max(0, Math.round(baseUSD * (1 - validDiscountPct / 100) * 100) / 100);
    return {
      plan,
      billingCycle,
      spec,
      monthlyUSD,
      baseUSD,
      discountRate: validDiscountPct,
      appliedCoupon,
      couponStatus: couponEval.status,
      couponError: couponEval.error,
      finalPriceUSD,
      planLabel: plan === 'executive' ? 'Executivo VIP' : 'Profissional Pro'
    };
  }

  function sanitizeStripePaymentLinkUrl(raw?: unknown): string {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return '';
      const host = parsed.hostname.toLowerCase();
      if (host !== 'buy.stripe.com' && host !== 'donate.stripe.com') return '';
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return '';
    }
  }

  function getConfiguredStripePaymentLinks(): Record<string, string> {
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    const rawMap = gov?.stripePaymentLinks;
    if (!rawMap || typeof rawMap !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawMap)) {
      if (!/^(pro|executive)_(monthly|quarterly|semiannual|yearly)$/.test(k)) continue;
      const clean = sanitizeStripePaymentLinkUrl(v);
      if (clean) out[k] = clean;
    }
    return out;
  }

  function maskEmailForHint(email?: string): string {
    const clean = String(email || '').trim();
    const parts = clean.split('@');
    if (parts.length !== 2 || !parts[0]) return '';
    const local = parts[0];
    const maskedLocal =
      local.length <= 2 ? `${local[0]}***` : `${local[0]}***${local[local.length - 1]}`;
    return `${maskedLocal}@${parts[1]}`;
  }

  async function inferPlanAndCycleFromStripeSession(
    session: Stripe.Checkout.Session,
    sub?: Stripe.Subscription | null
  ): Promise<{
    plan: 'pro' | 'executive';
    billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
    monthsPaid: number;
    quantity: number;
    isPaymentLink: boolean;
  }> {
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    const configuredLinks = getConfiguredStripePaymentLinks();
    const configuredLinkIds: Record<string, string> =
      gov?.stripePaymentLinkIds && typeof gov.stripePaymentLinkIds === 'object'
        ? gov.stripePaymentLinkIds
        : {};

    let inferredPlan: 'pro' | 'executive' | null =
      session.metadata?.plan === 'executive' || sub?.metadata?.plan === 'executive'
        ? 'executive'
        : session.metadata?.plan === 'pro' || sub?.metadata?.plan === 'pro'
        ? 'pro'
        : null;

    let inferredCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | null =
      session.metadata?.billingCycle
        ? normalizeServerCycle(session.metadata.billingCycle)
        : sub?.metadata?.billingCycle
        ? normalizeServerCycle(sub.metadata.billingCycle)
        : null;

    const plinkId =
      typeof session.payment_link === 'string'
        ? session.payment_link
        : (session.payment_link as any)?.id || '';

    if (plinkId && (!inferredPlan || !inferredCycle)) {
      for (const [key, storedId] of Object.entries(configuredLinkIds)) {
        if (storedId === plinkId) {
          const [kPlan, kCycle] = key.split('_');
          if (!inferredPlan && (kPlan === 'executive' || kPlan === 'pro')) inferredPlan = kPlan;
          if (!inferredCycle && kCycle) inferredCycle = normalizeServerCycle(kCycle);
        }
      }
      if ((!inferredPlan || !inferredCycle) && stripeClient) {
        const plinkObj = await stripeClient.paymentLinks.retrieve(plinkId).catch(() => null);
        if (plinkObj) {
          if (!inferredPlan && (plinkObj.metadata?.plan === 'executive' || plinkObj.metadata?.plan === 'pro')) {
            inferredPlan = plinkObj.metadata.plan;
          }
          if (!inferredCycle && plinkObj.metadata?.billingCycle) {
            inferredCycle = normalizeServerCycle(plinkObj.metadata.billingCycle);
          }
          const cleanPlinkUrl = sanitizeStripePaymentLinkUrl(plinkObj.url);
          if (cleanPlinkUrl && (!inferredPlan || !inferredCycle)) {
            for (const [key, urlVal] of Object.entries(configuredLinks)) {
              if (urlVal === cleanPlinkUrl) {
                const [kPlan, kCycle] = key.split('_');
                if (!inferredPlan && (kPlan === 'executive' || kPlan === 'pro')) inferredPlan = kPlan;
                if (!inferredCycle && kCycle) inferredCycle = normalizeServerCycle(kCycle);
              }
            }
          }
        }
      }
    }

    const firstLineItem = (session as any).line_items?.data?.[0];
    const quantity = Math.max(1, Number(firstLineItem?.quantity) || 1);
    const price = firstLineItem?.price;
    const product = price?.product && typeof price.product === 'object' ? price.product : null;

    if (!inferredPlan) {
      const prodPlanMeta = product?.metadata?.saasPlanId;
      const prodText = `${product?.name || ''} ${firstLineItem?.description || ''}`.toLowerCase();
      if (prodPlanMeta === 'executive' || /executivo|executive|\bvip\b/i.test(prodText)) {
        inferredPlan = 'executive';
      } else {
        inferredPlan = 'pro';
      }
    }

    if (!inferredCycle) {
      if (price?.recurring?.interval === 'year') {
        inferredCycle = 'yearly';
      } else if (price?.recurring?.interval === 'month') {
        const count = Number(price.recurring.interval_count) || 1;
        if (count >= 12) inferredCycle = 'yearly';
        else if (count >= 6) inferredCycle = 'semiannual';
        else if (count >= 3) inferredCycle = 'quarterly';
        else inferredCycle = 'monthly';
      } else {
        const descText = `${product?.name || ''} ${firstLineItem?.description || ''}`.toLowerCase();
        if (/anual|yearly|annual|12\s*(meses|months)/i.test(descText)) inferredCycle = 'yearly';
        else if (/semestral|semiannual|semi-annual|6\s*(meses|months)/i.test(descText)) inferredCycle = 'semiannual';
        else if (/trimestral|quarterly|3\s*(meses|months)/i.test(descText)) inferredCycle = 'quarterly';
        else inferredCycle = 'monthly';
      }
    }

    const finalCycle = inferredCycle || 'monthly';
    const explicitMonthsMeta = Number(
      session.metadata?.monthsPaid ||
        sub?.metadata?.monthsPaid ||
        product?.metadata?.months ||
        price?.metadata?.months ||
        0
    );
    const baseMonths =
      explicitMonthsMeta > 0 ? Math.max(1, Math.round(explicitMonthsMeta)) : getServerCycleSpec(finalCycle).months;
    const monthsPaid = baseMonths * quantity;

    return {
      plan: inferredPlan || 'pro',
      billingCycle: finalCycle,
      monthsPaid,
      quantity,
      isPaymentLink: Boolean(plinkId)
    };
  }

  function buildPaymentConfigPayload() {
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    const proMonthly = resolveServerPlanPricing('pro', 'monthly').baseUSD;
    const execMonthly = resolveServerPlanPricing('executive', 'monthly').baseUSD;
    const stripePaymentLinks = getConfiguredStripePaymentLinks();
    const hasPaymentLinks = Object.keys(stripePaymentLinks).length > 0;

    return {
      cardEnabled: Boolean((stripeClient && stripePublishableKey) || stripeClient || hasPaymentLinks),
      checkoutReady: Boolean(stripeClient || hasPaymentLinks),
      configured: Boolean(stripeClient || hasPaymentLinks),
      publishableKey: stripePublishableKey,
      isTestMode: Boolean(stripeSecretKey && !stripeSecretKey.startsWith('sk_live_') && !stripeSecretKey.startsWith('rk_live_')),
      supportedCurrencies: ['usd', 'brl'],
      stripePaymentLinks,
      paymentLinksCount: Object.keys(stripePaymentLinks).length,
      pixConfig: {
        pixKey: String(gov.pixKey || process.env.PIX_KEY || '092.033.758.99').trim(),
        pixKeyType: String(
          gov.pixKey && String(gov.pixKey).trim()
            ? gov.pixKeyType || 'cpf'
            : process.env.PIX_KEY
            ? process.env.PIX_KEY_TYPE || 'cpf'
            : 'cpf'
        ).trim(),
        pixBeneficiaryName: String(gov.pixBeneficiaryName || process.env.PIX_BENEFICIARY_NAME || 'CURRICULO ESTRATEGICO').trim(),
        pixCity: String(gov.pixCity || process.env.PIX_CITY || 'SAO PAULO').trim(),
        pixStaticQrImage: typeof gov.pixStaticQrImage === 'string' ? gov.pixStaticQrImage : '',
        pixActivationHours:
          typeof gov.pixActivationHours === 'string' && gov.pixActivationHours.trim()
            ? gov.pixActivationHours
                .replace(', Sáb 09h–14h', '')
                .replace('(Seg–Sex 08h–20h)', '(Segunda a Sexta, 08h–20h)')
            : typeof process.env.PIX_ACTIVATION_HOURS === 'string' && process.env.PIX_ACTIVATION_HOURS.trim()
            ? process.env.PIX_ACTIVATION_HOURS.trim()
            : 'Ativação em até 30 minutos no horário comercial (Segunda a Sexta, 08h–20h). Suporte fechado aos fins de semana.',
        pixSupportWhatsApp: typeof gov.pixSupportWhatsApp === 'string' ? gov.pixSupportWhatsApp.trim() : ''
      },
      ibanConfig: {
        iban: String(gov.ibanNumber || process.env.IBAN_NUMBER || '0040.0000.5481.7076.1016.6').trim(),
        beneficiaryName: String(gov.ibanBeneficiaryName || process.env.IBAN_BENEFICIARY || 'Agostinho do Rosario').trim(),
        multicaixaExpressLabel: String(
          gov.multicaixaExpressLabel || 'Multicaixa Express / Transferência Bancária (IBAN)'
        ).trim(),
        activationHours:
          typeof gov.pixActivationHours === 'string' && gov.pixActivationHours.trim()
            ? gov.pixActivationHours
            : 'Ativação manual após envio do comprovativo no Suporte e conferência no extrato.'
      },
      plans: {
        pro: {
          name: 'Plano Profissional Pro',
          monthlyUSD: proMonthly,
          quarterlyUSD: resolveServerPlanPricing('pro', 'quarterly').baseUSD,
          semiannualUSD: resolveServerPlanPricing('pro', 'semiannual').baseUSD,
          yearlyUSD: resolveServerPlanPricing('pro', 'yearly').baseUSD,
          savingsYearlyPercent: 25
        },
        executive: {
          name: 'Plano Executivo VIP',
          monthlyUSD: execMonthly,
          quarterlyUSD: resolveServerPlanPricing('executive', 'quarterly').baseUSD,
          semiannualUSD: resolveServerPlanPricing('executive', 'semiannual').baseUSD,
          yearlyUSD: resolveServerPlanPricing('executive', 'yearly').baseUSD,
          savingsYearlyPercent: 25
        }
      }
    };
  }

  // 1. Public Payment Configuration (vendor-agnostic alias + backwards-compatible route)
  app.get('/api/payments/config', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    await syncPublicConfigFromFirestore(false).catch(() => {});
    res.json(buildPaymentConfigPayload());
  });

  app.get('/api/stripe/config', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    await syncPublicConfigFromFirestore(false).catch(() => {});
    res.json(buildPaymentConfigPayload());
  });

  async function computeStripeDiagnostics() {
    const secretMode = !stripeSecretKey
      ? 'missing'
      : stripeSecretKey.startsWith('sk_live_') || stripeSecretKey.startsWith('rk_live_')
      ? 'live'
      : 'test';
    const publishableMode = !stripePublishableKey
      ? 'missing'
      : stripePublishableKey.startsWith('pk_live_')
      ? 'live'
      : 'test';
    const keysMatchMode = secretMode !== 'missing' && publishableMode !== 'missing' && secretMode === publishableMode;
    const configuredLinks = getConfiguredStripePaymentLinks();

    if (!stripeClient) {
      return {
        ready: false,
        checkoutReady: Object.keys(configuredLinks).length > 0,
        runtime: isVercelEnv ? 'vercel' : 'node',
        hasSecretKey: Boolean(stripeSecretKey),
        hasPublishableKey: Boolean(stripePublishableKey),
        secretMode,
        publishableMode,
        keysMatchMode,
        webhookConfigured: Boolean(stripeWebhookSecret),
        apiReachable: false,
        paymentLinksApiReachable: false,
        configuredPaymentLinksCount: Object.keys(configuredLinks).length,
        checkedAt: new Date().toISOString(),
        error: isVercelEnv
          ? 'STRIPE_SECRET_KEY ausente nas Environment Variables do Vercel.'
          : 'Chave secreta Stripe não configurada (STRIPE_SECRET_KEY).'
      };
    }

    try {
      const [productsList, paymentLinksList] = await Promise.all([
        stripeClient.products.list({ limit: 1 }),
        stripeClient.paymentLinks.list({ active: true, limit: 1 }).catch(() => null)
      ]);
      const modeWarning = !stripePublishableKey
        ? 'STRIPE_PUBLISHABLE_KEY ausente no ambiente (Cartão Direto/Element precisa da chave pk_).'
        : !keysMatchMode
        ? `Chaves com modos diferentes (${secretMode} vs ${publishableMode}). Use ambas Live ou ambas Test.`
        : undefined;
      return {
        ready: Boolean(stripeClient && stripePublishableKey && keysMatchMode),
        checkoutReady: Boolean(stripeClient && productsList),
        runtime: isVercelEnv ? 'vercel' : 'node',
        hasSecretKey: Boolean(stripeSecretKey),
        hasPublishableKey: Boolean(stripePublishableKey),
        secretMode,
        publishableMode,
        keysMatchMode,
        webhookConfigured: Boolean(stripeWebhookSecret),
        apiReachable: true,
        paymentLinksApiReachable: Boolean(paymentLinksList),
        configuredPaymentLinksCount: Object.keys(configuredLinks).length,
        checkedAt: new Date().toISOString(),
        ...(modeWarning ? { error: modeWarning } : {})
      };
    } catch (err: any) {
      return {
        ready: false,
        checkoutReady: false,
        runtime: isVercelEnv ? 'vercel' : 'node',
        hasSecretKey: Boolean(stripeSecretKey),
        hasPublishableKey: Boolean(stripePublishableKey),
        secretMode,
        publishableMode,
        keysMatchMode,
        webhookConfigured: Boolean(stripeWebhookSecret),
        apiReachable: false,
        paymentLinksApiReachable: false,
        configuredPaymentLinksCount: Object.keys(configuredLinks).length,
        checkedAt: new Date().toISOString(),
        error: err?.message || 'Falha ao validar conexão com o processador de cartão.'
      };
    }
  }

  app.get('/api/payments/card-health', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const diag = await computeStripeDiagnostics();
    return res.json(diag);
  });

  function getNextSequentialOrderNumber(refDate?: Date | number): string {
    const dt = refDate instanceof Date ? refDate : new Date(refDate ?? Date.now());
    const validDt = Number.isFinite(dt.getTime()) ? dt : new Date();
    const ym = `${validDt.getFullYear()}${String(validDt.getMonth() + 1).padStart(2, '0')}`;
    const ymPrefix = `INV-${ym}-`;
    const storedMap =
      authStore.invoiceSeqByMonth && typeof authStore.invoiceSeqByMonth === 'object'
        ? authStore.invoiceSeqByMonth
        : {};
    const storedSeq = Number(storedMap[ym] || 0);
    let maxExisting = 0;
    if (authStore.ordersByUser) {
      for (const arr of Object.values(authStore.ordersByUser)) {
        if (!Array.isArray(arr)) continue;
        for (const o of arr) {
          const num = String(o?.orderNumber || '');
          if (!num.startsWith(ymPrefix)) continue;
          const tail = num.slice(ymPrefix.length);
          // Ignore legacy random 4-digit suffixes (e.g. 7224); storedSeq tracks counts >= 1000 authoritatively
          if (/^\d+$/.test(tail)) {
            const parsed = Number(tail);
            if (Number.isFinite(parsed) && parsed > 0 && parsed < 1000 && parsed > maxExisting) {
              maxExisting = parsed;
            }
          }
        }
      }
    }
    const nextSeq = Math.max(maxExisting, storedSeq) + 1;
    authStore.invoiceSeqByMonth = { ...storedMap, [ym]: nextSeq };
    return `${ymPrefix}${nextSeq}`;
  }

  function upsertUserOrder(ownerUid: string, order: any) {
    if (!order || !ownerUid) return order;
    if (!authStore.ordersByUser) authStore.ordersByUser = {};
    const existing = authStore.ordersByUser[ownerUid] || [];
    const filtered = existing.filter((o) => {
      if (!o) return false;
      if (o.id === order.id) return false;
      const isRealStripeRef = (ref: unknown) =>
        typeof ref === 'string' && /^(pi|in|ch|cs)_/.test(ref.trim());
      if (
        isRealStripeRef(order.stripePaymentIntentId) &&
        o.stripePaymentIntentId === order.stripePaymentIntentId
      ) {
        return false;
      }
      if (
        order.stripeSubscriptionId &&
        o.stripeSubscriptionId === order.stripeSubscriptionId &&
        !order.stripePaymentIntentId &&
        !o.stripePaymentIntentId
      ) {
        return false;
      }
      return true;
    });
    authStore.ordersByUser[ownerUid] = [order, ...filtered].slice(0, 100);
    return order;
  }

  function getCombinedUserOrders(userOrId: BackendUserRecord | string | undefined): any[] {
    if (!userOrId || !authStore.ordersByUser) return [];
    const userRec = typeof userOrId === 'string' ? authStore.users[userOrId] : userOrId;
    const rawId = typeof userOrId === 'string' ? userOrId : userOrId.id;
    const cleanEmail = String(userRec?.email || '').trim().toLowerCase();
    const candidateKeys = new Set<string>([rawId]);
    if (userRec?.id) candidateKeys.add(userRec.id);
    if (userRec?.firebaseUid) candidateKeys.add(userRec.firebaseUid);
    if (cleanEmail) {
      for (const sibling of findBackendUsersByEmail(cleanEmail)) {
        if (sibling.id) candidateKeys.add(sibling.id);
        if (sibling.firebaseUid) candidateKeys.add(sibling.firebaseUid);
      }
    }

    const byId = new Map<string, any>();
    for (const [bucketKey, list] of Object.entries(authStore.ordersByUser)) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item?.id) continue;
        const itemEmail = String(item.userEmail || '').trim().toLowerCase();
        const matchesUser =
          candidateKeys.has(bucketKey) ||
          (item.userId && candidateKeys.has(String(item.userId))) ||
          (cleanEmail && itemEmail === cleanEmail);
        if (matchesUser) {
          byId.set(item.id, item);
        }
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }

  function findUserByStripeRefs(refs: {
    userId?: string | null;
    email?: string | null;
    customerId?: string | null;
    subscriptionId?: string | null;
  }): BackendUserRecord | undefined {
    const uid = refs.userId ? String(refs.userId).trim() : '';
    if (uid && authStore.users[uid]) return authStore.users[uid];
    if (uid) {
      const byFb = Object.values(authStore.users).find((u) => u.firebaseUid === uid);
      if (byFb) return byFb;
    }
    const cleanEmail = refs.email ? String(refs.email).trim().toLowerCase() : '';
    if (cleanEmail) {
      const byEmail = findBackendUserByEmail(cleanEmail);
      if (byEmail) return byEmail;
    }
    const cusId = refs.customerId ? String(refs.customerId).trim() : '';
    if (cusId) {
      const byCus = Object.values(authStore.users).find((u) => u.stripeCustomerId === cusId);
      if (byCus) return byCus;
    }
    const subId = refs.subscriptionId ? String(refs.subscriptionId).trim() : '';
    if (subId) {
      const bySub = Object.values(authStore.users).find((u) => u.stripeSubscriptionId === subId);
      if (bySub) return bySub;
    }
    return undefined;
  }

  const SUPPORT_EMAIL = String(process.env.SUPPORT_EMAIL || 'support@resumespec.com').trim();
  const DEFAULT_FROM_EMAIL = String(
    process.env.NOTIFICATION_FROM_EMAIL || `ResumeSpec <${SUPPORT_EMAIL}>`
  ).trim();

  type EmailLangCode = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it';

  function escapeEmailHtml(raw: unknown): string {
    return String(raw ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolveEmailLang(preferred?: unknown, req?: express.Request): EmailLangCode {
    const candidates: string[] = [];
    if (typeof preferred === 'string' && preferred.trim()) {
      candidates.push(preferred.trim().toLowerCase());
    }
    const acceptLang = req ? String(req.headers['accept-language'] || '').trim().toLowerCase() : '';
    if (acceptLang) {
      for (const part of acceptLang.split(',')) {
        const tag = part.split(';')[0]?.trim();
        if (tag) candidates.push(tag);
      }
    }
    for (const c of candidates) {
      const base = c.split(/[-_]/)[0];
      if (base === 'pt' || base === 'en' || base === 'es' || base === 'fr' || base === 'de' || base === 'it') {
        return base;
      }
    }
    return 'pt';
  }

  const OFFICIAL_PUBLIC_SITE_URL = 'https://www.resumespec.com';

  function isPreviewOrLocalHostname(hostname: string): boolean {
    const clean = String(hostname || '').trim().toLowerCase().replace(/:\d+$/, '');
    if (!clean) return true;
    return (
      clean === 'localhost' ||
      clean === '127.0.0.1' ||
      clean === '[::1]' ||
      clean.startsWith('ais-dev-') ||
      clean.startsWith('ais-pre-') ||
      clean.endsWith('.run.app') ||
      clean.endsWith('.aistudio.google.com')
    );
  }

  function resolvePublicAppBaseUrl(req?: express.Request): string {
    const explicitPublic = [process.env.EMAIL_PUBLIC_URL, process.env.PUBLIC_SITE_URL]
      .map((v) => String(v || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
      .find((v) => /^https?:\/\//i.test(v));
    if (explicitPublic) {
      return explicitPublic;
    }

    const envUrl = String(process.env.APP_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      try {
        const parsed = new URL(envUrl);
        if (!isPreviewOrLocalHostname(parsed.hostname)) {
          return envUrl;
        }
      } catch {
        // ignore malformed APP_URL
      }
    }

    if (req) {
      const hostHeader = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      if (hostHeader && !isPreviewOrLocalHostname(hostHeader)) {
        return `${protoHeader === 'http' ? 'http' : 'https'}://${hostHeader}`;
      }
    }

    return OFFICIAL_PUBLIC_SITE_URL;
  }

  function buildBrandedEmailHtml(opts: {
    lang: EmailLangCode;
    preheader: string;
    heading: string;
    bodyParagraphs: string[];
    bullets?: string[];
    ctaLabel?: string;
    ctaUrl?: string;
    footerNote: string;
  }): string {
    const safePreheader = escapeEmailHtml(opts.preheader);
    const safeHeading = escapeEmailHtml(opts.heading);
    const paragraphsHtml = opts.bodyParagraphs
      .map(
        (p) =>
          `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#334155;">${escapeEmailHtml(p)}</p>`
      )
      .join('');
    const bulletsHtml =
      opts.bullets && opts.bullets.length > 0
        ? `<ul style="margin:16px 0 20px 0;padding:16px 18px 16px 34px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;color:#1e293b;font-size:14px;line-height:1.65;">${opts.bullets
            .map((b) => `<li style="margin:0 0 6px 0;">${escapeEmailHtml(b)}</li>`)
            .join('')}</ul>`
        : '';
    const ctaHtml =
      opts.ctaLabel && opts.ctaUrl && /^https?:\/\//i.test(opts.ctaUrl)
        ? `<div style="margin:24px 0 8px 0;"><a href="${escapeEmailHtml(
            opts.ctaUrl
          )}" style="display:inline-block;padding:12px 24px;background:#0f172a;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:8px;">${escapeEmailHtml(
            opts.ctaLabel
          )}</a></div>`
        : '';
    const safeSupport = escapeEmailHtml(SUPPORT_EMAIL);
    const safeFooterNote = escapeEmailHtml(opts.footerNote);
    const year = new Date().getFullYear();

    return `<!doctype html>
<html lang="${opts.lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeHeading}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="background:#0f172a;padding:22px 28px;">
                <span style="font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">ResumeSpec</span>
                <span style="display:inline-block;margin-left:8px;font-size:11px;font-weight:600;color:#fbbf24;text-transform:uppercase;letter-spacing:0.06em;">Official</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:800;color:#0f172a;">${safeHeading}</h1>
                ${paragraphsHtml}
                ${bulletsHtml}
                ${ctaHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.55;color:#64748b;">
                <p style="margin:0 0 6px 0;">${safeFooterNote}</p>
                <p style="margin:0;">
                  <a href="mailto:${safeSupport}" style="color:#0f172a;font-weight:600;text-decoration:underline;">${safeSupport}</a>
                  &nbsp;·&nbsp; © ${year} ResumeSpec
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  }

  let cachedSmtpTransporter: Transporter | null = null;
  let cachedSmtpSignature = '';
  let lastEmailDelivery: {
    ok: boolean;
    status: 'sent' | 'not_configured' | 'failed';
    provider?: 'smtp' | 'resend';
    context?: string;
    error?: string;
    at: string;
  } | null = null;

  function getHostingerSmtpConfig() {
    const pass = String(process.env.SMTP_PASS || '').trim();
    if (!pass) return null;
    const host = String(process.env.SMTP_HOST || 'smtp.hostinger.com').trim();
    const rawPort = Number(process.env.SMTP_PORT || 465);
    const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? Math.round(rawPort) : 465;
    const user = String(process.env.SMTP_USER || SUPPORT_EMAIL).trim();
    const secure = process.env.SMTP_SECURE ? String(process.env.SMTP_SECURE).toLowerCase() === 'true' : port === 465;
    return { host, port, user, pass, secure };
  }

  function getActiveEmailProvider(): 'smtp' | 'resend' | 'none' {
    if (getHostingerSmtpConfig()) return 'smtp';
    if (String(process.env.RESEND_API_KEY || '').trim()) return 'resend';
    return 'none';
  }

  function isEmailSendingConfigured(): boolean {
    return getActiveEmailProvider() !== 'none';
  }

  function getSmtpTransporter(cfg: {
    host: string;
    port: number;
    user: string;
    pass: string;
    secure: boolean;
  }): Transporter {
    const sig = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.pass.length}`;
    if (!cachedSmtpTransporter || cachedSmtpSignature !== sig) {
      cachedSmtpTransporter = nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        auth: {
          user: cfg.user,
          pass: cfg.pass
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
      cachedSmtpSignature = sig;
    }
    return cachedSmtpTransporter;
  }

  async function sendResumespecEmail(params: {
    to: string | string[];
    subject: string;
    text: string;
    html?: string;
    replyTo?: string;
    context?: string;
  }): Promise<{ ok: boolean; status: 'sent' | 'not_configured' | 'failed'; provider?: 'smtp' | 'resend'; error?: string }> {
    const emailContext = params.context || 'generic';
    const recordDelivery = (res: { ok: boolean; status: 'sent' | 'not_configured' | 'failed'; provider?: 'smtp' | 'resend'; error?: string }) => {
      lastEmailDelivery = { ...res, context: emailContext, at: new Date().toISOString() };
      if (!res.ok) {
        console.error(`[Email][${emailContext}] status=${res.status} provider=${res.provider || 'none'} error=${res.error || 'unknown'}`);
      }
      return res;
    };

    const recipients = (Array.isArray(params.to) ? params.to : [params.to])
      .map((r) => String(r || '').trim().toLowerCase())
      .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r));
    if (recipients.length === 0) {
      return recordDelivery({ ok: false, status: 'failed', error: 'Destinatário de e-mail inválido.' });
    }
    const safeReplyTo =
      params.replyTo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.replyTo.trim())
        ? params.replyTo.trim()
        : SUPPORT_EMAIL;
    const safeSubject = String(params.subject || 'ResumeSpec').slice(0, 180);
    const safeText = String(params.text || '');

    // 1. Primary: Hostinger SMTP (uses support@resumespec.com directly with zero third-party fees)
    const smtpCfg = getHostingerSmtpConfig();
    if (smtpCfg) {
      try {
        const transporter = getSmtpTransporter(smtpCfg);
        await transporter.sendMail({
          from: DEFAULT_FROM_EMAIL,
          to: recipients,
          replyTo: safeReplyTo,
          subject: safeSubject,
          text: safeText,
          ...(params.html ? { html: params.html } : {})
        });
        return recordDelivery({ ok: true, status: 'sent', provider: 'smtp' });
      } catch (err: any) {
        return recordDelivery({
          ok: false,
          status: 'failed',
          provider: 'smtp',
          error: `Erro SMTP Hostinger: ${String(err?.message || 'falha na ligação/autenticação').slice(0, 180)}`
        });
      }
    }

    // 2. Fallback: Resend API (optional if RESEND_API_KEY is configured instead of SMTP)
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();
    if (!apiKey) {
      return recordDelivery({
        ok: false,
        status: 'not_configured',
        error: 'Configure SMTP_PASS (Hostinger) ou RESEND_API_KEY no painel de Secrets.'
      });
    }
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: DEFAULT_FROM_EMAIL,
          to: recipients,
          reply_to: safeReplyTo,
          subject: safeSubject,
          text: safeText,
          ...(params.html ? { html: params.html } : {})
        })
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return recordDelivery({
          ok: false,
          status: 'failed',
          provider: 'resend',
          error: `Resend HTTP ${resp.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`
        });
      }
      return recordDelivery({ ok: true, status: 'sent', provider: 'resend' });
    } catch (err: any) {
      return recordDelivery({ ok: false, status: 'failed', provider: 'resend', error: err?.message || 'Erro de rede ao enviar e-mail.' });
    }
  }

  const welcomeEmailInFlight = new Set<string>();
  const welcomeEmailDispatchedKeys = new Set<string>();

  function getWelcomeEmailKeys(user: { id?: string; firebaseUid?: string; email?: string }, extraUid?: string): string[] {
    const keys: string[] = [];
    const cleanEmail = String(user.email || '').trim().toLowerCase();
    if (cleanEmail) keys.push(`email:${cleanEmail}`);
    if (user.id) keys.push(`uid:${user.id}`);
    if (user.firebaseUid) keys.push(`uid:${user.firebaseUid}`);
    if (extraUid) keys.push(`uid:${extraUid}`);
    return Array.from(new Set(keys));
  }

  async function sendWelcomeEmail(
    user: BackendUserRecord,
    req?: express.Request,
    preferredLang?: unknown,
    opts?: { firebaseIdToken?: string; firebaseUid?: string }
  ): Promise<string | undefined> {
    if (!user || !user.email || user.welcomeEmailSentAt) return user?.welcomeEmailSentAt;
    const cleanEmail = String(user.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return undefined;

    const existingWithSent = findBackendUsersByEmail(cleanEmail).find((u) => Boolean(u.welcomeEmailSentAt));
    if (existingWithSent?.welcomeEmailSentAt) {
      user.welcomeEmailSentAt = existingWithSent.welcomeEmailSentAt;
      syncDuplicateBackendUsers(user);
      return existingWithSent.welcomeEmailSentAt;
    }

    const keys = getWelcomeEmailKeys(user, opts?.firebaseUid);
    if (keys.some((k) => welcomeEmailInFlight.has(k) || welcomeEmailDispatchedKeys.has(k))) {
      return user.welcomeEmailSentAt;
    }

    const reservedAt = new Date().toISOString();
    keys.forEach((k) => welcomeEmailInFlight.add(k));
    user.welcomeEmailSentAt = reservedAt;
    syncDuplicateBackendUsers(user);
    persistAuthStore();

    try {
      const acceptLang = req ? String(req.headers['accept-language'] || '') : '';
      const lang: SharedEmailLangCode = resolveSharedEmailLang(
        preferredLang || user.preferredLanguage,
        acceptLang
      );
      const appUrl = resolvePublicAppBaseUrl(req);
      const rendered = buildWelcomeEmailTemplate({
        lang,
        name: user.name,
        email: user.email,
        targetRole: user.targetRole,
        plan: user.plan,
        appUrl,
        supportEmail: SUPPORT_EMAIL
      });

      const result = await sendResumespecEmail({
        to: user.email,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
        replyTo: SUPPORT_EMAIL,
        context: 'welcome'
      });

      if (result.ok) {
        keys.forEach((k) => welcomeEmailDispatchedKeys.add(k));
        if (opts?.firebaseIdToken && opts?.firebaseUid) {
          void markFirestoreWelcomeEmailSent(opts.firebaseUid, opts.firebaseIdToken, reservedAt);
        }
        return reservedAt;
      }

      // Delivery failed or provider unconfigured: clear reservation so state stays accurate
      user.welcomeEmailSentAt = undefined;
      for (const dup of findBackendUsersByEmail(cleanEmail)) {
        if (dup.welcomeEmailSentAt === reservedAt) dup.welcomeEmailSentAt = undefined;
      }
      persistAuthStore();
      return undefined;
    } finally {
      keys.forEach((k) => welcomeEmailInFlight.delete(k));
    }
  }

  function pushInAppNotification(
    userId: string | undefined,
    opts: {
      id?: string;
      eventType?: 'translation' | 'export' | 'resume_update';
      title: string;
      message: string;
      channelEmail?: boolean;
      emailDeliveryStatus?: 'not_requested' | 'sent' | 'queued';
      targetResource?: string;
      createdAt?: string;
    }
  ) {
    if (!userId || String(userId).startsWith('pending_')) return null;
    if (!authStore.notificationsByUser) authStore.notificationsByUser = {};
    const nowIso = opts.createdAt || new Date().toISOString();
    const safeId = String(opts.id || `ntf_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`)
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128);
    const item = {
      id: safeId,
      userId,
      eventType: opts.eventType || 'resume_update',
      title: String(opts.title || 'Notificação').slice(0, 140),
      message: String(opts.message || '').slice(0, 500),
      channelSystem: true,
      channelEmail: Boolean(opts.channelEmail),
      emailDeliveryStatus: opts.emailDeliveryStatus || (opts.channelEmail ? 'queued' : 'not_requested'),
      read: false,
      createdAt: nowIso,
      ...(opts.targetResource ? { targetResource: String(opts.targetResource).slice(0, 180) } : {})
    };
    const existing = authStore.notificationsByUser[userId] || [];
    authStore.notificationsByUser[userId] = [item, ...existing.filter((n) => n.id !== safeId)].slice(0, 40);
    return item;
  }

  async function sendPlanActivatedEmail(
    order: any,
    user?: BackendUserRecord | null,
    opts?: { isRenewal?: boolean; req?: express.Request }
  ) {
    if (!order || order.confirmationEmailSentAt) return;
    const recipient = String(user?.email || order.userEmail || '').trim().toLowerCase();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return;

    const lang = resolveSharedEmailLang(
      user?.preferredLanguage,
      opts?.req ? String(opts.req.headers['accept-language'] || '') : ''
    );
    const planLabel = String(order.plan || 'pro').toLowerCase() === 'executive' ? 'VIP Executive' : 'Pro';
    const appUrl = resolvePublicAppBaseUrl(opts?.req);
    const rendered = buildPlanActivatedEmailTemplate({
      lang,
      name: String(user?.name || order.userName || recipient.split('@')[0]),
      email: recipient,
      plan: String(order.plan || 'pro'),
      billingCycle: order.billingCycle || user?.billingCycle,
      orderNumber: order.orderNumber,
      amount: typeof order.amount === 'number' ? order.amount : undefined,
      currency: order.currency,
      expiresAt: order.subscriptionExpiresAt || user?.subscriptionExpiresAt,
      isRenewal: Boolean(opts?.isRenewal),
      couponCode: order.couponCode,
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });

    const result = await sendResumespecEmail({
      to: recipient,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      replyTo: SUPPORT_EMAIL
    });

    const targetUid = user?.id || (order.userId && !String(order.userId).startsWith('pending_') ? String(order.userId) : undefined);
    if (targetUid) {
      const expiresTxt = (order.subscriptionExpiresAt || user?.subscriptionExpiresAt || '').slice(0, 10);
      pushInAppNotification(targetUid, {
        id: `ntf_sub_${String(order.id || Date.now()).slice(0, 40)}`,
        eventType: 'resume_update',
        title: opts?.isRenewal
          ? `Plano ${planLabel} renovado`
          : `Plano ${planLabel} ativado!`,
        message: expiresTxt
          ? `Subscrição ${order.orderNumber || ''} ativa até ${expiresTxt}. Todas as ferramentas do plano ${planLabel} estão disponíveis.`
          : `Subscrição ${order.orderNumber || ''} confirmada. Todas as ferramentas do plano ${planLabel} estão desbloqueadas.`,
        channelEmail: true,
        emailDeliveryStatus: result.ok ? 'sent' : 'queued',
        targetResource: 'subscription/activated'
      });
      if (user?.firebaseUid && user.firebaseUid !== targetUid) {
        pushInAppNotification(user.firebaseUid, {
          id: `ntf_sub_${String(order.id || Date.now()).slice(0, 40)}`,
          eventType: 'resume_update',
          title: opts?.isRenewal ? `Plano ${planLabel} renovado` : `Plano ${planLabel} ativado!`,
          message: `Subscrição ${order.orderNumber || ''} confirmada para o plano ${planLabel}.`,
          channelEmail: true,
          emailDeliveryStatus: result.ok ? 'sent' : 'queued',
          targetResource: 'subscription/activated'
        });
      }
      persistAuthStore();
    }

    if (result.ok) {
      order.confirmationEmailSentAt = new Date().toISOString();
      persistAuthStore();
    }
  }

  async function sendLifecycleEmail(params: {
    user?: BackendUserRecord | null;
    email?: string;
    name?: string;
    kind: LifecycleEmailKind;
    orderNumber?: string;
    amountLabel?: string;
    planLabel?: string;
    endDateLabel?: string;
    code?: string;
    detailText?: string;
    notifTitle?: string;
    notifMessage?: string;
    targetResource?: string;
    skipInApp?: boolean;
    req?: express.Request;
  }): Promise<{ ok: boolean; status: 'sent' | 'not_configured' | 'failed' }> {
    const recipient = String(params.user?.email || params.email || '').trim().toLowerCase();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { ok: false, status: 'failed' };
    }
    const lang = resolveSharedEmailLang(
      params.user?.preferredLanguage,
      params.req ? String(params.req.headers['accept-language'] || '') : ''
    );
    const appUrl = resolvePublicAppBaseUrl(params.req);
    const rendered = buildLifecycleEmailTemplate({
      kind: params.kind,
      lang,
      name: params.name || params.user?.name,
      email: recipient,
      orderNumber: params.orderNumber,
      amountLabel: params.amountLabel,
      planLabel: params.planLabel,
      endDateLabel: params.endDateLabel,
      code: params.code,
      detailText: params.detailText,
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });

    const result = await sendResumespecEmail({
      to: recipient,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      replyTo: SUPPORT_EMAIL,
      context: `lifecycle_${params.kind}`
    });

    if (!params.skipInApp && params.user?.id && params.notifTitle && params.notifMessage) {
      pushInAppNotification(params.user.id, {
        eventType: 'resume_update',
        title: params.notifTitle,
        message: params.notifMessage,
        channelEmail: true,
        emailDeliveryStatus: result.ok ? 'sent' : 'queued',
        targetResource: params.targetResource
      });
      if (params.user.firebaseUid && params.user.firebaseUid !== params.user.id) {
        pushInAppNotification(params.user.firebaseUid, {
          eventType: 'resume_update',
          title: params.notifTitle,
          message: params.notifMessage,
          channelEmail: true,
          emailDeliveryStatus: result.ok ? 'sent' : 'queued',
          targetResource: params.targetResource
        });
      }
      persistAuthStore();
    }

    return result;
  }

  async function sendSupportReplyNotificationEmail(
    thread: any,
    msg: SupportChatMessageRecord
  ) {
    const recipient = String(thread?.userEmail || '').trim().toLowerCase();
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return;
    const targetUser = authStore.users[thread.userId] || findBackendUserByEmail(recipient);
    const lang = resolveEmailLang(targetUser?.preferredLanguage);
    const isPt = lang === 'pt';
    const firstName = String(thread?.userName || targetUser?.name || '')
      .trim()
      .split(/\s+/)[0] || recipient.split('@')[0];
    const excerpt = String(msg?.text || '').trim().slice(0, 600);
    const appUrl = resolvePublicAppBaseUrl();
    const subject = isPt
      ? 'Nova resposta da equipa de suporte — ResumeSpec'
      : 'New reply from ResumeSpec Support';
    const heading = isPt
      ? `Olá, ${firstName}! Respondemos à sua mensagem.`
      : `Hi ${firstName}, we replied to your message.`;
    const bodyParagraphs = isPt
      ? [
          'A nossa equipa de suporte respondeu ao seu pedido no chat do ResumeSpec:',
          `“${excerpt}”`,
          'Pode continuar a conversa no chat da plataforma ou responder diretamente a este e-mail.'
        ]
      : [
          'Our support team replied to your conversation on ResumeSpec:',
          `“${excerpt}”`,
          'You can continue the conversation inside the app or reply directly to this email.'
        ];
    const ctaLabel = isPt ? 'Ver conversa no suporte' : 'View conversation';
    const footerNote = isPt
      ? 'Mensagem enviada pela equipa oficial de suporte:'
      : 'Sent by the official support team:';
    const text = [heading, '', ...bodyParagraphs, '', `${ctaLabel}: ${appUrl}`, '', `${footerNote} ${SUPPORT_EMAIL}`].join(
      '\n'
    );
    const html = buildBrandedEmailHtml({
      lang,
      preheader: excerpt.slice(0, 110),
      heading,
      bodyParagraphs,
      ctaLabel,
      ctaUrl: appUrl,
      footerNote
    });

    await sendResumespecEmail({
      to: recipient,
      subject,
      text,
      html,
      replyTo: SUPPORT_EMAIL
    });
  }

  function activateOrderAndUserPlan(order: any) {
    if (!order) return null;
    const wasAlreadyPaid = order.status === 'paid';
    order.status = 'paid';
    order.updatedAt = new Date().toISOString();
    const targetUser =
      (order.userId && !String(order.userId).startsWith('pending_') && authStore.users[order.userId]) ||
      (order.userEmail ? findBackendUserByEmail(order.userEmail) : undefined);
    if (targetUser) {
      order.userId = targetUser.id;
      upsertUserOrder(targetUser.id, order);
    }
    if (['pro', 'executive'].includes(order.plan)) {
      activateUserSubscriptionForCycle({
        user: targetUser || null,
        plan: order.plan,
        billingCycle: order.billingCycle,
        monthsPaid: order.monthsPaid,
        order,
        stackRemaining: true
      });
    }
    persistAuthStore();
    if (!wasAlreadyPaid && !order.confirmationEmailSentAt) {
      void sendPlanActivatedEmail(order, targetUser || null);
    }
    return targetUser || null;
  }

  function findOrderByIdAcrossStore(orderId: string): any | null {
    for (const list of Object.values(authStore.ordersByUser || {})) {
      if (!Array.isArray(list)) continue;
      const found = list.find((o) => o && (o.id === orderId || o.orderNumber === orderId));
      if (found) return found;
    }
    return null;
  }

  function buildPixPollToken(orderId: string): string {
    return crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(`pixpoll:${orderId}`).digest('hex').slice(0, 32);
  }

  async function sendAdminPixAlertEmail(order: any, req?: express.Request): Promise<{ ok: boolean; status: 'sent' | 'not_configured' | 'failed'; error?: string }> {
    const extraAdminAlert = String(process.env.ADMIN_ALERT_EMAIL || '').trim().toLowerCase();
    const recipients = Array.from(
      new Set(
        [SUPPORT_EMAIL, extraAdminAlert]
          .map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      )
    );
    const methodLabel =
      order.paymentMethod === 'multicaixa'
        ? 'Multicaixa Express'
        : order.paymentMethod === 'transfer'
        ? 'Transferência Bancária (IBAN)'
        : 'Pix';
    const amountStr =
      String(order.currency || '').toUpperCase() === 'BRL'
        ? `R$ ${Number(order.amount || 0).toFixed(2)} BRL`
        : `$${Number(order.amount || 0).toFixed(2)} ${order.currency || 'USD'}`;
    const appUrl = resolvePublicAppBaseUrl(req);
    const textBody = [
      `Novo pedido via ${methodLabel} aguardando conferência no extrato bancário:`,
      `Pedido: ${order.orderNumber}`,
      `Plano: ${String(order.plan || '').toUpperCase()} (${order.billingCycle})`,
      `Valor esperado: ${amountStr}`,
      `E-mail informado: ${order.userEmail}`,
      `Pagador: ${order.userName}`,
      `Código / Referência: ${order.stripePaymentIntentId || 'Não informado'}`,
      `Comprovativo anexado: ${order.receiptUrl ? 'Sim (disponível no Painel Admin e Suporte)' : 'Não'}`,
      ``,
      `Painel Admin: ${appUrl}/admin`,
      `IMPORTANTE: Confira primeiro o recebimento no extrato oficial do seu banco antes de clicar em Aprovar no Painel Admin.`
    ].join('\n');

    return sendResumespecEmail({
      to: recipients,
      replyTo: typeof order.userEmail === 'string' ? order.userEmail : SUPPORT_EMAIL,
      subject: `[${methodLabel} Pendente] ${order.orderNumber} · ${amountStr}`,
      text: textBody,
      html: buildBrandedEmailHtml({
        lang: 'pt',
        preheader: `Novo comprovativo (${methodLabel}) aguardando aprovação: ${order.orderNumber}`,
        heading: `Pagamento Pendente: ${order.orderNumber}`,
        bodyParagraphs: [
          `Foi submetido um novo pagamento manual via ${methodLabel} aguardando revisão no Painel Admin.`,
          `Plano: ${String(order.plan || '').toUpperCase()} (${order.billingCycle}) · Valor esperado: ${amountStr}`,
          `E-mail da conta: ${order.userEmail} · Pagador: ${order.userName}`,
          `Referência / TxID: ${order.stripePaymentIntentId || 'Não informado'} · Comprovativo anexado: ${order.receiptUrl ? 'Sim' : 'Não'}`,
          'Confira o depósito no extrato bancário antes de clicar em Aprovar & Ativar no Painel Admin.'
        ],
        ctaLabel: 'Abrir Painel Admin',
        ctaUrl: `${appUrl}/admin`,
        footerNote: 'Alerta operacional enviado automaticamente para:'
      }),
      context: 'admin_manual_payment_alert'
    });
  }

  async function resolvePaymentUserFromRequest(
    req: express.Request
  ): Promise<{
    payload?: { uid: string; email: string; role: 'admin' | 'user' };
    userRecord?: BackendUserRecord;
    errorStatus?: number;
    errorMessage?: string;
  }> {
    const token = extractTokenFromRequest(req);
    const hmacPayload = token ? verifySessionToken(token) : null;
    const fbHeader = String(req.headers['x-firebase-id-token'] || '').trim();
    const candidateFbToken =
      fbHeader && fbHeader.split('.').length === 3
        ? fbHeader
        : token && token.split('.').length === 3
        ? token
        : '';

    const resolveFromFbCandidate = async () => {
      if (!candidateFbToken) return null;
      const verified = await verifyFirebaseIdToken(candidateFbToken);
      if (!verified?.sub) return null;
      let existing =
        authStore.users[verified.sub] ||
        Object.values(authStore.users).find((u) => u?.firebaseUid === verified.sub) ||
        (verified.email_verified && verified.email ? findBackendUserByEmail(verified.email) : undefined);

      if (existing?.status === 'suspended') {
        return { errorStatus: 403, errorMessage: 'Esta conta encontra-se suspensa.' };
      }

      const isVerifiedAdmin = Boolean(verified.email_verified && ADMIN_EMAILS_BACKEND.has(verified.email));
      if (!existing) {
        const nowIso = new Date().toISOString();
        existing = {
          id: verified.sub,
          firebaseUid: verified.sub,
          name: verified.name || verified.email.split('@')[0] || 'Cliente',
          email: verified.email,
          avatarUrl: verified.picture,
          role: isVerifiedAdmin ? 'admin' : 'user',
          status: 'active',
          plan: 'free',
          creditsRemaining: 0,
          creditsUsed: 0,
          totalCvGenerated: 0,
          billingCycle: 'monthly',
          authProviders: ['google'],
          createdAt: nowIso,
          updatedAt: nowIso
        };
        authStore.users[existing.id] = existing;
        persistAuthStore();
      }

      const cleanEmail = String(existing.email || verified.email || '').trim().toLowerCase();
      return {
        payload: {
          uid: existing.id,
          email: cleanEmail,
          role: existing.role === 'admin' || isVerifiedAdmin ? ('admin' as const) : ('user' as const)
        },
        userRecord: existing
      };
    };

    if (hmacPayload?.uid) {
      const sessionUser = resolveAuthenticatedUserRecord(hmacPayload);
      if (candidateFbToken) {
        const fbResolved = await resolveFromFbCandidate();
        if (
          fbResolved?.payload &&
          sessionUser &&
          fbResolved.payload.email &&
          String(sessionUser.email || '').trim().toLowerCase() &&
          fbResolved.payload.email !== String(sessionUser.email || '').trim().toLowerCase()
        ) {
          return fbResolved;
        }
        if (fbResolved?.payload && !sessionUser) {
          return fbResolved;
        }
      }
      if (sessionUser?.status === 'suspended') {
        return { errorStatus: 403, errorMessage: 'Esta conta encontra-se suspensa.' };
      }
      const cleanEmail = String(sessionUser?.email || hmacPayload.email || '').trim().toLowerCase();
      const role: 'admin' | 'user' =
        sessionUser?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(cleanEmail) ? 'admin' : 'user';
      return {
        payload: {
          uid: sessionUser?.id || hmacPayload.uid,
          email: cleanEmail,
          role
        },
        userRecord: sessionUser
      };
    }

    const fbResolved = await resolveFromFbCandidate();
    if (fbResolved) return fbResolved;

    return {};
  }

  // 1B. Check Personal Pix Payment Status (polls backend approval from Admin Panel)
  app.get('/api/payments/pix/status/:orderId', async (req, res) => {
    try {
      const authCtx = await resolvePaymentUserFromRequest(req);
      const payload = authCtx.payload || null;
      const pollTokenParam = String(req.query.pt || req.headers['x-pix-poll-token'] || '').trim();
      const orderId = String(req.params.orderId || '').trim();
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
        return res.status(400).json({ error: 'Identificador de pedido inválido.' });
      }

      const validPollToken =
        pollTokenParam.length >= 16 &&
        pollTokenParam === buildPixPollToken(orderId);

      if (!payload?.uid && !validPollToken) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }

      let order: any = null;
      let sessionUser: BackendUserRecord | undefined;
      if (payload?.uid) {
        sessionUser = authCtx.userRecord;
        const userOrders = getCombinedUserOrders(sessionUser || payload.uid);
        order = userOrders.find((o) => o?.id === orderId || o?.orderNumber === orderId) || null;
      } else if (validPollToken) {
        order = findOrderByIdAcrossStore(orderId);
      }

      if (!order) {
        return res.status(404).json({ error: 'Pedido Pix não encontrado.' });
      }

      if (order.status === 'paid') {
        const syncedUser = activateOrderAndUserPlan(order) || sessionUser;
        return res.json({
          status: 'paid',
          order: payload?.uid
            ? order
            : {
                id: order.id,
                orderNumber: order.orderNumber,
                plan: order.plan,
                billingCycle: order.billingCycle,
                amount: order.amount,
                currency: order.currency,
                status: order.status
              },
          user: payload?.uid && syncedUser ? sanitizeUser(syncedUser) : null
        });
      }

      return res.json({
        status: order.status,
        order: payload?.uid
          ? order
          : {
              id: order.id,
              orderNumber: order.orderNumber,
              plan: order.plan,
              billingCycle: order.billingCycle,
              amount: order.amount,
              currency: order.currency,
              status: order.status
            },
        user: payload?.uid && sessionUser ? sanitizeUser(sessionUser) : null
      });
    } catch (err: any) {
      console.error('Erro em GET /api/payments/pix/status:', err);
      return res.status(500).json({ error: 'Erro ao verificar estado do pagamento Pix.' });
    }
  });

  // 1C. Submit Manual Payment Proof Form (Pix, Multicaixa Express, or Bank Transfer IBAN)
  // Always forces status='pending' — ONLY Stripe card payments activate automatically.
  async function handleManualPaymentSubmit(
    req: express.Request,
    res: express.Response,
    forcedMethod?: 'pix' | 'multicaixa' | 'transfer'
  ) {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas de pagamento. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload || null;
      const sessionUser = authCtx.userRecord;

      const body = req.body || {};
      const rawMethod = String(forcedMethod || body.paymentMethod || 'pix').toLowerCase().trim();
      const paymentMethod: 'pix' | 'multicaixa' | 'transfer' =
        rawMethod === 'multicaixa'
          ? 'multicaixa'
          : rawMethod === 'transfer'
          ? 'transfer'
          : 'pix';

      const rawEmail = String(body.email || sessionUser?.email || payload?.email || '').trim().toLowerCase();
      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 180) {
        return res.status(400).json({ error: 'Informe um e-mail válido cadastrado no site.' });
      }

      const plan: 'pro' | 'executive' = body.plan === 'executive' ? 'executive' : 'pro';
      const billingCycle = normalizeServerCycle(body.billingCycle);
      const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim() : undefined;
      if (couponCode) {
        const fbToken = extractFirebaseIdTokenFromRequest(req);
        if (fbToken) {
          await syncCouponsFromFirestore(fbToken, false);
        }
        if (evaluateCouponCandidate(couponCode).status === 'invalid' && fbToken) {
          await syncCouponsFromFirestore(fbToken, true);
        }
      }
      const pricing = resolveServerPlanPricing(plan, billingCycle, couponCode);
      if (couponCode && pricing.couponStatus !== 'applied') {
        return res.status(400).json({ error: pricing.couponError || 'Cupom inválido ou indisponível.' });
      }
      if (pricing.finalPriceUSD === 0 && pricing.appliedCoupon) {
        return res.status(400).json({
          error: 'Cupons de 100% ativam o plano na hora sem precisar enviar comprovativo. Clique no botão de ativação imediata.'
        });
      }
      const isPix = paymentMethod === 'pix';
      const currency = isPix ? 'BRL' : String(body.currency || 'USD').toUpperCase() === 'BRL' ? 'BRL' : 'USD';
      const computedAmount =
        currency === 'BRL' ? Math.round(pricing.finalPriceUSD * 5.4 * 100) / 100 : pricing.finalPriceUSD;

      const payerName = sanitizeTelemetryText(
        body.payerName || sessionUser?.name || rawEmail.split('@')[0] || 'Cliente',
        120
      );
      if (payerName.length < 2) {
        return res.status(400).json({ error: 'Informe o nome completo do pagador.' });
      }

      const txId = sanitizeTelemetryText(body.txId || '', 80);
      const refPrefix = isPix ? 'CV' : 'MCX';
      const pixRefCode =
        sanitizeTelemetryText(body.pixRefCode || '', 40) || `${refPrefix}${Date.now().toString().slice(-6)}`;

      const emailBucketId = `pending_${crypto.createHash('sha256').update(rawEmail).digest('hex').slice(0, 16)}`;
      const targetAccountByEmail = findBackendUserByEmail(rawEmail);
      const sessionMatchesEmail = Boolean(
        sessionUser && String(sessionUser.email || '').trim().toLowerCase() === rawEmail
      );
      const matchedAccount = sessionMatchesEmail
        ? sessionUser
        : sessionUser?.role === 'admin' && targetAccountByEmail
        ? targetAccountByEmail
        : undefined;
      const ownerUid = matchedAccount?.id || emailBucketId;

      const orderId = `ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const now = new Date();
      const orderNumber = getNextSequentialOrderNumber(now);

      let receiptUrl: string | undefined;
      let storedMime: string | undefined;
      let storedSize: number | undefined;
      let storedSha256: string | undefined;
      let storedFileName: string | undefined;
      let storedScannedAt: string | undefined;
      const hasAttachment = typeof body.receiptBase64Data === 'string' && body.receiptBase64Data.trim().length > 0;
      if (hasAttachment) {
        if (!checkUploadRateLimit(req)) {
          return res.status(429).json({ error: 'Demasiados uploads de comprovativo. Aguarde um minuto.' });
        }
        const stored = storePixReceiptFile(orderId, body.receiptMimeType, body.receiptBase64Data, req, body.receiptFileName, {
          ownerId: ownerUid,
          ownerEmail: rawEmail
        });
        if (!stored.ok) {
          return res.status(400).json({ error: stored.error || 'Comprovativo inválido ou bloqueado pela verificação de segurança.' });
        }
        receiptUrl = stored.receiptUrl;
        storedMime = stored.mimeType;
        storedSize = stored.size;
        storedSha256 = stored.sha256;
        storedFileName = stored.fileName;
        storedScannedAt = stored.scannedAt;
      }

      const methodLabel =
        paymentMethod === 'multicaixa'
          ? 'Multicaixa Express'
          : paymentMethod === 'transfer'
          ? 'Transferência IBAN'
          : 'Pix';
      const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
      const configuredIban = String(gov.ibanNumber || '0040.0000.5481.7076.1016.6').trim();
      const configuredBeneficiary = String(gov.ibanBeneficiaryName || 'Agostinho do Rosario').trim();

      const cycleText = `${plan.toUpperCase()} (${billingCycle})`;
      const notes = [
        `Canal: ${methodLabel}`,
        !isPix ? `IBAN: ${configuredIban} (${configuredBeneficiary})` : '',
        `Ref: ${pixRefCode}`,
        `Pagador: ${payerName}`,
        `E-mail: ${rawEmail}`,
        `Plano: ${cycleText}`,
        txId ? `Hora/TxID: ${txId}` : '',
        pricing.appliedCoupon ? `Cupom: ${pricing.appliedCoupon.code} (-${pricing.discountRate}%)` : '',
        receiptUrl ? 'Comprovativo verificado (limpo) e anexado' : 'Comprovativo a enviar no Suporte'
      ]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 500);

      const pendingOrder = {
        id: orderId,
        orderNumber,
        userId: ownerUid,
        userName: payerName,
        userEmail: rawEmail,
        plan,
        billingCycle,
        monthsPaid: pricing.spec.months,
        amount: computedAmount,
        currency,
        paymentMethod,
        status: 'pending' as const,
        stripePaymentIntentId: pixRefCode,
        receiptUrl,
        ...(receiptUrl
          ? {
              receiptMimeType: storedMime,
              receiptFileName: storedFileName,
              receiptSize: storedSize,
              receiptSha256: storedSha256,
              receiptScanStatus: 'clean' as const,
              receiptScannedAt: storedScannedAt
            }
          : {}),
        ...(pricing.appliedCoupon
          ? {
              couponCode: pricing.appliedCoupon.code,
              discountPercent: pricing.discountRate
            }
          : {}),
        createdAt: now.toISOString(),
        notes
      };

      upsertUserOrder(ownerUid, pendingOrder);

      // Automatically forward comprovativo & order reference to Support Chat ONLY for the matching account email
      // (prevents an admin or mismatched session from stamping their own email onto another user's support thread)
      let forwardedToSupport = false;
      let forwardedSupportThread: any = undefined;
      let forwardedSupportMessage: any = undefined;
      if (matchedAccount && hasAttachment) {
        try {
          const originalFileName = sanitizeTelemetryText(
            body.receiptFileName || `comprovativo-${orderNumber}.${PIX_RECEIPT_MIME_EXT[storedMime || ''] || 'pdf'}`,
            120
          );
          const supportText = [
            `Comprovativo de pagamento (${methodLabel}) — Pedido ${orderNumber}`,
            `Plano: ${plan.toUpperCase()} (${billingCycle}, ${pricing.spec.months} ${pricing.spec.months === 1 ? 'mês' : 'meses'})`,
            `Valor: ${currency === 'BRL' ? `R$ ${computedAmount.toFixed(2)} BRL` : `$${computedAmount} ${currency}`}`,
            !isPix ? `IBAN destino: ${configuredIban} · ${configuredBeneficiary}` : `Ref. Pix: ${pixRefCode}`,
            txId ? `TxID/Hora: ${txId}` : ''
          ]
            .filter(Boolean)
            .join('\n');

          const appended = appendSupportChatAttachmentMessage({
            userRec: matchedAccount,
            text: supportText,
            req,
            existingAttachment: receiptUrl
              ? {
                  attachmentUrl: receiptUrl,
                  attachmentName: originalFileName,
                  attachmentMimeType: storedMime,
                  attachmentSize: storedSize
                }
              : undefined,
            attachment: receiptUrl
              ? undefined
              : {
                  name: originalFileName,
                  mimeType: String(body.receiptMimeType || storedMime || ''),
                  base64Data: String(body.receiptBase64Data)
                }
          });
          forwardedToSupport = Boolean(appended.ok);
          if (appended.ok) {
            forwardedSupportThread = appended.thread;
            forwardedSupportMessage = appended.message;
          } else {
            console.error('[ManualPayment][SupportForward] failed:', appended.error);
          }
        } catch (fwdErr: any) {
          console.error('[ManualPayment][SupportForward] exception:', fwdErr?.message || fwdErr);
          forwardedToSupport = false;
        }
      }

      // Push instant in-app alert notifications to all admin accounts so pending receipts are visible immediately
      const pendingAmountLabel =
        currency === 'BRL'
          ? `R$ ${Number(computedAmount || 0).toFixed(2)} BRL`
          : `$${Number(computedAmount || 0).toFixed(2)} ${currency}`;
      Object.values(authStore.users).forEach((u) => {
        if (u && (u.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(u.email || '').trim().toLowerCase()))) {
          pushInAppNotification(u.id, {
            eventType: 'resume_update',
            title: `Novo comprovativo pendente: ${pendingOrder.orderNumber}`,
            message: `${payerName} (${rawEmail}) submeteu ${pendingAmountLabel} via ${methodLabel}. Aguarda revisão e ativação no Painel Admin.`,
            channelEmail: false,
            emailDeliveryStatus: 'not_requested',
            targetResource: '/admin'
          });
        }
      });

      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: payload?.uid || emailBucketId,
        actorEmail: rawEmail,
        actorRole: payload ? 'user' : 'anonymous',
        action: 'payment_order_created',
        category: 'subscription',
        severity: 'info',
        status: 'success',
        targetResource: `orders/${orderId}`,
        details: `Pedido ${methodLabel} ${orderNumber} submetido para conferência (${plan}/${billingCycle}, ${pricing.spec.months}m, ${computedAmount} ${currency}, anexo=${Boolean(receiptUrl)}).`,
        metadata: {
          plan,
          billingCycle,
          monthsPaid: pricing.spec.months,
          paymentMethod,
          status: 'pending',
          amount: computedAmount,
          currency
        }
      });

      const emailConfigured = isEmailSendingConfigured();
      void sendAdminPixAlertEmail(pendingOrder, req).catch((e) =>
        console.error('[ManualPayment][AdminAlertEmail] exception:', e?.message || e)
      );
      void sendLifecycleEmail({
        user: matchedAccount || null,
        email: rawEmail,
        name: payerName,
        kind: 'pix_pending',
        orderNumber: pendingOrder.orderNumber,
        amountLabel: pendingAmountLabel,
        planLabel: plan === 'executive' ? 'VIP Executive' : 'Pro',
        notifTitle: `Pedido ${pendingOrder.orderNumber} recebido`,
        notifMessage: `O seu pagamento (${methodLabel}) está em conferência. Avisaremos por e-mail assim que o plano for ativado.`,
        targetResource: 'subscription/pending',
        req
      }).catch((e) => console.error('[ManualPayment][UserEmail] exception:', e?.message || e));

      return res.status(201).json({
        success: true,
        order: {
          id: pendingOrder.id,
          orderNumber: pendingOrder.orderNumber,
          userId: payload?.uid ? pendingOrder.userId : 'pending',
          userName: pendingOrder.userName,
          userEmail: pendingOrder.userEmail,
          plan: pendingOrder.plan,
          billingCycle: pendingOrder.billingCycle,
          monthsPaid: pendingOrder.monthsPaid,
          amount: pendingOrder.amount,
          currency: pendingOrder.currency,
          paymentMethod: pendingOrder.paymentMethod,
          status: 'pending',
          stripePaymentIntentId: pendingOrder.stripePaymentIntentId,
          receiptUrl: pendingOrder.receiptUrl,
          receiptFileName: pendingOrder.receiptFileName,
          receiptMimeType: pendingOrder.receiptMimeType,
          receiptSize: pendingOrder.receiptSize,
          createdAt: pendingOrder.createdAt,
          notes: pendingOrder.notes
        },
        pollToken: buildPixPollToken(orderId),
        receiptUploaded: Boolean(receiptUrl),
        receiptSize: storedSize,
        forwardedToSupport,
        ...(forwardedSupportThread ? { supportThread: forwardedSupportThread } : {}),
        ...(forwardedSupportMessage ? { supportMessage: forwardedSupportMessage } : {}),
        emailConfigured
      });
    } catch (err: any) {
      console.error('Erro em handleManualPaymentSubmit:', err);
      return res.status(500).json({ error: 'Erro ao registar pedido para conferência no suporte.' });
    }
  }

  app.post('/api/payments/pix/submit', async (req, res) => {
    return handleManualPaymentSubmit(req, res, 'pix');
  });

  app.post('/api/payments/manual/submit', async (req, res) => {
    return handleManualPaymentSubmit(req, res);
  });

  // 2. Create Tokenized Card Recurring Subscription Intent (In-Modal PCI-DSS Flow)
  app.post('/api/payments/create-subscription-intent', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas de pagamento. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Inicie sessão na sua conta antes de concluir a subscrição.' });
      }
      const sessionUser = authCtx.userRecord;

      const {
        plan: rawPlan = 'pro',
        billingCycle: rawCycle = 'monthly',
        userName,
        couponCode,
        currency: rawCurrency = 'USD'
      } = req.body || {};

      const cleanCouponCode = typeof couponCode === 'string' ? couponCode.trim() : '';
      const callerFbToken = extractFirebaseIdTokenFromRequest(req);
      if (cleanCouponCode) {
        if (callerFbToken) {
          await syncCouponsFromFirestore(callerFbToken, false);
        }
        if (evaluateCouponCandidate(cleanCouponCode).status === 'invalid' && callerFbToken) {
          await syncCouponsFromFirestore(callerFbToken, true);
        }
      }

      const pricing = resolveServerPlanPricing(rawPlan, rawCycle, cleanCouponCode);
      if (cleanCouponCode && pricing.couponStatus !== 'applied') {
        return res.status(400).json({ error: pricing.couponError || 'Cupom inválido ou indisponível.' });
      }
      const cleanEmail = String(sessionUser?.email || payload.email || '').trim().toLowerCase();
      const verifiedUserId = sessionUser?.id || payload.uid;
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Inicie sessão com um e-mail válido antes de concluir a subscrição.' });
      }

      const targetCurrency = String(rawCurrency || 'USD').toUpperCase() === 'BRL' ? 'brl' : 'usd';
      const chargeAmount =
        targetCurrency === 'brl'
          ? Math.round(pricing.finalPriceUSD * 5.4 * 100) / 100
          : pricing.finalPriceUSD;
      const unitAmountCents = Math.round(chargeAmount * 100);
      const nextBillingDate = addServerCalendarMonths(Date.now(), pricing.spec.months);

      // Valid 100% Promo Coupon activation (server-validated)
      if (pricing.finalPriceUSD === 0 && pricing.appliedCoupon) {
        const promoSubId = `sub_promo_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const now = new Date();
        const orderNumber = getNextSequentialOrderNumber(now);

        const promoOrder: any = {
          id: `ord-${Date.now()}`,
          orderNumber,
          userId: verifiedUserId,
          userName: String(userName || sessionUser?.name || cleanEmail).slice(0, 120),
          userEmail: cleanEmail,
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          monthsPaid: pricing.spec.months,
          amount: 0,
          currency: targetCurrency.toUpperCase(),
          paymentMethod: 'card',
          status: 'paid',
          stripeSubscriptionId: promoSubId,
          couponCode: pricing.appliedCoupon.code,
          discountPercent: 100,
          createdAt: now.toISOString(),
          notes: `Assinatura ${pricing.spec.label.toLowerCase()} (${pricing.spec.months} ${
            pricing.spec.months === 1 ? 'mês' : 'meses'
          }) ativada com cupom 100% (${pricing.appliedCoupon.code}).`
        };

        const activation = activateUserSubscriptionForCycle({
          user: sessionUser || null,
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          monthsPaid: pricing.spec.months,
          order: promoOrder,
          subscriptionId: promoSubId,
          stackRemaining: true
        });
        await redeemCouponOnceOnServer(pricing.appliedCoupon.code, promoOrder.id, payload.role === 'admin' ? callerFbToken : undefined);
        upsertUserOrder(verifiedUserId, promoOrder);
        persistAuthStore();
        void sendPlanActivatedEmail(promoOrder, sessionUser || null, { req });

        let refreshedToken: string | undefined;
        if (sessionUser) {
          const issuedAt = Date.now();
          sessionUser.lastTokenIat = issuedAt;
          refreshedToken = signSessionToken({
            uid: sessionUser.id,
            email: sessionUser.email,
            role: sessionUser.role,
            name: sessionUser.name,
            plan: sessionUser.plan,
            creditsRemaining: sessionUser.creditsRemaining,
            subscriptionExpiresAt: sessionUser.subscriptionExpiresAt,
            stripeStatus: sessionUser.stripeStatus,
            planUpdatedAt: sessionUser.planUpdatedAt,
            iat: issuedAt,
            exp: issuedAt + 30 * 24 * 60 * 60 * 1000
          });
          setSessionCookie(req, res, refreshedToken, true);
        }

        return res.json({
          success: true,
          mode: 'coupon_100',
          verified: true,
          subscriptionId: promoSubId,
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          monthsPaid: activation.monthsPaid,
          amount: 0,
          currency: targetCurrency.toUpperCase(),
          nextBillingDate: activation.subscriptionExpiresAt,
          order: promoOrder,
          ...(refreshedToken ? { token: refreshedToken } : {}),
          user: sessionUser ? sanitizeUser(sessionUser) : undefined
        });
      }

      if (!stripeClient) {
        if (pricing.appliedCoupon) {
          return res.status(503).json({
            error: `O checkout automático por cartão está indisponível neste momento. Para garantir o seu desconto (${pricing.appliedCoupon.code} -${pricing.discountRate}%), finalize via Pix ou Multicaixa Express / IBAN.`
          });
        }
        const configuredLinks = getConfiguredStripePaymentLinks();
        const fallbackUrl = configuredLinks[`${pricing.plan}_${pricing.billingCycle}`];
        if (fallbackUrl) {
          try {
            const parsed = new URL(fallbackUrl);
            if (cleanEmail) parsed.searchParams.set('prefilled_email', cleanEmail);
            if (verifiedUserId) parsed.searchParams.set('client_reference_id', verifiedUserId);
            return res.json({
              success: true,
              mode: 'payment_link',
              url: parsed.toString()
            });
          } catch {
            // ignore malformed fallback link
          }
        }
        return res.status(503).json({
          error: 'O pagamento por cartão não está disponível neste momento. Utilize o Pix ou Multicaixa Express / IBAN.'
        });
      }

      if (unitAmountCents > 0 && unitAmountCents < 50) {
        return res.status(400).json({
          error:
            targetCurrency === 'brl'
              ? 'O valor mínimo para pagamento por cartão é R$ 0,50 BRL. Para este valor, utilize o Pix.'
              : 'O valor mínimo para cobrança em cartão USD é $0.50. Altere a moeda para BRL ou utilize o Pix.'
        });
      }

      let customerId = sessionUser?.stripeCustomerId;
      if (customerId) {
        const existingCus = await stripeClient.customers.retrieve(customerId).catch(() => null);
        if (!existingCus || (existingCus as any).deleted) {
          customerId = undefined;
        }
      }
      if (!customerId) {
        const existingCustomers = await stripeClient.customers.list({ email: cleanEmail, limit: 1 });
        if (existingCustomers.data.length > 0 && !(existingCustomers.data[0] as any).deleted) {
          customerId = existingCustomers.data[0].id;
        } else {
          const createdCustomer = await stripeClient.customers.create({
            email: cleanEmail,
            name: String(userName || sessionUser?.name || cleanEmail).slice(0, 120),
            metadata: { userId: verifiedUserId }
          });
          customerId = createdCustomer.id;
        }
      }

      if (sessionUser && customerId && sessionUser.stripeCustomerId !== customerId) {
        sessionUser.stripeCustomerId = customerId;
        sessionUser.updatedAt = new Date().toISOString();
        syncDuplicateBackendUsers(sessionUser);
        persistAuthStore();
      }

      const productId = await ensureGatewayProductId(pricing.plan);
      const subscription = await stripeClient.subscriptions.create({
        customer: customerId,
        items: [
          {
            price_data: {
              currency: targetCurrency,
              product: productId,
              unit_amount: unitAmountCents,
              recurring: {
                interval: pricing.spec.recurringInterval,
                interval_count: pricing.spec.recurringIntervalCount
              }
            }
          }
        ],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          payment_method_types: ['card'],
          save_default_payment_method: 'on_subscription'
        },
        metadata: {
          userId: verifiedUserId,
          userEmail: cleanEmail,
          userName: String(userName || sessionUser?.name || cleanEmail).slice(0, 120),
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          couponCode: pricing.appliedCoupon?.code || ''
        },
        expand: ['latest_invoice.confirmation_secret', 'latest_invoice.payment_intent']
      });

      const latestInvoice = subscription.latest_invoice as any;
      let clientSecret: string | undefined =
        latestInvoice?.confirmation_secret?.client_secret ||
        latestInvoice?.payment_intent?.client_secret;

      if (!clientSecret && latestInvoice?.id) {
        const retrievedInv = await stripeClient.invoices.retrieve(latestInvoice.id, {
          expand: ['confirmation_secret', 'payment_intent']
        });
        clientSecret =
          (retrievedInv as any)?.confirmation_secret?.client_secret ||
          (retrievedInv as any)?.payment_intent?.client_secret;
      }

      if (!clientSecret) {
        await stripeClient.subscriptions.cancel(subscription.id).catch(() => {});
        return res.status(502).json({
          error: 'Não foi possível iniciar a cobrança segura com cartão. Tente novamente ou utilize o Pix.'
        });
      }

      return res.json({
        success: true,
        mode: 'intent',
        clientSecret,
        subscriptionId: subscription.id,
        customerId,
        plan: pricing.plan,
        billingCycle: pricing.billingCycle,
        amount: chargeAmount,
        currency: targetCurrency.toUpperCase(),
        durationDays: pricing.spec.days
      });
    } catch (err: any) {
      console.error('Erro ao iniciar assinatura por cartão:', err);
      return res.status(500).json({
        error: err?.message || 'Não foi possível iniciar o pagamento por cartão. Tente novamente.'
      });
    }
  });

  // 3. Verify & Finalize Tokenized Card Subscription After 3DS/Card Confirmation
  app.post('/api/payments/confirm-subscription', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ verified: false, error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ verified: false, error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ verified: false, error: 'Sessão inválida ou expirada.' });
      }
      const callerUser = authCtx.userRecord;

      const {
        subscriptionId,
        paymentIntentId,
        setupIntentId,
        plan: rawPlan,
        billingCycle: rawCycle,
        cardLast4,
        cardBrand
      } = req.body || {};

      if (!stripeClient) {
        return res.status(503).json({
          verified: false,
          error: 'Serviço de validação de cartão temporariamente indisponível.'
        });
      }
      if (!subscriptionId || typeof subscriptionId !== 'string' || !subscriptionId.startsWith('sub_')) {
        return res.status(400).json({ verified: false, error: 'Identificador da assinatura inválido.' });
      }

      const subscription = await stripeClient.subscriptions.retrieve(subscriptionId, {
        expand: ['latest_invoice', 'default_payment_method']
      });

      const subCustomerId =
        typeof subscription.customer === 'string'
          ? subscription.customer
          : (subscription.customer as any)?.id;
      const metaUserId = subscription.metadata?.userId;
      const metaUserEmail = String(subscription.metadata?.userEmail || '').trim().toLowerCase();
      const ownsSubscription =
        metaUserId === payload.uid ||
        (callerUser?.id && metaUserId === callerUser.id) ||
        (metaUserEmail && metaUserEmail === String(payload.email || '').toLowerCase()) ||
        (callerUser?.stripeCustomerId && callerUser.stripeCustomerId === subCustomerId);
      if (!ownsSubscription && !ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase())) {
        return res.status(403).json({ verified: false, error: 'Assinatura não pertence à conta autenticada.' });
      }

      let paymentSucceeded = false;
      const verifiedIntentId = typeof paymentIntentId === 'string' ? paymentIntentId.trim() : '';
      const verifiedSetupIntentId = typeof setupIntentId === 'string' ? setupIntentId.trim() : '';
      let resolvedBrand = typeof cardBrand === 'string' ? cardBrand.trim() : '';
      let resolvedLast4 = typeof cardLast4 === 'string' ? cardLast4.trim() : '';

      if (verifiedIntentId && verifiedIntentId.startsWith('pi_')) {
        const pi = await stripeClient.paymentIntents
          .retrieve(verifiedIntentId, { expand: ['payment_method'] })
          .catch(() => null);
        const piCus = typeof pi?.customer === 'string' ? pi.customer : (pi?.customer as any)?.id;
        if (pi && pi.status === 'succeeded' && (!piCus || piCus === subCustomerId)) {
          paymentSucceeded = true;
          const pmCard = (pi.payment_method as any)?.card;
          if (!resolvedBrand && pmCard?.brand) resolvedBrand = String(pmCard.brand).toUpperCase();
          if (!resolvedLast4 && pmCard?.last4) resolvedLast4 = String(pmCard.last4);
        }
      }

      if (!paymentSucceeded && verifiedSetupIntentId && verifiedSetupIntentId.startsWith('seti_')) {
        const si = await stripeClient.setupIntents
          .retrieve(verifiedSetupIntentId, { expand: ['payment_method'] })
          .catch(() => null);
        const siCus = typeof si?.customer === 'string' ? si.customer : (si?.customer as any)?.id;
        if (si && si.status === 'succeeded' && (!siCus || siCus === subCustomerId)) {
          paymentSucceeded = true;
          const pmCard = (si.payment_method as any)?.card;
          if (!resolvedBrand && pmCard?.brand) resolvedBrand = String(pmCard.brand).toUpperCase();
          if (!resolvedLast4 && pmCard?.last4) resolvedLast4 = String(pmCard.last4);
        }
      }

      const latestInv = subscription.latest_invoice as any;
      if (
        subscription.status === 'active' ||
        subscription.status === 'trialing' ||
        latestInv?.status === 'paid'
      ) {
        paymentSucceeded = true;
      }

      if (!resolvedBrand && !resolvedLast4 && (subscription.default_payment_method as any)?.card) {
        const defaultCard = (subscription.default_payment_method as any).card;
        if (defaultCard.brand) resolvedBrand = String(defaultCard.brand).toUpperCase();
        if (defaultCard.last4) resolvedLast4 = String(defaultCard.last4);
      }

      if (!paymentSucceeded) {
        return res.status(402).json({
          verified: false,
          status: subscription.status,
          error: 'O pagamento ainda não foi confirmado pelo banco emissor do cartão.'
        });
      }

      const plan: 'pro' | 'executive' =
        subscription.metadata?.plan === 'executive' || rawPlan === 'executive' ? 'executive' : 'pro';
      const billingCycle = normalizeServerCycle(subscription.metadata?.billingCycle || rawCycle);
      const spec = getServerCycleSpec(billingCycle);
      const customerId = subCustomerId;
      const explicitExpiresAtIso = extractStripeSubPeriodEndIso(subscription);

      const targetUser =
        callerUser ||
        findUserByStripeRefs({
          userId: metaUserId,
          email: metaUserEmail,
          customerId,
          subscriptionId: subscription.id
        });

      const amountPaid = latestInv?.amount_paid
        ? Math.round((Number(latestInv.amount_paid) / 100) * 100) / 100
        : resolveServerPlanPricing(plan, billingCycle).baseUSD;
      const currencyPaid = String(latestInv?.currency || 'usd').toUpperCase();
      const receiptUrl = latestInv?.hosted_invoice_url || latestInv?.invoice_pdf || undefined;

      const now = new Date();
      const uidKey = targetUser?.id || metaUserId || metaUserEmail || payload.uid;
      const existingOrders = getCombinedUserOrders(targetUser || uidKey);
      let order = existingOrders.find(
        (o) =>
          o?.stripeSubscriptionId === subscription.id ||
          (verifiedIntentId && o?.stripePaymentIntentId === verifiedIntentId)
      );

      if (!order) {
        const orderNumber = getNextSequentialOrderNumber(now);
        order = {
          id: `ord-${Date.now()}`,
          orderNumber,
          userId: uidKey,
          userName: subscription.metadata?.userName || targetUser?.name || metaUserEmail || 'Assinante',
          userEmail: metaUserEmail || targetUser?.email || '',
          plan,
          billingCycle,
          monthsPaid: spec.months,
          amount: amountPaid,
          currency: currencyPaid,
          paymentMethod: 'card',
          status: 'paid',
          stripeSubscriptionId: subscription.id,
          stripePaymentIntentId: verifiedIntentId || verifiedSetupIntentId || undefined,
          receiptUrl,
          createdAt: now.toISOString(),
          notes: `Assinatura ${spec.label.toLowerCase()} (${spec.months} ${
            spec.months === 1 ? 'mês' : 'meses'
          }) confirmada via Cartão${
            resolvedBrand || resolvedLast4
              ? ` (${resolvedBrand || 'Cartão'} ${resolvedLast4 ? 'final ' + resolvedLast4 : ''})`
              : ''
          }.`
        };
      }

      const activation = activateUserSubscriptionForCycle({
        user: targetUser || null,
        plan,
        billingCycle,
        monthsPaid: spec.months,
        explicitExpiresAtIso,
        order,
        customerId,
        subscriptionId: subscription.id,
        stackRemaining: false
      });
      if (!order.notes?.includes('Renovação:')) {
        order.notes = `${order.notes} Renovação: ${activation.subscriptionExpiresAt.slice(0, 10)}.`;
      }
      upsertUserOrder(uidKey, order);
      persistAuthStore();
      void sendPlanActivatedEmail(order, targetUser || null, { req });

      let refreshedToken: string | undefined;
      if (targetUser) {
        const issuedAt = Date.now();
        targetUser.lastTokenIat = issuedAt;
        refreshedToken = signSessionToken({
          uid: targetUser.id,
          email: targetUser.email,
          role: targetUser.role,
          name: targetUser.name,
          plan: targetUser.plan,
          creditsRemaining: targetUser.creditsRemaining,
          subscriptionExpiresAt: targetUser.subscriptionExpiresAt,
          stripeStatus: targetUser.stripeStatus,
          planUpdatedAt: targetUser.planUpdatedAt,
          iat: issuedAt,
          exp: issuedAt + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
      }

      return res.json({
        verified: true,
        subscriptionId: subscription.id,
        customerId,
        paymentIntentId: verifiedIntentId || verifiedSetupIntentId || undefined,
        cardBrand: resolvedBrand || undefined,
        cardLast4: resolvedLast4 || undefined,
        plan,
        billingCycle,
        monthsPaid: activation.monthsPaid,
        amount: amountPaid,
        currency: currencyPaid,
        nextBillingDate: activation.subscriptionExpiresAt,
        receiptUrl,
        order,
        user: targetUser ? sanitizeUser(targetUser) : undefined,
        ...(refreshedToken ? { token: refreshedToken } : {})
      });
    } catch (err: any) {
      console.error('Erro ao confirmar assinatura por cartão:', err);
      return res.status(500).json({
        verified: false,
        error: err?.message || 'Não foi possível validar o pagamento com cartão.'
      });
    }
  });

  // 4. Hosted Checkout Session (Backwards-compatible for top-level redirects & 4 cycles)
  app.post('/api/stripe/create-checkout-session', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas de pagamento. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Inicie sessão antes de prosseguir com o pagamento.' });
      }
      const sessionUser = authCtx.userRecord;

      const {
        plan: rawPlan = 'pro',
        billingCycle: rawCycle = 'monthly',
        userName,
        couponCode,
        originUrl,
        currency: rawCurrency = 'USD'
      } = req.body || {};

      const verifiedUserId = sessionUser?.id || payload.uid;
      const verifiedUserEmail = String(sessionUser?.email || payload.email || '').trim().toLowerCase();
      const verifiedUserName = String(userName || sessionUser?.name || 'Cliente').slice(0, 120);

      const cleanCouponCode = typeof couponCode === 'string' ? couponCode.trim() : '';
      const callerFbToken = extractFirebaseIdTokenFromRequest(req);
      if (cleanCouponCode) {
        if (callerFbToken) {
          await syncCouponsFromFirestore(callerFbToken, false);
        }
        if (evaluateCouponCandidate(cleanCouponCode).status === 'invalid' && callerFbToken) {
          await syncCouponsFromFirestore(callerFbToken, true);
        }
      }

      const pricing = resolveServerPlanPricing(rawPlan, rawCycle, cleanCouponCode);
      if (cleanCouponCode && pricing.couponStatus !== 'applied') {
        return res.status(400).json({ error: pricing.couponError || 'Cupom inválido ou indisponível.' });
      }
      const targetCurrency = String(rawCurrency || 'USD').toUpperCase() === 'BRL' ? 'brl' : 'usd';
      const chargeAmount =
        targetCurrency === 'brl'
          ? Math.round(pricing.finalPriceUSD * 5.4 * 100) / 100
          : pricing.finalPriceUSD;
      const unitAmountCents = Math.round(chargeAmount * 100);

      const appBaseUrl = resolveSafeAppRedirectUrl(req, originUrl);

      if (pricing.finalPriceUSD === 0 && pricing.appliedCoupon) {
        const promoSessionId = `cs_promo_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const promoSubId = `sub_promo_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        if (!authStore.promoSessions) authStore.promoSessions = {};
        authStore.promoSessions[promoSessionId] = {
          sessionId: promoSessionId,
          subscriptionId: promoSubId,
          userId: verifiedUserId,
          userEmail: verifiedUserEmail,
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          couponCode: pricing.appliedCoupon.code,
          createdAt: new Date().toISOString()
        };
        persistAuthStore();

        return res.json({
          success: true,
          mode: 'coupon_100',
          sessionId: promoSessionId,
          subscriptionId: promoSubId,
          url: `${appBaseUrl}?stripe_status=success&session_id=${promoSessionId}&plan=${pricing.plan}&cycle=${pricing.billingCycle}`,
          message: 'Subscrição ativada com cupom promocional 100%.'
        });
      }

      if (!stripeClient) {
        if (pricing.appliedCoupon) {
          return res.status(503).json({
            error: `O checkout automático por cartão está indisponível neste momento. Para garantir o seu desconto (${pricing.appliedCoupon.code} -${pricing.discountRate}%), finalize via Pix ou Multicaixa Express / IBAN.`
          });
        }
        const configuredLinks = getConfiguredStripePaymentLinks();
        const fallbackUrl = configuredLinks[`${pricing.plan}_${pricing.billingCycle}`];
        if (fallbackUrl) {
          try {
            const parsed = new URL(fallbackUrl);
            if (verifiedUserEmail) parsed.searchParams.set('prefilled_email', verifiedUserEmail);
            if (verifiedUserId) parsed.searchParams.set('client_reference_id', verifiedUserId);
            return res.json({
              success: true,
              mode: 'payment_link',
              url: parsed.toString()
            });
          } catch {
            // ignore malformed fallback link
          }
        }
        return res.status(503).json({
          error: 'O pagamento por cartão não está disponível neste momento. Utilize o pagamento via Pix ou Multicaixa Express / IBAN.'
        });
      }

      if (unitAmountCents > 0 && unitAmountCents < 50) {
        return res.status(400).json({
          error:
            targetCurrency === 'brl'
              ? 'O valor mínimo para pagamento por cartão é R$ 0,50 BRL. Para este valor, utilize o Pix.'
              : 'O valor mínimo para cobrança em cartão USD é $0.50. Altere a moeda para BRL ou utilize o Pix.'
        });
      }

      let verifiedCustomerId = sessionUser?.stripeCustomerId;
      if (verifiedCustomerId) {
        const existingCus = await stripeClient.customers.retrieve(verifiedCustomerId).catch(() => null);
        if (!existingCus || (existingCus as any).deleted) {
          verifiedCustomerId = undefined;
        }
      }

      const session = await stripeClient.checkout.sessions.create({
        mode: 'subscription',
        ...(verifiedCustomerId
          ? { customer: verifiedCustomerId }
          : { customer_email: verifiedUserEmail || undefined }),
        client_reference_id: verifiedUserId,
        metadata: {
          userId: verifiedUserId,
          userEmail: verifiedUserEmail,
          userName: verifiedUserName,
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          couponCode: pricing.appliedCoupon?.code || ''
        },
        subscription_data: {
          metadata: {
            userId: verifiedUserId,
            userEmail: verifiedUserEmail,
            userName: verifiedUserName,
            plan: pricing.plan,
            billingCycle: pricing.billingCycle,
            couponCode: pricing.appliedCoupon?.code || ''
          }
        },
        line_items: [
          {
            price_data: {
              currency: targetCurrency,
              product_data: {
                name: `ResumeSpec - Plano ${pricing.planLabel} (${pricing.spec.label})`,
                description: `Assinatura recorrente ${pricing.spec.label.toLowerCase()} (a cada ${pricing.spec.months} ${
                  pricing.spec.months === 1 ? 'mês' : 'meses'
                }). Exportações Word (.docx) e PDF ilimitadas, IA completa e análise ATS.`
              },
              unit_amount: unitAmountCents,
              recurring: {
                interval: pricing.spec.recurringInterval,
                interval_count: pricing.spec.recurringIntervalCount
              }
            },
            quantity: 1
          }
        ],
        allow_promotion_codes: !pricing.appliedCoupon,
        success_url: `${appBaseUrl}?stripe_status=success&session_id={CHECKOUT_SESSION_ID}&plan=${pricing.plan}&cycle=${pricing.billingCycle}`,
        cancel_url: `${appBaseUrl}?stripe_status=canceled&plan=${pricing.plan}`
      });

      return res.json({
        success: true,
        mode: 'live',
        sessionId: session.id,
        url: session.url
      });
    } catch (err: any) {
      console.error('Erro ao gerar sessão de checkout:', err);
      return res.status(500).json({
        error: 'Não foi possível iniciar a página de pagamento. Tente novamente ou pague via Pix.'
      });
    }
  });

  // 5. Legacy Direct Process Subscription (Disabled for unconfirmed non-zero card charges)
  app.post('/api/stripe/process-subscription', async (req, res) => {
    try {
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão inválida.' });
      }
      const { plan: rawPlan = 'pro', billingCycle: rawCycle = 'monthly', couponCode } = req.body || {};
      const pricing = resolveServerPlanPricing(rawPlan, rawCycle, couponCode);

      if (pricing.finalPriceUSD === 0 && pricing.appliedCoupon) {
        const promoSubId = `sub_promo_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const nextBillingDate = addServerCalendarMonths(Date.now(), pricing.spec.months);
        return res.json({
          success: true,
          mode: 'coupon_100',
          subscriptionId: promoSubId,
          status: 'active',
          plan: pricing.plan,
          billingCycle: pricing.billingCycle,
          monthsPaid: pricing.spec.months,
          amount: 0,
          currency: 'USD',
          nextBillingDate,
          cardBrand: 'Cupom 100%',
          last4: '0000',
          invoiceNumber: `PROMO-INV-${Date.now().toString().slice(-6)}`,
          message: `Assinatura ${pricing.spec.label} ativada com cupom 100%!`
        });
      }

      return res.status(400).json({
        error: 'Para sua segurança, finalize o pagamento diretamente no formulário seguro de cartão.'
      });
    } catch {
      return res.status(500).json({
        error: 'Falha ao processar solicitação de subscrição.'
      });
    }
  });

  // 6. Strict Checkout Session Verification (Idempotent activation + order persistence)
  app.post('/api/stripe/verify-session', async (req, res) => {
    try {
      if (!checkVerifySessionRateLimit(req)) {
        res.setHeader('Retry-After', '15');
        return res.status(429).json({ verified: false, error: 'Muitas verificações seguidas. Aguarde alguns segundos e tente novamente.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ verified: false, error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ verified: false, error: 'Sessão não autenticada.' });
      }
      const callerUser = authCtx.userRecord;

      const { sessionId } = req.body || {};
      if (!sessionId || typeof sessionId !== 'string') {
        return res.status(400).json({ verified: false, error: 'Identificador da sessão obrigatório.' });
      }

      if (sessionId.startsWith('cs_promo_')) {
        const promo = authStore.promoSessions?.[sessionId];
        if (!promo) {
          return res.status(404).json({ verified: false, error: 'Sessão promocional não encontrada.' });
        }
        const promoEmail = String(promo.userEmail || '').toLowerCase();
        const callerEmail = String(callerUser?.email || payload.email || '').toLowerCase();
        if (
          promo.userId !== payload.uid &&
          (!callerUser?.id || promo.userId !== callerUser.id) &&
          promoEmail !== callerEmail
        ) {
          return res.status(403).json({ verified: false, error: 'Sessão promocional não pertence à conta autenticada.' });
        }

        const promoCycle = normalizeServerCycle(promo.billingCycle);
        const promoPlan: 'pro' | 'executive' = promo.plan === 'executive' ? 'executive' : 'pro';
        const promoSpec = getServerCycleSpec(promoCycle);
        const targetUser =
          callerUser || findUserByStripeRefs({ userId: promo.userId, email: promo.userEmail });

        const uidKey = targetUser?.id || promo.userId || payload.uid;
        let order = getCombinedUserOrders(targetUser || uidKey).find(
          (o) => o?.stripeSubscriptionId === promo.subscriptionId
        );
        if (!order) {
          const now = new Date();
          order = {
            id: `ord-${Date.now()}`,
            orderNumber: getNextSequentialOrderNumber(now),
            userId: uidKey,
            userName: targetUser?.name || callerEmail || 'Assinante',
            userEmail: promo.userEmail || callerEmail,
            plan: promoPlan,
            billingCycle: promoCycle,
            monthsPaid: promoSpec.months,
            amount: 0,
            currency: 'USD',
            paymentMethod: 'card',
            status: 'paid',
            stripeSubscriptionId: promo.subscriptionId,
            couponCode: promo.couponCode,
            discountPercent: 100,
            createdAt: now.toISOString(),
            notes: `Assinatura ${promoSpec.label.toLowerCase()} (${promoSpec.months} ${
              promoSpec.months === 1 ? 'mês' : 'meses'
            }) ativada via Checkout com cupom 100% (${promo.couponCode}).`
          };
        }

        const activation = activateUserSubscriptionForCycle({
          user: targetUser || null,
          plan: promoPlan,
          billingCycle: promoCycle,
          monthsPaid: promoSpec.months,
          order,
          subscriptionId: promo.subscriptionId,
          stackRemaining: true
        });
        if (promo.couponCode) {
          const callerFbToken = extractFirebaseIdTokenFromRequest(req);
          await redeemCouponOnceOnServer(
            promo.couponCode,
            order.id,
            payload.role === 'admin' ? callerFbToken : undefined
          );
        }
        upsertUserOrder(uidKey, order);
        persistAuthStore();
        void sendPlanActivatedEmail(order, targetUser || null, { req });

        return res.json({
          verified: true,
          mode: 'coupon_100',
          status: 'complete',
          paymentStatus: 'paid',
          subscriptionId: promo.subscriptionId,
          customerId: undefined,
          plan: promoPlan,
          billingCycle: promoCycle,
          monthsPaid: activation.monthsPaid,
          amount: 0,
          currency: 'USD',
          nextBillingDate: activation.subscriptionExpiresAt,
          order,
          user: targetUser ? sanitizeUser(targetUser) : undefined
        });
      }

      if (!stripeClient) {
        return res.status(503).json({ verified: false, error: 'Serviço de validação de pagamento indisponível.' });
      }

      const session = await stripeClient.checkout.sessions.retrieve(sessionId, {
        expand: ['subscription', 'subscription.latest_invoice', 'customer', 'line_items.data.price.product']
      });

      const sub = session.subscription as Stripe.Subscription | null;
      const customerId = typeof session.customer === 'string' ? session.customer : (session.customer as any)?.id;
      const callerEmail = String(callerUser?.email || payload.email || '').toLowerCase();
      const sessionEmail = String(
        session.customer_email || session.customer_details?.email || session.metadata?.userEmail || ''
      ).toLowerCase();
      const sessionOwnerMatch =
        session.client_reference_id === payload.uid ||
        (callerUser?.id && session.client_reference_id === callerUser.id) ||
        session.metadata?.userId === payload.uid ||
        (callerUser?.id && session.metadata?.userId === callerUser.id) ||
        (callerUser?.stripeCustomerId && customerId && callerUser.stripeCustomerId === customerId) ||
        (sessionEmail && callerEmail && sessionEmail === callerEmail);
      if (!sessionOwnerMatch && !ADMIN_EMAILS_BACKEND.has(callerEmail)) {
        const hint = maskEmailForHint(sessionEmail);
        return res.status(403).json({
          verified: false,
          error: hint
            ? `Este pagamento foi concluído com o e-mail ${hint}. Inicie sessão com esse e-mail para ativar o plano.`
            : 'Sessão de pagamento não pertence à conta autenticada.'
        });
      }

      const isPaid =
        session.status === 'complete' &&
        (session.payment_status === 'paid' || session.payment_status === 'no_payment_required');

      if (!isPaid) {
        return res.status(402).json({
          verified: false,
          status: session.status,
          paymentStatus: session.payment_status,
          error: 'O pagamento ainda não foi confirmado.'
        });
      }

      const { plan, billingCycle, monthsPaid, isPaymentLink } = await inferPlanAndCycleFromStripeSession(
        session,
        sub
      );
      const spec = getServerCycleSpec(billingCycle);
      const subscriptionId = typeof session.subscription === 'string' ? session.subscription : sub?.id;
      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : (session.payment_intent as any)?.id;
      const amount = session.amount_total
        ? Math.round((session.amount_total / 100) * 100) / 100
        : resolveServerPlanPricing(plan, billingCycle).baseUSD;
      const currency = String(session.currency || 'usd').toUpperCase();
      const latestInv = (sub as any)?.latest_invoice as any;
      const receiptUrl = latestInv?.hosted_invoice_url || latestInv?.invoice_pdf || undefined;
      const explicitExpiresAtIso = extractStripeSubPeriodEndIso(sub);

      const targetUser =
        callerUser ||
        findUserByStripeRefs({
          userId: session.metadata?.userId || session.client_reference_id,
          email: sessionEmail || callerEmail,
          customerId,
          subscriptionId
        });

      const uidKey = targetUser?.id || session.metadata?.userId || payload.uid;
      const existingOrders = getCombinedUserOrders(targetUser || uidKey);
      let order = existingOrders.find(
        (o) =>
          o?.stripePaymentIntentId === session.id ||
          (paymentIntentId && o?.stripePaymentIntentId === paymentIntentId) ||
          (subscriptionId && o?.stripeSubscriptionId === subscriptionId)
      );

      if (!order) {
        const now = new Date();
        order = {
          id: `ord-${Date.now()}`,
          orderNumber: getNextSequentialOrderNumber(now),
          userId: uidKey,
          userName: session.metadata?.userName || session.customer_details?.name || targetUser?.name || 'Assinante',
          userEmail: sessionEmail || targetUser?.email || callerEmail,
          plan,
          billingCycle,
          monthsPaid,
          amount,
          currency,
          paymentMethod: 'card',
          status: 'paid',
          stripeSubscriptionId: subscriptionId,
          stripePaymentIntentId: session.id,
          receiptUrl,
          createdAt: now.toISOString(),
          notes: `${
            isPaymentLink
              ? 'Pagamento confirmado via Link de Pagamento'
              : `Assinatura ${spec.label.toLowerCase()} confirmada via Checkout Seguro`
          } (${monthsPaid} ${monthsPaid === 1 ? 'mês' : 'meses'}).`
        };
      }

      const activation = activateUserSubscriptionForCycle({
        user: targetUser || null,
        plan,
        billingCycle,
        monthsPaid,
        explicitExpiresAtIso,
        order,
        customerId,
        subscriptionId,
        stackRemaining: !sub
      });

      const appliedStripeCoupon = String(
        session.metadata?.couponCode || (sub as any)?.metadata?.couponCode || ''
      ).trim().toUpperCase();
      if (appliedStripeCoupon && order && !order.couponCode) {
        order.couponCode = appliedStripeCoupon;
      }
      if (!order.notes?.includes('Vigência até:')) {
        order.notes = `${order.notes} Vigência até: ${activation.subscriptionExpiresAt.slice(0, 10)}.`;
      }
      if (appliedStripeCoupon && order) {
        const callerFbToken = extractFirebaseIdTokenFromRequest(req);
        await redeemCouponOnceOnServer(
          appliedStripeCoupon,
          order.id,
          payload.role === 'admin' ? callerFbToken : undefined
        );
      }
      upsertUserOrder(uidKey, order);
      persistAuthStore();
      void sendPlanActivatedEmail(order, targetUser || null, { req });

      let refreshedToken: string | undefined;
      if (targetUser) {
        const issuedAt = Date.now();
        targetUser.lastTokenIat = issuedAt;
        refreshedToken = signSessionToken({
          uid: targetUser.id,
          email: targetUser.email,
          role: targetUser.role,
          name: targetUser.name,
          plan: targetUser.plan,
          creditsRemaining: targetUser.creditsRemaining,
          subscriptionExpiresAt: targetUser.subscriptionExpiresAt,
          stripeStatus: targetUser.stripeStatus,
          planUpdatedAt: targetUser.planUpdatedAt,
          iat: issuedAt,
          exp: issuedAt + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
      }

      return res.json({
        verified: true,
        mode: 'live',
        status: session.status,
        paymentStatus: session.payment_status,
        subscriptionId,
        customerId,
        customerEmail: session.customer_details?.email || session.customer_email || undefined,
        plan,
        billingCycle,
        monthsPaid: activation.monthsPaid,
        amount,
        currency,
        nextBillingDate: activation.subscriptionExpiresAt,
        receiptUrl,
        order,
        user: targetUser ? sanitizeUser(targetUser) : undefined,
        ...(refreshedToken ? { token: refreshedToken } : {})
      });
    } catch (err: any) {
      console.error('Erro ao verificar sessão de pagamento:', err);
      return res.status(500).json({ verified: false, error: 'Não foi possível validar o pagamento.' });
    }
  });

  // 7. Customer Billing Portal (Authenticated + ownership verified)
  app.post('/api/stripe/customer-portal', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/stripe/customer-portal',
          details: 'Tentativa não autenticada de acesso ao portal de faturação.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Autenticação necessária para aceder ao portal de faturação.' });
      }

      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      const { customerId, returnUrl } = req.body || {};
      const resolvedCustomerId = typeof customerId === 'string' ? customerId.trim() : userRec?.stripeCustomerId || '';
      const isAdmin =
        userRec?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());

      if (!resolvedCustomerId || !resolvedCustomerId.startsWith('cus_')) {
        return res.status(400).json({
          error: 'Nenhuma conta de pagamento recorrente encontrada para este perfil.'
        });
      }
      if (!isAdmin && userRec?.stripeCustomerId !== resolvedCustomerId) {
        appendServerAuditLog(req, {
          actorUserId: payload.uid,
          actorEmail: payload.email,
          actorRole: 'user',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: `/api/stripe/customer-portal/${resolvedCustomerId}`,
          details: 'Tentativa IDOR bloqueada: utilizador tentou abrir portal de faturação de outro cliente.',
          metadata: { httpStatus: 403 }
        });
        return res.status(403).json({
          error: 'Acesso negado ao portal de faturação de outro utilizador.'
        });
      }

      const appBaseUrl = resolveSafeAppRedirectUrl(req, returnUrl);

      if (!stripeClient) {
        return res.status(503).json({
          error: 'Portal de gestão de faturação indisponível neste momento.'
        });
      }

      const portalSession = await stripeClient.billingPortal.sessions.create({
        customer: resolvedCustomerId,
        return_url: appBaseUrl
      });
      return res.json({ url: portalSession.url, active: true });
    } catch {
      return res.status(500).json({ error: 'Não foi possível abrir o portal de faturação neste momento.' });
    }
  });

  // 8. Cancel Auto-Renewal at Period End (Authenticated + ownership verified)
  app.post('/api/stripe/cancel-subscription', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/stripe/cancel-subscription',
          details: 'Tentativa não autenticada de cancelar subscrição.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Autenticação necessária para cancelar subscrição.' });
      }

      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      const subscriptionId =
        typeof req.body?.subscriptionId === 'string' && req.body.subscriptionId.trim()
          ? req.body.subscriptionId.trim()
          : userRec?.stripeSubscriptionId || '';

      if (!subscriptionId) {
        return res.status(400).json({ error: 'Identificador de assinatura obrigatório.' });
      }

      const isAdmin =
        userRec?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());
      const userOrders = getCombinedUserOrders(userRec || payload.uid);
      const ownsSub =
        userRec?.stripeSubscriptionId === subscriptionId ||
        userOrders.some((o) => o?.stripeSubscriptionId === subscriptionId);

      if (!isAdmin && !ownsSub) {
        appendServerAuditLog(req, {
          actorUserId: payload.uid,
          actorEmail: payload.email,
          actorRole: 'user',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: `/api/stripe/cancel-subscription/${subscriptionId.slice(0, 40)}`,
          details: 'Tentativa IDOR bloqueada: utilizador tentou cancelar subscrição que não lhe pertence.',
          metadata: { httpStatus: 403 }
        });
        return res.status(403).json({ error: 'Não tem permissão para cancelar esta subscrição.' });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      let periodEndIso = userRec?.subscriptionExpiresAt;
      let stripeStatusOut = 'canceled';
      let cancelAtPeriodEndOut = true;
      let canceledAtIso = nowIso;

      if (stripeClient && subscriptionId.startsWith('sub_') && !subscriptionId.startsWith('sub_promo_')) {
        const updated = await stripeClient.subscriptions.update(subscriptionId, {
          cancel_at_period_end: true
        });
        const extractedEnd = extractStripeSubPeriodEndIso(updated);
        if (extractedEnd) periodEndIso = extractedEnd;
        cancelAtPeriodEndOut = Boolean(updated.cancel_at_period_end);
        canceledAtIso = updated.canceled_at
          ? new Date(updated.canceled_at * 1000).toISOString()
          : nowIso;
        stripeStatusOut = updated.status === 'canceled' ? 'canceled' : 'canceled';
      }

      let refreshedToken: string | undefined;
      if (userRec && (userRec.stripeSubscriptionId === subscriptionId || isAdmin)) {
        userRec.stripeStatus = 'canceled';
        userRec.cancelAtPeriodEnd = cancelAtPeriodEndOut;
        userRec.canceledAt = canceledAtIso;
        if (periodEndIso) userRec.subscriptionExpiresAt = periodEndIso;
        userRec.syncStatus = 'ok';
        userRec.syncError = undefined;
        userRec.lastSyncAt = nowIso;
        userRec.planUpdatedAt = nowMs;
        userRec.lastTokenIat = nowMs;
        userRec.updatedAt = nowIso;
        syncDuplicateBackendUsers(userRec);
        persistAuthStore();

        refreshedToken = signSessionToken({
          uid: userRec.id,
          email: userRec.email,
          role: userRec.role,
          name: userRec.name,
          plan: userRec.plan,
          creditsRemaining: userRec.creditsRemaining,
          subscriptionExpiresAt: userRec.subscriptionExpiresAt,
          stripeStatus: userRec.stripeStatus,
          planUpdatedAt: userRec.planUpdatedAt,
          iat: nowMs,
          exp: nowMs + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
      }

      appendServerAuditLog(req, {
        actorUserId: payload.uid,
        actorEmail: payload.email,
        actorRole: isAdmin ? 'admin' : 'user',
        action: 'subscription_canceled',
        category: 'subscription',
        severity: 'warning',
        status: 'success',
        targetResource: `subscriptions/${subscriptionId.slice(0, 64)}`,
        details: periodEndIso
          ? `Renovação automática cancelada. Acesso pago mantido até ${periodEndIso.slice(0, 10)}.`
          : 'Renovação automática da subscrição cancelada pelo titular.'
      });

      const endDateLabel = periodEndIso
        ? new Date(periodEndIso).toLocaleDateString('pt-PT')
        : undefined;
      void sendLifecycleEmail({
        user: userRec,
        email: userRec?.email || payload.email,
        kind: 'subscription_canceled',
        endDateLabel,
        notifTitle: 'Subscrição cancelada',
        notifMessage: endDateLabel
          ? `Renovação automática cancelada. O seu acesso pago continua ativo até ${endDateLabel}.`
          : 'Renovação automática cancelada. Não haverá novas cobranças.',
        targetResource: 'subscription/canceled',
        req
      });
      return res.json({
        success: true,
        status: stripeStatusOut,
        cancelAtPeriodEnd: cancelAtPeriodEndOut,
        canceledAt: canceledAtIso,
        subscriptionExpiresAt: periodEndIso,
        user: userRec ? sanitizeUser(userRec) : undefined,
        token: refreshedToken,
        message: endDateLabel
          ? `Renovação automática cancelada. O seu plano pago continua ativo até ${endDateLabel} sem novas cobranças e os seus CVs permanecem guardados.`
          : 'Renovação automática cancelada com sucesso. Não haverá novas cobranças e os seus CVs permanecem guardados.'
      });
    } catch (err: any) {
      console.error('Erro ao cancelar assinatura:', err);
      return res.status(500).json({ error: 'Não foi possível cancelar a renovação automática neste momento.' });
    }
  });

  // 8b. Reactivate Auto-Renewal Before Period End (Authenticated + ownership verified)
  app.post('/api/stripe/reactivate-subscription', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária para reativar a renovação.' });
      }

      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      const subscriptionId =
        typeof req.body?.subscriptionId === 'string' && req.body.subscriptionId.trim()
          ? req.body.subscriptionId.trim()
          : userRec?.stripeSubscriptionId || '';

      if (!subscriptionId) {
        return res.status(400).json({ error: 'Nenhuma subscrição elegível encontrada para reativação.' });
      }

      const isAdmin =
        userRec?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());
      const userOrders = getCombinedUserOrders(userRec || payload.uid);
      const ownsSub =
        userRec?.stripeSubscriptionId === subscriptionId ||
        userOrders.some((o) => o?.stripeSubscriptionId === subscriptionId);

      if (!isAdmin && !ownsSub) {
        return res.status(403).json({ error: 'Não tem permissão para reativar esta subscrição.' });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      let periodEndIso = userRec?.subscriptionExpiresAt;

      if (stripeClient && subscriptionId.startsWith('sub_') && !subscriptionId.startsWith('sub_promo_')) {
        const currentSub = await stripeClient.subscriptions.retrieve(subscriptionId);
        if (currentSub.status === 'canceled' || currentSub.status === 'incomplete_expired') {
          return res.status(409).json({
            error: 'Esta subscrição já terminou definitivamente. Escolha um plano para iniciar uma nova subscrição.'
          });
        }
        const updated = await stripeClient.subscriptions.update(subscriptionId, {
          cancel_at_period_end: false
        });
        const extractedEnd = extractStripeSubPeriodEndIso(updated);
        if (extractedEnd) periodEndIso = extractedEnd;
      } else if (periodEndIso && Date.parse(periodEndIso) <= nowMs) {
        return res.status(409).json({
          error: 'O período contratado já expirou. Escolha um plano para reativar o acesso.'
        });
      }

      let refreshedToken: string | undefined;
      if (userRec) {
        userRec.stripeStatus = 'active';
        userRec.cancelAtPeriodEnd = false;
        userRec.canceledAt = undefined;
        if (periodEndIso) userRec.subscriptionExpiresAt = periodEndIso;
        userRec.syncStatus = 'ok';
        userRec.syncError = undefined;
        userRec.lastSyncAt = nowIso;
        userRec.planUpdatedAt = nowMs;
        userRec.lastTokenIat = nowMs;
        userRec.updatedAt = nowIso;
        syncDuplicateBackendUsers(userRec);
        persistAuthStore();

        refreshedToken = signSessionToken({
          uid: userRec.id,
          email: userRec.email,
          role: userRec.role,
          name: userRec.name,
          plan: userRec.plan,
          creditsRemaining: userRec.creditsRemaining,
          subscriptionExpiresAt: userRec.subscriptionExpiresAt,
          stripeStatus: userRec.stripeStatus,
          planUpdatedAt: userRec.planUpdatedAt,
          iat: nowMs,
          exp: nowMs + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
      }

      appendServerAuditLog(req, {
        actorUserId: payload.uid,
        actorEmail: payload.email,
        actorRole: isAdmin ? 'admin' : 'user',
        action: 'subscription_upgraded',
        category: 'subscription',
        severity: 'info',
        status: 'success',
        targetResource: `subscriptions/${subscriptionId.slice(0, 64)}`,
        details: 'Renovação automática reativada pelo titular antes do fim do período pago.'
      });

      return res.json({
        success: true,
        status: 'active',
        cancelAtPeriodEnd: false,
        subscriptionExpiresAt: periodEndIso,
        user: userRec ? sanitizeUser(userRec) : undefined,
        token: refreshedToken,
        message: 'Renovação automática reativada com sucesso. O seu plano continuará ativo sem interrupções.'
      });
    } catch (err: any) {
      console.error('Erro ao reativar assinatura:', err);
      return res.status(500).json({ error: 'Não foi possível reativar a renovação automática neste momento.' });
    }
  });

  // 8c. Live Stripe Subscription, Cards (masked only) & Invoices Details
  app.get('/api/stripe/subscription-details', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária para consultar detalhes da subscrição.' });
      }

      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      if (!userRec) {
        return res.status(404).json({ error: 'Utilizador não encontrado.' });
      }

      const fallbackPricing =
        userRec.plan === 'free'
          ? { baseUSD: 0, currency: 'USD' }
          : { baseUSD: resolveServerPlanPricing(userRec.plan, userRec.billingCycle).baseUSD, currency: 'USD' };

      const responseData: {
        plan: string;
        billingCycle: string;
        priceAmount: number;
        currency: string;
        status: string;
        stripeStatus: string | null;
        cancelAtPeriodEnd: boolean;
        canceledAt: string | null;
        currentPeriodEnd: string | null;
        nextBillingDate: string | null;
        hasActiveSubscription: boolean;
        stripeCustomerId: string | null;
        stripeSubscriptionId: string | null;
        paymentMethods: Array<{
          id: string;
          brand: string;
          last4: string;
          expMonth: number;
          expYear: number;
          isDefault: boolean;
        }>;
        invoices: Array<{
          id: string;
          number: string;
          amount: number;
          currency: string;
          status: string;
          createdAt: string;
          hostedInvoiceUrl: string | null;
          invoicePdfUrl: string | null;
          plan: string;
          billingCycle: string;
        }>;
        portalAvailable: boolean;
      } = {
        plan: userRec.plan,
        billingCycle: userRec.billingCycle,
        priceAmount: fallbackPricing.baseUSD,
        currency: fallbackPricing.currency,
        status: userRec.cancelAtPeriodEnd ? 'cancel_scheduled' : userRec.stripeStatus || (userRec.plan !== 'free' ? 'active' : 'free'),
        stripeStatus: userRec.stripeStatus || null,
        cancelAtPeriodEnd: Boolean(userRec.cancelAtPeriodEnd),
        canceledAt: userRec.canceledAt || null,
        currentPeriodEnd: userRec.subscriptionExpiresAt || null,
        nextBillingDate: userRec.cancelAtPeriodEnd ? null : userRec.subscriptionExpiresAt || null,
        hasActiveSubscription: Boolean(
          userRec.plan !== 'free' &&
            userRec.subscriptionExpiresAt &&
            Date.parse(userRec.subscriptionExpiresAt) > Date.now()
        ),
        stripeCustomerId: userRec.stripeCustomerId || null,
        stripeSubscriptionId: userRec.stripeSubscriptionId || null,
        paymentMethods: [],
        invoices: [],
        portalAvailable: Boolean(stripeClient && userRec.stripeCustomerId?.startsWith('cus_'))
      };

      if (stripeClient) {
        let cusId = userRec.stripeCustomerId?.startsWith('cus_') ? userRec.stripeCustomerId : '';
        if (!cusId && userRec.email) {
          const cusList = await stripeClient.customers.list({ email: userRec.email.trim().toLowerCase(), limit: 1 }).catch(() => null);
          cusId = cusList?.data?.[0]?.id || '';
          if (cusId) {
            userRec.stripeCustomerId = cusId;
            responseData.stripeCustomerId = cusId;
            responseData.portalAvailable = true;
          }
        }

        if (cusId) {
          const [cusObj, pmList, subsList, invList] = await Promise.all([
            stripeClient.customers.retrieve(cusId).catch(() => null),
            stripeClient.paymentMethods.list({ customer: cusId, type: 'card', limit: 20 }).catch(() => null),
            stripeClient.subscriptions.list({ customer: cusId, status: 'all', limit: 10, expand: ['data.items.data.price'] }).catch(() => null),
            stripeClient.invoices.list({ customer: cusId, limit: 30 }).catch(() => null)
          ]);

          const activeSub =
            subsList?.data?.find((s) => s.id === userRec.stripeSubscriptionId && ['active', 'trialing', 'past_due'].includes(s.status)) ||
            subsList?.data?.find((s) => ['active', 'trialing', 'past_due'].includes(s.status)) ||
            subsList?.data?.[0] ||
            null;

          const cusDefaultPm =
            cusObj && !('deleted' in cusObj)
              ? typeof cusObj.invoice_settings?.default_payment_method === 'string'
                ? cusObj.invoice_settings.default_payment_method
                : cusObj.invoice_settings?.default_payment_method?.id || ''
              : '';
          const subDefaultPm = activeSub
            ? typeof activeSub.default_payment_method === 'string'
              ? activeSub.default_payment_method
              : activeSub.default_payment_method?.id || ''
            : '';
          const defaultPmId = subDefaultPm || cusDefaultPm;

          if (pmList?.data) {
            responseData.paymentMethods = pmList.data
              .filter((pm) => pm.card)
              .map((pm) => ({
                id: pm.id,
                brand: String(pm.card?.brand || 'card').toUpperCase(),
                last4: String(pm.card?.last4 || ''),
                expMonth: Number(pm.card?.exp_month || 0),
                expYear: Number(pm.card?.exp_year || 0),
                isDefault: pm.id === defaultPmId || (!defaultPmId && pmList.data.length === 1)
              }));
            const defaultCard = responseData.paymentMethods.find((p) => p.isDefault) || responseData.paymentMethods[0];
            if (defaultCard) {
              userRec.cardBrand = defaultCard.brand;
              userRec.cardLast4 = defaultCard.last4;
              userRec.cardExpMonth = defaultCard.expMonth;
              userRec.cardExpYear = defaultCard.expYear;
            }
          }

          if (activeSub) {
            const firstPrice = activeSub.items?.data?.[0]?.price;
            const periodEndIso = extractStripeSubPeriodEndIso(activeSub) || userRec.subscriptionExpiresAt || null;
            const isCancelScheduled = Boolean(activeSub.cancel_at_period_end);
            responseData.stripeSubscriptionId = activeSub.id;
            responseData.stripeStatus = activeSub.status;
            responseData.cancelAtPeriodEnd = isCancelScheduled;
            responseData.canceledAt = activeSub.canceled_at
              ? new Date(activeSub.canceled_at * 1000).toISOString()
              : userRec.canceledAt || null;
            responseData.currentPeriodEnd = periodEndIso;
            responseData.nextBillingDate =
              isCancelScheduled || ['canceled', 'incomplete_expired'].includes(activeSub.status)
                ? null
                : periodEndIso;
            responseData.hasActiveSubscription = ['active', 'trialing'].includes(activeSub.status);
            responseData.status = isCancelScheduled
              ? 'cancel_scheduled'
              : activeSub.status;
            if (firstPrice?.unit_amount) {
              responseData.priceAmount = Math.round((firstPrice.unit_amount / 100) * 100) / 100;
              responseData.currency = String(firstPrice.currency || 'usd').toUpperCase();
            }

            userRec.stripeSubscriptionId = activeSub.id;
            userRec.cancelAtPeriodEnd = isCancelScheduled;
            if (activeSub.canceled_at) {
              userRec.canceledAt = new Date(activeSub.canceled_at * 1000).toISOString();
            }
            userRec.syncStatus = 'ok';
            userRec.syncError = undefined;
            userRec.lastSyncAt = new Date().toISOString();
            syncDuplicateBackendUsers(userRec);
            persistAuthStore();
          }

          if (invList?.data) {
            responseData.invoices = invList.data.map((inv: any) => ({
              id: inv.id,
              number: inv.number || makeDeterministicOrderNumber(inv.id, Number(inv.created || 0) * 1000),
              amount: Math.round(((Number(inv.amount_paid || inv.total || 0)) / 100) * 100) / 100,
              currency: String(inv.currency || 'usd').toUpperCase(),
              status: inv.status === 'paid' ? 'paid' : inv.status === 'open' ? 'pending' : inv.status === 'uncollectible' ? 'failed' : String(inv.status || 'pending'),
              createdAt: new Date(Number(inv.created || Date.now() / 1000) * 1000).toISOString(),
              hostedInvoiceUrl: inv.hosted_invoice_url || null,
              invoicePdfUrl: inv.invoice_pdf || null,
              plan: userRec.plan,
              billingCycle: userRec.billingCycle
            }));
          }
        }
      }

      return res.json(responseData);
    } catch (err: any) {
      console.error('Erro em GET /api/stripe/subscription-details:', err);
      return res.status(500).json({ error: 'Não foi possível carregar os detalhes da subscrição.' });
    }
  });

  // 8d. Set Default Payment Method (Authenticated + ownership verified)
  app.post('/api/stripe/set-default-payment-method', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária.' });
      }
      if (!stripeClient) {
        return res.status(503).json({ error: 'Gestão de cartões indisponível neste momento.' });
      }
      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      const paymentMethodId = typeof req.body?.paymentMethodId === 'string' ? req.body.paymentMethodId.trim() : '';
      if (!paymentMethodId.startsWith('pm_')) {
        return res.status(400).json({ error: 'Identificador de cartão inválido.' });
      }
      if (!userRec?.stripeCustomerId?.startsWith('cus_')) {
        return res.status(400).json({ error: 'Nenhuma conta de pagamento associada a este utilizador.' });
      }

      const pm = await stripeClient.paymentMethods.retrieve(paymentMethodId);
      const pmCustomer = typeof pm.customer === 'string' ? pm.customer : pm.customer?.id;
      const isAdmin = userRec.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());
      if (!isAdmin && pmCustomer !== userRec.stripeCustomerId) {
        return res.status(403).json({ error: 'Não tem permissão para alterar este cartão.' });
      }

      await stripeClient.customers.update(userRec.stripeCustomerId, {
        invoice_settings: { default_payment_method: paymentMethodId }
      });

      if (userRec.stripeSubscriptionId?.startsWith('sub_') && !userRec.stripeSubscriptionId.startsWith('sub_promo_')) {
        await stripeClient.subscriptions
          .update(userRec.stripeSubscriptionId, { default_payment_method: paymentMethodId })
          .catch(() => null);
      }

      if (pm.card) {
        userRec.cardBrand = String(pm.card.brand || 'card').toUpperCase();
        userRec.cardLast4 = String(pm.card.last4 || '');
        userRec.cardExpMonth = Number(pm.card.exp_month || 0);
        userRec.cardExpYear = Number(pm.card.exp_year || 0);
        userRec.lastSyncAt = new Date().toISOString();
        syncDuplicateBackendUsers(userRec);
        persistAuthStore();
      }

      return res.json({
        success: true,
        message: 'Cartão principal atualizado com sucesso.',
        cardBrand: userRec.cardBrand,
        cardLast4: userRec.cardLast4
      });
    } catch (err: any) {
      console.error('Erro ao definir cartão principal:', err);
      return res.status(500).json({ error: 'Não foi possível definir o cartão principal.' });
    }
  });

  // 8e. Remove / Detach Payment Method (Authenticated + ownership verified + active sub warning)
  app.post('/api/stripe/detach-payment-method', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária.' });
      }
      if (!stripeClient) {
        return res.status(503).json({ error: 'Gestão de cartões indisponível neste momento.' });
      }
      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      const paymentMethodId = typeof req.body?.paymentMethodId === 'string' ? req.body.paymentMethodId.trim() : '';
      const forceRemove = Boolean(req.body?.forceRemove);
      if (!paymentMethodId.startsWith('pm_')) {
        return res.status(400).json({ error: 'Identificador de cartão inválido.' });
      }
      if (!userRec?.stripeCustomerId?.startsWith('cus_')) {
        return res.status(400).json({ error: 'Nenhuma conta de pagamento associada a este utilizador.' });
      }

      const pm = await stripeClient.paymentMethods.retrieve(paymentMethodId);
      const pmCustomer = typeof pm.customer === 'string' ? pm.customer : pm.customer?.id;
      const isAdmin = userRec.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());
      if (!isAdmin && pmCustomer !== userRec.stripeCustomerId) {
        return res.status(403).json({ error: 'Não tem permissão para remover este cartão.' });
      }

      const [subsList, allPms] = await Promise.all([
        stripeClient.subscriptions.list({ customer: userRec.stripeCustomerId, status: 'active', limit: 10 }).catch(() => null),
        stripeClient.paymentMethods.list({ customer: userRec.stripeCustomerId, type: 'card', limit: 20 }).catch(() => null)
      ]);
      const renewingSub = subsList?.data?.find((s) => !s.cancel_at_period_end);
      const isSubDefault =
        renewingSub &&
        ((typeof renewingSub.default_payment_method === 'string'
          ? renewingSub.default_payment_method
          : renewingSub.default_payment_method?.id) === paymentMethodId ||
          (allPms?.data?.length || 0) <= 1);

      if (isSubDefault && !forceRemove) {
        return res.status(409).json({
          requiresConfirmation: true,
          warning:
            'Este cartão está associado à sua subscrição ativa com renovação automática. Se o remover sem definir outro cartão principal, a próxima renovação poderá falhar e o plano reverterá para Free no final do período pago.'
        });
      }

      await stripeClient.paymentMethods.detach(paymentMethodId);

      // Update cached masked card summary
      const remaining = (allPms?.data || []).filter((p) => p.id !== paymentMethodId && p.card);
      const nextCard = remaining[0]?.card;
      userRec.cardBrand = nextCard ? String(nextCard.brand || 'card').toUpperCase() : undefined;
      userRec.cardLast4 = nextCard ? String(nextCard.last4 || '') : undefined;
      userRec.cardExpMonth = nextCard ? Number(nextCard.exp_month || 0) : undefined;
      userRec.cardExpYear = nextCard ? Number(nextCard.exp_year || 0) : undefined;
      userRec.lastSyncAt = new Date().toISOString();
      syncDuplicateBackendUsers(userRec);
      persistAuthStore();

      return res.json({
        success: true,
        message: 'Cartão removido com sucesso da sua conta.'
      });
    } catch (err: any) {
      console.error('Erro ao remover cartão:', err);
      return res.status(500).json({ error: 'Não foi possível remover o cartão neste momento.' });
    }
  });

  // 9. Stripe Webhook Handler (signature-verified async renewals, Checkout completions, and cancellations)
  app.post('/api/stripe/webhook', async (req, res) => {
    try {
      if (!stripeClient || !stripeWebhookSecret) {
        return res.status(503).json({
          error: 'Webhook Stripe não configurado (STRIPE_WEBHOOK_SECRET ausente).'
        });
      }
      const sig = req.headers['stripe-signature'];
      if (!sig || typeof sig !== 'string' || !Buffer.isBuffer(req.body)) {
        return res.status(400).json({ error: 'Assinatura Stripe ausente ou corpo inválido.' });
      }

      let event: Stripe.Event;
      try {
        event = stripeClient.webhooks.constructEvent(req.body, sig, stripeWebhookSecret);
      } catch (err: any) {
        console.warn('Webhook Stripe rejeitado por assinatura inválida:', err?.message);
        return res.status(400).json({ error: 'Assinatura Stripe inválida.' });
      }

      // Strict idempotency: ignore already-processed event IDs
      const processedList = Array.isArray(authStore.processedWebhookEventIds)
        ? authStore.processedWebhookEventIds
        : [];
      if (event.id && processedList.includes(event.id)) {
        return res.json({ received: true, duplicate: true });
      }

      const obj = event.data.object as any;
      const nowIsoWh = new Date().toISOString();

      if (event.type === 'checkout.session.completed') {
        const isPaid = obj?.payment_status === 'paid' || obj?.payment_status === 'no_payment_required';
        if (isPaid) {
          const expandedSession = await stripeClient.checkout.sessions
            .retrieve(obj.id, { expand: ['subscription', 'line_items.data.price.product'] })
            .catch(() => obj);
          const expandedSub =
            expandedSession?.subscription && typeof expandedSession.subscription === 'object'
              ? (expandedSession.subscription as Stripe.Subscription)
              : null;
          const { plan, billingCycle, monthsPaid, isPaymentLink } = await inferPlanAndCycleFromStripeSession(
            expandedSession as Stripe.Checkout.Session,
            expandedSub
          );
          const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
          const subscriptionId = typeof obj.subscription === 'string' ? obj.subscription : obj.subscription?.id;
          const explicitExpiresAtIso = extractStripeSubPeriodEndIso(expandedSub);
          const userRec = findUserByStripeRefs({
            userId: obj?.metadata?.userId || obj?.client_reference_id,
            email: obj?.customer_details?.email || obj?.customer_email || obj?.metadata?.userEmail,
            customerId,
            subscriptionId
          });
          if (userRec) {
            const existingOrders = getCombinedUserOrders(userRec);
            let order = existingOrders.find(
              (o) =>
                o?.stripePaymentIntentId === obj.id ||
                (subscriptionId && o?.stripeSubscriptionId === subscriptionId)
            );
            const amount = obj?.amount_total
              ? Math.round((Number(obj.amount_total) / 100) * 100) / 100
              : resolveServerPlanPricing(plan, billingCycle).baseUSD;
            const now = new Date();
            if (!order) {
              order = {
                id: `ord-wh-${obj.id}`,
                orderNumber: makeDeterministicOrderNumber(obj.id, now.getTime()),
                userId: userRec.id,
                userName: userRec.name || obj?.customer_details?.name || 'Assinante',
                userEmail: userRec.email,
                plan,
                billingCycle,
                monthsPaid,
                amount,
                currency: String(obj?.currency || 'usd').toUpperCase(),
                paymentMethod: 'card',
                status: 'paid',
                stripeSubscriptionId: subscriptionId,
                stripePaymentIntentId: obj.id,
                syncStatus: 'ok',
                createdAt: now.toISOString(),
                notes: `${isPaymentLink ? 'Payment Link' : 'Checkout'} confirmado automaticamente via webhook (${billingCycle} · ${monthsPaid} ${
                  monthsPaid === 1 ? 'mês' : 'meses'
                }).`
              };
            }
            activateUserSubscriptionForCycle({
              user: userRec,
              plan,
              billingCycle,
              monthsPaid,
              explicitExpiresAtIso,
              order,
              customerId,
              subscriptionId,
              stackRemaining: !expandedSub
            });
            const whCouponCode = String(
              obj?.metadata?.couponCode || (expandedSub as any)?.metadata?.couponCode || ''
            ).trim().toUpperCase();
            if (whCouponCode && order && !order.couponCode) {
              order.couponCode = whCouponCode;
            }
            if (whCouponCode && order) {
              await redeemCouponOnceOnServer(whCouponCode, order.id);
            }
            upsertUserOrder(userRec.id, order);
            persistAuthStore();
            void sendPlanActivatedEmail(order, userRec, { req });
          }
        }
      } else if (event.type === 'invoice.paid') {
        const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
        const subscriptionId =
          typeof obj.subscription === 'string'
            ? obj.subscription
            : obj.subscription?.id || obj.parent?.subscription_details?.subscription;
        let subObj: Stripe.Subscription | null = null;
        if (subscriptionId && stripeClient) {
          subObj = await stripeClient.subscriptions.retrieve(subscriptionId).catch(() => null);
        }
        const subMeta: Record<string, any> = subObj?.metadata || {};
        const userRec = findUserByStripeRefs({
          userId: subMeta?.userId,
          email: obj?.customer_email || subMeta?.userEmail,
          customerId,
          subscriptionId
        });
        if (userRec) {
          const plan: 'pro' | 'executive' =
            subMeta?.plan === 'executive' || userRec.plan === 'executive' ? 'executive' : 'pro';
          const billingCycle = normalizeServerCycle(subMeta?.billingCycle || userRec.billingCycle);
          const spec = getServerCycleSpec(billingCycle);
          const explicitExpiresAtIso = extractStripeSubPeriodEndIso(subObj);
          const invoiceRef = typeof obj?.id === 'string' ? obj.id : undefined;
          let invoiceOrder = invoiceRef
            ? getCombinedUserOrders(userRec).find(
                (o) =>
                  o?.stripePaymentIntentId === invoiceRef ||
                  o?.id === `ord-wh-${invoiceRef}` ||
                  o?.id === `ord-st-inv-${invoiceRef}`
              )
            : undefined;
          if (!invoiceOrder && Number(obj?.amount_paid || 0) >= 0) {
            const now = new Date();
            invoiceOrder = {
              id: `ord-wh-${invoiceRef || Date.now()}`,
              orderNumber: obj?.number || makeDeterministicOrderNumber(invoiceRef || String(now.getTime()), now.getTime()),
              userId: userRec.id,
              userName: userRec.name || 'Assinante',
              userEmail: userRec.email,
              plan,
              billingCycle,
              monthsPaid: spec.months,
              amount: Math.round((Number(obj.amount_paid || 0) / 100) * 100) / 100,
              currency: String(obj?.currency || 'usd').toUpperCase(),
              paymentMethod: 'card',
              status: 'paid',
              stripeSubscriptionId: subscriptionId,
              stripePaymentIntentId: invoiceRef,
              receiptUrl: obj?.hosted_invoice_url || obj?.invoice_pdf || undefined,
              invoicePdfUrl: obj?.invoice_pdf || undefined,
              cardBrand: userRec.cardBrand,
              cardLast4: userRec.cardLast4,
              syncStatus: 'ok',
              createdAt: now.toISOString(),
              notes: `Fatura paga via Cartão (${billingCycle} · ${spec.months} ${
                spec.months === 1 ? 'mês' : 'meses'
              }).`
            };
          } else if (invoiceOrder) {
            invoiceOrder.receiptUrl = invoiceOrder.receiptUrl || obj?.hosted_invoice_url || obj?.invoice_pdf || undefined;
            invoiceOrder.invoicePdfUrl = invoiceOrder.invoicePdfUrl || obj?.invoice_pdf || undefined;
            invoiceOrder.syncStatus = 'ok';
            invoiceOrder.syncError = undefined;
          }
          activateUserSubscriptionForCycle({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid: spec.months,
            explicitExpiresAtIso,
            order: invoiceOrder,
            customerId,
            subscriptionId,
            stackRemaining: false
          });
          if (invoiceOrder) {
            upsertUserOrder(userRec.id, invoiceOrder);
          }
          persistAuthStore();
          if (invoiceOrder) {
            const isRenewal = obj?.billing_reason === 'subscription_cycle';
            void sendPlanActivatedEmail(invoiceOrder, userRec, { isRenewal, req });
          }
        }
      } else if (event.type === 'invoice.payment_failed') {
        const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
        const subscriptionId =
          typeof obj.subscription === 'string'
            ? obj.subscription
            : obj.subscription?.id || obj.parent?.subscription_details?.subscription;
        const userRec = findUserByStripeRefs({
          email: obj?.customer_email,
          customerId,
          subscriptionId
        });
        if (userRec) {
          userRec.stripeStatus = 'past_due';
          userRec.syncStatus = 'error';
          userRec.syncError = 'Falha na cobrança automática da fatura.';
          userRec.lastSyncAt = nowIsoWh;
          userRec.updatedAt = nowIsoWh;
          syncDuplicateBackendUsers(userRec);
          const failedRef = typeof obj?.id === 'string' ? obj.id : `fail-${Date.now()}`;
          const existingFailed = getCombinedUserOrders(userRec).find(
            (o) => o?.stripePaymentIntentId === failedRef
          );
          if (!existingFailed) {
            const failedOrder = {
              id: `ord-wh-fail-${failedRef}`,
              orderNumber: obj?.number || makeDeterministicOrderNumber(failedRef, Date.now()),
              userId: userRec.id,
              userName: userRec.name || 'Cliente',
              userEmail: userRec.email,
              plan: userRec.plan !== 'free' ? userRec.plan : 'pro',
              billingCycle: userRec.billingCycle || 'monthly',
              amount: Math.round((Number(obj?.amount_due || 0) / 100) * 100) / 100,
              currency: String(obj?.currency || 'usd').toUpperCase(),
              paymentMethod: 'card',
              status: 'failed',
              stripeSubscriptionId: subscriptionId,
              stripePaymentIntentId: failedRef,
              receiptUrl: obj?.hosted_invoice_url || undefined,
              syncStatus: 'error',
              syncError: 'Pagamento recusado pela operadora.',
              createdAt: nowIsoWh,
              notes: 'Pagamento falhado reportado pela Stripe. Nenhum plano pago foi ativado por esta tentativa.'
            };
            upsertUserOrder(userRec.id, failedOrder);
          }
          persistAuthStore();
          const failAmount = Math.round((Number(obj?.amount_due || 0) / 100) * 100) / 100;
          const failCurrency = String(obj?.currency || 'usd').toUpperCase();
          const failAmountLabel =
            failAmount > 0
              ? failCurrency === 'BRL'
                ? `R$ ${failAmount.toFixed(2)} BRL`
                : `$${failAmount.toFixed(2)} ${failCurrency}`
              : undefined;
          void sendLifecycleEmail({
            user: userRec,
            email: userRec.email,
            kind: 'payment_failed',
            orderNumber: obj?.number || failedRef,
            amountLabel: failAmountLabel,
            planLabel: userRec.plan === 'executive' ? 'VIP Executive' : 'Pro',
            notifTitle: 'Falha na cobrança da subscrição',
            notifMessage: 'O pagamento automático foi recusado pelo emissor. Atualize o cartão no seu perfil para manter o acesso.',
            targetResource: 'subscription/payment_failed',
            req
          });
        }
      } else if (event.type === 'charge.refunded') {
        const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
        const piId = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;
        const invId = typeof obj.invoice === 'string' ? obj.invoice : obj.invoice?.id;
        const userRec = findUserByStripeRefs({
          email: obj?.billing_details?.email || obj?.receipt_email,
          customerId
        });
        if (userRec) {
          const userOrders = getCombinedUserOrders(userRec);
          const matchedOrder = userOrders.find(
            (o) =>
              (piId && o?.stripePaymentIntentId === piId) ||
              (invId && o?.stripePaymentIntentId === invId) ||
              (obj?.id && o?.stripePaymentIntentId === obj.id)
          );
          if (matchedOrder) {
            matchedOrder.status = 'refunded';
            matchedOrder.syncStatus = 'ok';
            matchedOrder.notes = `${matchedOrder.notes ? `${matchedOrder.notes} | ` : ''}Reembolso confirmado via webhook em ${nowIsoWh.slice(0, 10)}.`;
            upsertUserOrder(userRec.id, matchedOrder);
          }
          const isFullRefund = Boolean(obj?.refunded);
          if (isFullRefund && userRec.plan !== 'free' && !userRec.stripeSubscriptionId) {
            userRec.plan = 'free';
            userRec.creditsRemaining = getFreePlanDefaultCredits();
            userRec.stripeStatus = 'canceled';
            userRec.cancelAtPeriodEnd = false;
            userRec.subscriptionExpiresAt = undefined;
            userRec.monthsPaid = 0;
          }
          userRec.lastSyncAt = nowIsoWh;
          userRec.updatedAt = nowIsoWh;
          syncDuplicateBackendUsers(userRec);
          persistAuthStore();
          appendServerAuditLog(req, {
            actorUserId: 'stripe_webhook',
            actorEmail: 'stripe@webhook',
            actorRole: 'system',
            action: 'payment_order_status_changed',
            category: 'subscription',
            severity: 'warning',
            status: 'success',
            targetResource: `charges/${String(obj?.id || '').slice(0, 64)}`,
            details: `Reembolso processado para ${userRec.email} (${isFullRefund ? 'total' : 'parcial'}).`
          });
          const refundAmount = Math.round((Number(obj?.amount_refunded || obj?.amount || 0) / 100) * 100) / 100;
          const refundCurr = String(obj?.currency || matchedOrder?.currency || 'usd').toUpperCase();
          const refundLabel =
            refundAmount > 0
              ? refundCurr === 'BRL'
                ? `R$ ${refundAmount.toFixed(2)} BRL`
                : `$${refundAmount.toFixed(2)} ${refundCurr}`
              : undefined;
          void sendLifecycleEmail({
            user: userRec,
            email: userRec.email,
            kind: 'order_refunded',
            orderNumber: matchedOrder?.orderNumber,
            amountLabel: refundLabel,
            notifTitle: 'Reembolso processado',
            notifMessage: matchedOrder?.orderNumber
              ? `O reembolso do pedido ${matchedOrder.orderNumber} foi registado.`
              : 'O reembolso da sua fatura foi registado.',
            targetResource: 'subscription/refunded',
            req
          });
        }
      } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
        const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
        const subscriptionId = typeof obj.id === 'string' ? obj.id : undefined;
        const userRec = findUserByStripeRefs({
          userId: obj?.metadata?.userId,
          email: obj?.metadata?.userEmail,
          customerId,
          subscriptionId
        });
        if (userRec) {
          const nowMs = Date.now();
          if (event.type === 'customer.subscription.deleted' || obj?.status === 'canceled' || obj?.status === 'unpaid') {
            const wasAlreadyCanceled = userRec.stripeStatus === 'canceled' && userRec.plan === 'free';
            userRec.plan = 'free';
            userRec.creditsRemaining = getFreePlanDefaultCredits();
            userRec.stripeStatus = 'canceled';
            userRec.cancelAtPeriodEnd = false;
            userRec.canceledAt = obj?.canceled_at ? new Date(obj.canceled_at * 1000).toISOString() : nowIsoWh;
            userRec.subscriptionExpiresAt = undefined;
            userRec.monthsPaid = 0;
            if (!wasAlreadyCanceled && event.type === 'customer.subscription.deleted') {
              void sendLifecycleEmail({
                user: userRec,
                email: userRec.email,
                kind: 'subscription_canceled',
                notifTitle: 'Subscrição encerrada',
                notifMessage: 'A sua subscrição foi encerrada. Os seus currículos continuam salvos e pode reativar quando desejar.',
                targetResource: 'subscription/canceled',
                req
              });
            }
          } else {
            const isCancelScheduled = Boolean(obj?.cancel_at_period_end);
            const stripeState =
              obj?.status === 'past_due'
                ? 'past_due'
                : isCancelScheduled
                ? 'canceled'
                : obj?.status === 'trialing'
                ? 'trialing'
                : 'active';
            userRec.stripeStatus = stripeState;
            userRec.cancelAtPeriodEnd = isCancelScheduled;
            userRec.canceledAt = isCancelScheduled
              ? obj?.canceled_at
                ? new Date(obj.canceled_at * 1000).toISOString()
                : userRec.canceledAt || nowIsoWh
              : undefined;
            if (obj?.metadata?.plan === 'pro' || obj?.metadata?.plan === 'executive') {
              userRec.plan = obj.metadata.plan;
              userRec.creditsRemaining = 9999;
            }
            if (obj?.metadata?.billingCycle) {
              userRec.billingCycle = normalizeServerCycle(obj.metadata.billingCycle);
            }
            const periodEndSec =
              Number(obj?.current_period_end || 0) ||
              Number(obj?.items?.data?.[0]?.current_period_end || 0);
            if (Number.isFinite(periodEndSec) && periodEndSec > 0) {
              userRec.subscriptionExpiresAt = new Date(periodEndSec * 1000).toISOString();
            }
          }
          userRec.syncStatus = 'ok';
          userRec.syncError = undefined;
          userRec.lastSyncAt = nowIsoWh;
          userRec.planUpdatedAt = nowMs;
          userRec.updatedAt = new Date(nowMs).toISOString();
          syncDuplicateBackendUsers(userRec);
          persistAuthStore();
        }
      }

      // Record event.id AFTER successful processing (bounded FIFO, last 500 events)
      if (event.id) {
        if (!Array.isArray(authStore.processedWebhookEventIds)) {
          authStore.processedWebhookEventIds = [];
        }
        authStore.processedWebhookEventIds.push(event.id);
        if (authStore.processedWebhookEventIds.length > 500) {
          authStore.processedWebhookEventIds = authStore.processedWebhookEventIds.slice(-500);
        }
        persistAuthStore();
      }

      return res.json({ received: true });
    } catch (err: any) {
      console.error('Erro ao processar webhook Stripe:', err);
      return res.status(500).json({ error: 'Falha ao processar evento Stripe.' });
    }
  });

  // 10. Authoritative Live Stripe Reconciliation (Self-Healing + Admin CRM Bulk Recovery)
  const stripeUserReconcileCooldown = new Map<string, number>();

  function inferPlanAndCycleFromStripeSubOrInvoice(input: {
    sub?: Stripe.Subscription | null;
    invoice?: any;
  }): {
    plan: 'pro' | 'executive';
    billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
    monthsPaid: number;
  } {
    const sub = input.sub || null;
    const inv = input.invoice || null;
    const firstItem = sub?.items?.data?.[0];
    const subPrice = firstItem?.price;
    const subProduct =
      subPrice?.product && typeof subPrice.product === 'object' ? (subPrice.product as Stripe.Product) : null;
    const invLine = inv?.lines?.data?.[0];
    const invPrice = invLine?.price;
    const invProduct =
      invPrice?.product && typeof invPrice.product === 'object' ? (invPrice.product as Stripe.Product) : null;
    const product = subProduct || invProduct;
    const price = subPrice || invPrice;
    const qty = Math.max(1, Number(firstItem?.quantity || invLine?.quantity || 1));

    const metaPlan = String(sub?.metadata?.plan || inv?.subscription_details?.metadata?.plan || inv?.metadata?.plan || product?.metadata?.saasPlanId || '').toLowerCase();
    const textHint = `${product?.name || ''} ${invLine?.description || ''} ${price?.nickname || ''}`.toLowerCase();
    const amountTotal = Number(inv?.amount_paid ?? inv?.total ?? price?.unit_amount ?? 0) / 100;

    let plan: 'pro' | 'executive' = 'pro';
    if (metaPlan === 'executive' || /executivo|executive|\bvip\b/i.test(textHint)) {
      plan = 'executive';
    } else if (metaPlan === 'pro' || /professional|profissional|\bpro\b/i.test(textHint)) {
      plan = 'pro';
    } else if (amountTotal >= 11 && amountTotal <= 18) {
      plan = 'executive';
    }

    const metaCycle = String(sub?.metadata?.billingCycle || inv?.subscription_details?.metadata?.billingCycle || inv?.metadata?.billingCycle || '').toLowerCase();
    let billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly' = 'monthly';
    if (['monthly', 'quarterly', 'semiannual', 'yearly'].includes(metaCycle)) {
      billingCycle = normalizeServerCycle(metaCycle);
    } else if (price?.recurring?.interval === 'year') {
      billingCycle = 'yearly';
    } else if (price?.recurring?.interval === 'month') {
      const count = Number(price.recurring.interval_count) || 1;
      if (count >= 12) billingCycle = 'yearly';
      else if (count >= 6) billingCycle = 'semiannual';
      else if (count >= 3) billingCycle = 'quarterly';
      else billingCycle = 'monthly';
    } else if (/anual|yearly|annual|12\s*(meses|months)/i.test(textHint)) {
      billingCycle = 'yearly';
    } else if (/semestral|semiannual|semi-annual|6\s*(meses|months)/i.test(textHint)) {
      billingCycle = 'semiannual';
    } else if (/trimestral|quarterly|3\s*(meses|months)/i.test(textHint)) {
      billingCycle = 'quarterly';
    }

    const spec = getServerCycleSpec(billingCycle);
    const explicitMonths = Number(sub?.metadata?.monthsPaid || product?.metadata?.months || price?.metadata?.months || 0);
    const monthsPaid = (explicitMonths > 0 ? Math.max(1, Math.round(explicitMonths)) : spec.months) * qty;
    return { plan, billingCycle, monthsPaid };
  }

  function makeDeterministicOrderNumber(_refId: string, createdMs: number): string {
    return getNextSequentialOrderNumber(createdMs);
  }

  function findExistingOrderByStripeIds(
    ordersList: any[],
    refs: { invoiceId?: string; sessionId?: string; paymentIntentId?: string; subscriptionId?: string }
  ): any | undefined {
    return ordersList.find((o) => {
      if (!o) return false;
      if (refs.invoiceId && (o.id === `ord-st-inv-${refs.invoiceId}` || o.id === `ord-wh-${refs.invoiceId}` || o.stripePaymentIntentId === refs.invoiceId)) {
        return true;
      }
      if (refs.sessionId && (o.id === `ord-st-cs-${refs.sessionId}` || o.id === `ord-wh-${refs.sessionId}` || o.stripePaymentIntentId === refs.sessionId)) {
        return true;
      }
      if (refs.paymentIntentId && o.stripePaymentIntentId === refs.paymentIntentId) {
        return true;
      }
      if (!refs.invoiceId && refs.subscriptionId && o.stripeSubscriptionId === refs.subscriptionId && o.status === 'paid') {
        return true;
      }
      return false;
    });
  }

  function getAllStoreOrdersFlat(): any[] {
    const map = new Map<string, any>();
    Object.values(authStore.ordersByUser || {}).forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((o) => {
          if (o?.id) map.set(o.id, o);
        });
      }
    });
    return Array.from(map.values());
  }

  function ensureBackendUserForEmail(params: {
    email: string;
    name?: string;
    userId?: string;
    customerId?: string;
  }): BackendUserRecord {
    const cleanEmail = params.email.trim().toLowerCase();
    const existing = findUserByStripeRefs({
      userId: params.userId,
      email: cleanEmail,
      customerId: params.customerId
    });
    if (existing) {
      if (params.customerId && !existing.stripeCustomerId) {
        existing.stripeCustomerId = params.customerId;
      }
      if (params.name && (!existing.name || existing.name === 'Utilizador' || existing.name === 'Assinante')) {
        existing.name = params.name.trim().slice(0, 120);
      }
      return existing;
    }

    const nowIso = new Date().toISOString();
    const uid = (params.userId && !params.userId.startsWith('pending_') && !params.userId.startsWith('guest'))
      ? params.userId.trim().slice(0, 128)
      : `usr-st-${crypto.createHash('sha1').update(cleanEmail).digest('hex').slice(0, 14)}`;
    const isAdmin = ADMIN_EMAILS_BACKEND.has(cleanEmail);
    const created: BackendUserRecord = {
      id: uid,
      email: cleanEmail,
      name: (params.name || cleanEmail.split('@')[0] || 'Assinante').trim().slice(0, 120),
      role: isAdmin ? 'admin' : 'user',
      status: 'active',
      plan: isAdmin ? 'executive' : 'free',
      creditsRemaining: isAdmin ? 9999 : getFreePlanDefaultCredits(),
      creditsUsed: 0,
      totalCvGenerated: 0,
      billingCycle: 'monthly',
      monthsPaid: 0,
      stripeCustomerId: params.customerId,
      createdAt: nowIso,
      updatedAt: nowIso,
      authProviders: []
    };
    authStore.users[uid] = created;
    return created;
  }

  function applyStrongestActiveSubscription(params: {
    user: BackendUserRecord;
    plan: 'pro' | 'executive';
    billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
    monthsPaid: number;
    expiresAtIso: string;
    customerId?: string;
    subscriptionId?: string;
    status?: 'active' | 'trialing';
  }): boolean {
    const expMs = Date.parse(params.expiresAtIso);
    if (!Number.isFinite(expMs) || expMs <= Date.now()) return false;

    const currentExpMs = params.user.subscriptionExpiresAt ? Date.parse(params.user.subscriptionExpiresAt) : 0;
    const currentIsActivePaid =
      params.user.plan !== 'free' &&
      (params.user.stripeStatus === 'active' || params.user.stripeStatus === 'trialing') &&
      Number.isFinite(currentExpMs) &&
      currentExpMs > Date.now();

    const rank = (p: string) => (p === 'executive' ? 2 : p === 'pro' ? 1 : 0);
    const shouldReplace =
      !currentIsActivePaid ||
      rank(params.plan) > rank(params.user.plan) ||
      (rank(params.plan) === rank(params.user.plan) && expMs > currentExpMs);

    if (!shouldReplace) {
      if (params.customerId && !params.user.stripeCustomerId) params.user.stripeCustomerId = params.customerId;
      if (params.subscriptionId && !params.user.stripeSubscriptionId) params.user.stripeSubscriptionId = params.subscriptionId;
      return false;
    }

    const nowMs = Date.now();
    params.user.plan = params.plan;
    params.user.billingCycle = params.billingCycle;
    params.user.monthsPaid = Math.max(1, params.monthsPaid);
    params.user.creditsRemaining = 9999;
    params.user.subscriptionExpiresAt = new Date(expMs).toISOString();
    params.user.stripeStatus = params.status || 'active';
    params.user.status = 'active';
    if (params.customerId) params.user.stripeCustomerId = params.customerId;
    if (params.subscriptionId) params.user.stripeSubscriptionId = params.subscriptionId;
    params.user.planUpdatedAt = nowMs;
    params.user.updatedAt = new Date(nowMs).toISOString();
    syncDuplicateBackendUsers(params.user);
    return true;
  }

  async function reconcileStripeForUserRecord(
    userRec: BackendUserRecord,
    options?: { force?: boolean }
  ): Promise<{ activePlanFound: boolean; upgraded: boolean; orders: any[] }> {
    const cleanEmail = String(userRec.email || '').trim().toLowerCase();
    const existingOrders = getCombinedUserOrders(userRec);
    if (!stripeClient || !cleanEmail) {
      return { activePlanFound: userRec.plan !== 'free', upgraded: false, orders: existingOrders };
    }

    const lastRun = stripeUserReconcileCooldown.get(cleanEmail) || 0;
    if (!options?.force && Date.now() - lastRun < 25_000) {
      return { activePlanFound: userRec.plan !== 'free', upgraded: false, orders: existingOrders };
    }
    stripeUserReconcileCooldown.set(cleanEmail, Date.now());

    let upgraded = false;
    let activePlanFound = false;
    const customerIds = new Set<string>();
    if (userRec.stripeCustomerId && userRec.stripeCustomerId.startsWith('cus_')) {
      customerIds.add(userRec.stripeCustomerId);
    }

    try {
      const cusList = await stripeClient.customers.list({ email: cleanEmail, limit: 10 }).catch(() => null);
      if (cusList?.data) {
        cusList.data.forEach((c) => {
          if (c?.id) customerIds.add(c.id);
        });
      }
      // Also try case-insensitive search if exact match returned none
      if (customerIds.size === 0 && userRec.email !== cleanEmail) {
        const cusList2 = await stripeClient.customers.list({ email: userRec.email, limit: 5 }).catch(() => null);
        cusList2?.data?.forEach((c) => {
          if (c?.id) customerIds.add(c.id);
        });
      }

      const candidateSubs: Stripe.Subscription[] = [];
      const candidateInvoices: any[] = [];
      const candidateSessions: Stripe.Checkout.Session[] = [];

      for (const cusId of Array.from(customerIds)) {
        const [subsRes, invsRes, sessRes] = await Promise.all([
          stripeClient.subscriptions
            .list({
              customer: cusId,
              status: 'all',
              limit: 20,
              expand: ['data.latest_invoice', 'data.items.data.price.product']
            })
            .catch(() => null),
          stripeClient.invoices
            .list({ customer: cusId, status: 'paid', limit: 30 })
            .catch(() => null),
          stripeClient.checkout.sessions
            .list({ customer: cusId, limit: 25, expand: ['data.subscription', 'data.line_items.data.price.product'] })
            .catch(() => null)
        ]);
        if (subsRes?.data) candidateSubs.push(...subsRes.data);
        if (invsRes?.data) candidateInvoices.push(...invsRes.data);
        if (sessRes?.data) candidateSessions.push(...sessRes.data);
      }

      // Catch Payment Link or guest Checkout sessions whose customer ID wasn't linked yet
      const recentSessions = await stripeClient.checkout.sessions
        .list({ limit: 50, expand: ['data.subscription', 'data.line_items.data.price.product'] })
        .catch(() => null);
      if (recentSessions?.data) {
        for (const s of recentSessions.data) {
          const sEmail = String(s.customer_details?.email || s.customer_email || s.metadata?.userEmail || '').trim().toLowerCase();
          const refMatches =
            s.client_reference_id === userRec.id ||
            (userRec.firebaseUid && s.client_reference_id === userRec.firebaseUid) ||
            s.metadata?.userId === userRec.id ||
            (userRec.firebaseUid && s.metadata?.userId === userRec.firebaseUid);
          if ((sEmail && sEmail === cleanEmail) || refMatches) {
            if (!candidateSessions.some((cs) => cs.id === s.id)) {
              candidateSessions.push(s);
            }
          }
        }
      }

      const workingOrders = [...getCombinedUserOrders(userRec)];

      for (const sub of candidateSubs) {
        const subCusId = typeof sub.customer === 'string' ? sub.customer : (sub.customer as any)?.id;
        const { plan, billingCycle, monthsPaid } = inferPlanAndCycleFromStripeSubOrInvoice({ sub });
        const periodEndIso =
          extractStripeSubPeriodEndIso(sub) ||
          addServerCalendarMonths(Number(sub.start_date || sub.created || Date.now() / 1000) * 1000, monthsPaid);

        if (sub.status === 'active' || sub.status === 'trialing') {
          activePlanFound = true;
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso: periodEndIso,
            customerId: subCusId,
            subscriptionId: sub.id,
            status: sub.status === 'trialing' ? 'trialing' : 'active'
          });
          if (sub.cancel_at_period_end) {
            userRec.cancelAtPeriodEnd = true;
            userRec.stripeStatus = 'canceled';
            userRec.canceledAt = sub.canceled_at
              ? new Date(sub.canceled_at * 1000).toISOString()
              : userRec.canceledAt || new Date().toISOString();
          } else {
            userRec.cancelAtPeriodEnd = false;
            userRec.canceledAt = undefined;
          }
          userRec.syncStatus = 'ok';
          userRec.syncError = undefined;
          userRec.lastSyncAt = new Date().toISOString();
          syncDuplicateBackendUsers(userRec);
          if (changed) upgraded = true;
        }
      }

      for (const inv of candidateInvoices) {
        if (inv.status !== 'paid') continue;
        const rawInvSub = inv.subscription ?? inv.parent?.subscription_details?.subscription;
        const subId = typeof rawInvSub === 'string' ? rawInvSub : rawInvSub?.id;
        const subObj =
          (rawInvSub && typeof rawInvSub === 'object' ? (rawInvSub as Stripe.Subscription) : null) ||
          (subId ? candidateSubs.find((s) => s.id === subId) || null : null);
        const cusId = typeof inv.customer === 'string' ? inv.customer : inv.customer?.id;
        const piId = typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id;
        const { plan, billingCycle, monthsPaid } = inferPlanAndCycleFromStripeSubOrInvoice({ sub: subObj, invoice: inv });
        const paidAtMs = Number(inv.status_transitions?.paid_at || inv.created || Date.now() / 1000) * 1000;
        const periodEndSec = Number(inv.lines?.data?.[0]?.period?.end || 0);
        const expiresAtIso =
          Number.isFinite(periodEndSec) && periodEndSec * 1000 > paidAtMs
            ? new Date(periodEndSec * 1000).toISOString()
            : addServerCalendarMonths(paidAtMs, monthsPaid);

        const existing = findExistingOrderByStripeIds(workingOrders, {
          invoiceId: inv.id,
          paymentIntentId: piId,
          subscriptionId: subId
        });

        const amountPaid = Math.round((Number(inv.amount_paid || 0) / 100) * 100) / 100;
        const orderObj = existing
          ? {
              ...existing,
              status: 'paid',
              amount: existing.amount > 0 ? existing.amount : amountPaid,
              currency: existing.currency || String(inv.currency || 'usd').toUpperCase(),
              stripeSubscriptionId: existing.stripeSubscriptionId || subId,
              stripePaymentIntentId: existing.stripePaymentIntentId || inv.id,
              receiptUrl: existing.receiptUrl || inv.hosted_invoice_url || inv.invoice_pdf || undefined,
              invoicePdfUrl: existing.invoicePdfUrl || inv.invoice_pdf || undefined,
              syncStatus: 'ok',
              syncError: undefined,
              monthsPaid: existing.monthsPaid || monthsPaid,
              subscriptionExpiresAt: existing.subscriptionExpiresAt || expiresAtIso
            }
          : {
              id: `ord-st-inv-${inv.id}`,
              orderNumber: inv.number || makeDeterministicOrderNumber(inv.id, paidAtMs),
              userId: userRec.id,
              userName: inv.customer_name || userRec.name || cleanEmail,
              userEmail: cleanEmail,
              plan,
              billingCycle,
              monthsPaid,
              amount: amountPaid,
              currency: String(inv.currency || 'usd').toUpperCase(),
              paymentMethod: 'card',
              status: 'paid',
              stripeSubscriptionId: subId,
              stripePaymentIntentId: inv.id,
              receiptUrl: inv.hosted_invoice_url || inv.invoice_pdf || undefined,
              invoicePdfUrl: inv.invoice_pdf || undefined,
              cardBrand: userRec.cardBrand,
              cardLast4: userRec.cardLast4,
              syncStatus: 'ok',
              createdAt: new Date(paidAtMs).toISOString(),
              activatedAt: new Date(paidAtMs).toISOString(),
              subscriptionExpiresAt: expiresAtIso,
              notes: `Fatura sincronizada automaticamente via Cartão (${getServerCycleSpec(billingCycle).label} · ${monthsPaid} ${monthsPaid === 1 ? 'mês' : 'meses'}). Vigência até: ${expiresAtIso.slice(0, 10)}.`
            };

        upsertUserOrder(userRec.id, orderObj);
        const idx = workingOrders.findIndex((o) => o.id === orderObj.id);
        if (idx >= 0) workingOrders[idx] = orderObj;
        else workingOrders.unshift(orderObj);

        if (Date.parse(expiresAtIso) > Date.now() && (!subObj || ['active', 'trialing'].includes(subObj.status))) {
          activePlanFound = true;
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso,
            customerId: cusId,
            subscriptionId: subId,
            status: 'active'
          });
          if (changed) upgraded = true;
        }
      }

      for (const session of candidateSessions) {
        const isPaid =
          session.status === 'complete' &&
          (session.payment_status === 'paid' || session.payment_status === 'no_payment_required');
        if (!isPaid) continue;
        const subObj = session.subscription && typeof session.subscription === 'object' ? (session.subscription as Stripe.Subscription) : null;
        const subId = typeof session.subscription === 'string' ? session.subscription : subObj?.id;
        const cusId = typeof session.customer === 'string' ? session.customer : (session.customer as any)?.id;
        const piId = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as any)?.id;
        const { plan, billingCycle, monthsPaid } = await inferPlanAndCycleFromStripeSession(session, subObj);
        const paidAtMs = Number(session.created || Date.now() / 1000) * 1000;
        const expiresAtIso =
          extractStripeSubPeriodEndIso(subObj) || addServerCalendarMonths(paidAtMs, monthsPaid);

        const existing = findExistingOrderByStripeIds(workingOrders, {
          sessionId: session.id,
          paymentIntentId: piId,
          subscriptionId: subId
        });

        if (!existing) {
          const orderObj = {
            id: `ord-st-cs-${session.id}`,
            orderNumber: makeDeterministicOrderNumber(session.id, paidAtMs),
            userId: userRec.id,
            userName: session.customer_details?.name || session.metadata?.userName || userRec.name || cleanEmail,
            userEmail: cleanEmail,
            plan,
            billingCycle,
            monthsPaid,
            amount: session.amount_total ? Math.round((session.amount_total / 100) * 100) / 100 : resolveServerPlanPricing(plan, billingCycle).baseUSD,
            currency: String(session.currency || 'usd').toUpperCase(),
            paymentMethod: 'card',
            status: 'paid',
            stripeSubscriptionId: subId,
            stripePaymentIntentId: session.id,
            createdAt: new Date(paidAtMs).toISOString(),
            activatedAt: new Date(paidAtMs).toISOString(),
            subscriptionExpiresAt: expiresAtIso,
            notes: `Checkout sincronizado automaticamente via Cartão (${getServerCycleSpec(billingCycle).label} · ${monthsPaid} ${monthsPaid === 1 ? 'mês' : 'meses'}). Vigência até: ${expiresAtIso.slice(0, 10)}.`
          };
          upsertUserOrder(userRec.id, orderObj);
          workingOrders.unshift(orderObj);
        }

        if (Date.parse(expiresAtIso) > Date.now() && (!subObj || ['active', 'trialing'].includes(subObj.status))) {
          activePlanFound = true;
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso,
            customerId: cusId,
            subscriptionId: subId,
            status: 'active'
          });
          if (changed) upgraded = true;
        }
      }

      persistAuthStore();
      return {
        activePlanFound,
        upgraded,
        orders: getCombinedUserOrders(userRec)
      };
    } catch (err: any) {
      userRec.syncStatus = 'error';
      userRec.syncError = String(err?.message || 'Erro ao sincronizar com a Stripe').slice(0, 200);
      userRec.lastSyncAt = new Date().toISOString();
      persistAuthStore();
      console.warn('Aviso ao reconciliar pagamentos Stripe do utilizador:', err);
      return {
        activePlanFound: userRec.plan !== 'free',
        upgraded: false,
        orders: getCombinedUserOrders(userRec)
      };
    }
  }

  async function reconcileAllStripeRecords(): Promise<{
    stripeConfigured: boolean;
    reconciledAt: string;
    summary: {
      stripeSubscriptionsFound: number;
      stripeSessionsFound: number;
      stripeInvoicesFound: number;
      paidUsersCount: number;
      ordersCount: number;
      upgradedUsersCount: number;
    };
    users: any[];
    orders: any[];
  }> {
    const reconciledAt = new Date().toISOString();
    const touchedUsers = new Map<string, BackendUserRecord>();
    const upgradedEmails = new Set<string>();
    const allOrdersFlat = getAllStoreOrdersFlat();
    let subsFound = 0;
    let sessionsFound = 0;
    let invoicesFound = 0;

    if (stripeClient) {
      const [subsRes, sessRes, invsRes] = await Promise.all([
        stripeClient.subscriptions
          .list({
            status: 'all',
            limit: 100,
            expand: ['data.customer', 'data.latest_invoice', 'data.items.data.price.product']
          })
          .catch(() => null),
        stripeClient.checkout.sessions
          .list({
            limit: 100,
            expand: ['data.customer', 'data.subscription', 'data.line_items.data.price.product']
          })
          .catch(() => null),
        stripeClient.invoices
          .list({
            status: 'paid',
            limit: 100,
            expand: ['data.customer']
          })
          .catch(() => null)
      ]);

      const subs = subsRes?.data || [];
      const sessions = sessRes?.data || [];
      const invoices: any[] = invsRes?.data || [];
      subsFound = subs.length;
      sessionsFound = sessions.length;
      invoicesFound = invoices.length;

      for (const sub of subs) {
        const cusObj = sub.customer && typeof sub.customer === 'object' ? (sub.customer as any) : null;
        const cusId = typeof sub.customer === 'string' ? sub.customer : cusObj?.id;
        const email = String(cusObj?.email || sub.metadata?.userEmail || '').trim().toLowerCase();
        if (!email) continue;

        const userRec = ensureBackendUserForEmail({
          email,
          name: cusObj?.name || sub.metadata?.userName,
          userId: sub.metadata?.userId,
          customerId: cusId
        });
        touchedUsers.set(email, userRec);

        const { plan, billingCycle, monthsPaid } = inferPlanAndCycleFromStripeSubOrInvoice({ sub });
        const periodEndIso =
          extractStripeSubPeriodEndIso(sub) ||
          addServerCalendarMonths(Number(sub.start_date || sub.created || Date.now() / 1000) * 1000, monthsPaid);

        if (sub.status === 'active' || sub.status === 'trialing') {
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso: periodEndIso,
            customerId: cusId,
            subscriptionId: sub.id,
            status: sub.status === 'trialing' ? 'trialing' : 'active'
          });
          if (sub.cancel_at_period_end) {
            userRec.cancelAtPeriodEnd = true;
            userRec.stripeStatus = 'canceled';
            userRec.canceledAt = sub.canceled_at
              ? new Date(sub.canceled_at * 1000).toISOString()
              : userRec.canceledAt || reconciledAt;
          } else {
            userRec.cancelAtPeriodEnd = false;
            userRec.canceledAt = undefined;
          }
          userRec.syncStatus = 'ok';
          userRec.syncError = undefined;
          userRec.lastSyncAt = reconciledAt;
          syncDuplicateBackendUsers(userRec);
          if (changed) upgradedEmails.add(email);
        }
      }

      for (const inv of invoices) {
        if (inv.status !== 'paid') continue;
        const cusObj = inv.customer && typeof inv.customer === 'object' ? (inv.customer as any) : null;
        const cusId = typeof inv.customer === 'string' ? inv.customer : cusObj?.id;
        const rawInvSub = inv.subscription ?? inv.parent?.subscription_details?.subscription;
        const subId = typeof rawInvSub === 'string' ? rawInvSub : rawInvSub?.id;
        const subObj =
          (rawInvSub && typeof rawInvSub === 'object' ? (rawInvSub as Stripe.Subscription) : null) ||
          (subId ? subs.find((s) => s.id === subId) || null : null);
        const email = String(inv.customer_email || cusObj?.email || subObj?.metadata?.userEmail || '').trim().toLowerCase();
        if (!email) continue;

        const userRec = ensureBackendUserForEmail({
          email,
          name: inv.customer_name || cusObj?.name || subObj?.metadata?.userName,
          userId: subObj?.metadata?.userId,
          customerId: cusId
        });
        touchedUsers.set(email, userRec);

        const { plan, billingCycle, monthsPaid } = inferPlanAndCycleFromStripeSubOrInvoice({ sub: subObj, invoice: inv });
        const paidAtMs = Number(inv.status_transitions?.paid_at || inv.created || Date.now() / 1000) * 1000;
        const periodEndSec = Number(inv.lines?.data?.[0]?.period?.end || 0);
        const expiresAtIso =
          Number.isFinite(periodEndSec) && periodEndSec * 1000 > paidAtMs
            ? new Date(periodEndSec * 1000).toISOString()
            : addServerCalendarMonths(paidAtMs, monthsPaid);

        const piId = typeof inv.payment_intent === 'string' ? inv.payment_intent : inv.payment_intent?.id;
        const existing = findExistingOrderByStripeIds(allOrdersFlat, {
          invoiceId: inv.id,
          paymentIntentId: piId,
          subscriptionId: subId
        });
        const amountPaid = Math.round((Number(inv.amount_paid || 0) / 100) * 100) / 100;
        const orderObj = existing
          ? {
              ...existing,
              userId: userRec.id,
              userEmail: email,
              status: 'paid',
              amount: existing.amount > 0 ? existing.amount : amountPaid,
              currency: existing.currency || String(inv.currency || 'usd').toUpperCase(),
              stripeSubscriptionId: existing.stripeSubscriptionId || subId,
              stripePaymentIntentId: existing.stripePaymentIntentId || inv.id,
              receiptUrl: existing.receiptUrl || inv.hosted_invoice_url || inv.invoice_pdf || undefined,
              invoicePdfUrl: existing.invoicePdfUrl || inv.invoice_pdf || undefined,
              syncStatus: 'ok',
              syncError: undefined,
              monthsPaid: existing.monthsPaid || monthsPaid,
              subscriptionExpiresAt: existing.subscriptionExpiresAt || expiresAtIso
            }
          : {
              id: `ord-st-inv-${inv.id}`,
              orderNumber: inv.number || makeDeterministicOrderNumber(inv.id, paidAtMs),
              userId: userRec.id,
              userName: inv.customer_name || cusObj?.name || userRec.name || email,
              userEmail: email,
              plan,
              billingCycle,
              monthsPaid,
              amount: amountPaid,
              currency: String(inv.currency || 'usd').toUpperCase(),
              paymentMethod: 'card',
              status: 'paid',
              stripeSubscriptionId: subId,
              stripePaymentIntentId: inv.id,
              receiptUrl: inv.hosted_invoice_url || inv.invoice_pdf || undefined,
              invoicePdfUrl: inv.invoice_pdf || undefined,
              cardBrand: userRec.cardBrand,
              cardLast4: userRec.cardLast4,
              syncStatus: 'ok',
              createdAt: new Date(paidAtMs).toISOString(),
              activatedAt: new Date(paidAtMs).toISOString(),
              subscriptionExpiresAt: expiresAtIso,
              notes: `Fatura sincronizada automaticamente via Cartão (${getServerCycleSpec(billingCycle).label} · ${monthsPaid} ${monthsPaid === 1 ? 'mês' : 'meses'}). Vigência até: ${expiresAtIso.slice(0, 10)}.`
            };

        upsertUserOrder(userRec.id, orderObj);
        const existingIdx = allOrdersFlat.findIndex((o) => o.id === orderObj.id);
        if (existingIdx >= 0) allOrdersFlat[existingIdx] = orderObj;
        else allOrdersFlat.unshift(orderObj);

        if (Date.parse(expiresAtIso) > Date.now() && (!subObj || ['active', 'trialing'].includes(subObj.status))) {
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso,
            customerId: cusId,
            subscriptionId: subId,
            status: 'active'
          });
          if (changed) upgradedEmails.add(email);
        }
      }

      for (const session of sessions) {
        const isPaid =
          session.status === 'complete' &&
          (session.payment_status === 'paid' || session.payment_status === 'no_payment_required');
        if (!isPaid) continue;
        const cusObj = session.customer && typeof session.customer === 'object' ? (session.customer as any) : null;
        const cusId = typeof session.customer === 'string' ? session.customer : cusObj?.id;
        const subObj = session.subscription && typeof session.subscription === 'object' ? (session.subscription as Stripe.Subscription) : null;
        const subId = typeof session.subscription === 'string' ? session.subscription : subObj?.id;
        const email = String(
          session.customer_details?.email ||
            session.customer_email ||
            cusObj?.email ||
            session.metadata?.userEmail ||
            ''
        )
          .trim()
          .toLowerCase();
        if (!email) continue;

        const userRec = ensureBackendUserForEmail({
          email,
          name: session.customer_details?.name || session.metadata?.userName || cusObj?.name,
          userId: session.metadata?.userId || session.client_reference_id || undefined,
          customerId: cusId
        });
        touchedUsers.set(email, userRec);

        const { plan, billingCycle, monthsPaid } = await inferPlanAndCycleFromStripeSession(session, subObj);
        const paidAtMs = Number(session.created || Date.now() / 1000) * 1000;
        const expiresAtIso =
          extractStripeSubPeriodEndIso(subObj) || addServerCalendarMonths(paidAtMs, monthsPaid);

        const piId = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as any)?.id;
        const existing = findExistingOrderByStripeIds(allOrdersFlat, {
          sessionId: session.id,
          paymentIntentId: piId,
          subscriptionId: subId
        });
        if (!existing) {
          const orderObj = {
            id: `ord-st-cs-${session.id}`,
            orderNumber: makeDeterministicOrderNumber(session.id, paidAtMs),
            userId: userRec.id,
            userName: session.customer_details?.name || session.metadata?.userName || userRec.name || email,
            userEmail: email,
            plan,
            billingCycle,
            monthsPaid,
            amount: session.amount_total ? Math.round((session.amount_total / 100) * 100) / 100 : resolveServerPlanPricing(plan, billingCycle).baseUSD,
            currency: String(session.currency || 'usd').toUpperCase(),
            paymentMethod: 'card',
            status: 'paid',
            stripeSubscriptionId: subId,
            stripePaymentIntentId: session.id,
            createdAt: new Date(paidAtMs).toISOString(),
            activatedAt: new Date(paidAtMs).toISOString(),
            subscriptionExpiresAt: expiresAtIso,
            notes: `Checkout sincronizado automaticamente via Cartão (${getServerCycleSpec(billingCycle).label} · ${monthsPaid} ${monthsPaid === 1 ? 'mês' : 'meses'}). Vigência até: ${expiresAtIso.slice(0, 10)}.`
          };
          upsertUserOrder(userRec.id, orderObj);
          allOrdersFlat.unshift(orderObj);
        }

        if (Date.parse(expiresAtIso) > Date.now() && (!subObj || ['active', 'trialing'].includes(subObj.status))) {
          const changed = applyStrongestActiveSubscription({
            user: userRec,
            plan,
            billingCycle,
            monthsPaid,
            expiresAtIso,
            customerId: cusId,
            subscriptionId: subId,
            status: 'active'
          });
          if (changed) upgradedEmails.add(email);
        }
      }
    }

    // Also reconcile any existing paid orders in authStore so everyone with a paid order has their active plan
    for (const order of getAllStoreOrdersFlat()) {
      if (order?.status !== 'paid' || !['pro', 'executive'].includes(order?.plan)) continue;
      const email = String(order.userEmail || '').trim().toLowerCase();
      if (!email) continue;
      const userRec = ensureBackendUserForEmail({ email, name: order.userName, userId: order.userId });
      touchedUsers.set(email, userRec);
      const cycle = normalizeServerCycle(order.billingCycle);
      const monthsPaid = Math.max(1, Number(order.monthsPaid) || getServerCycleSpec(cycle).months);
      const orderCreatedMs = Date.parse(order.activatedAt || order.createdAt || '') || Date.now();
      const expiresAtIso =
        order.subscriptionExpiresAt && Number.isFinite(Date.parse(order.subscriptionExpiresAt))
          ? order.subscriptionExpiresAt
          : addServerCalendarMonths(orderCreatedMs, monthsPaid);
      if (Date.parse(expiresAtIso) > Date.now()) {
        const changed = applyStrongestActiveSubscription({
          user: userRec,
          plan: order.plan,
          billingCycle: cycle,
          monthsPaid,
          expiresAtIso,
          subscriptionId: order.stripeSubscriptionId,
          status: 'active'
        });
        if (changed) upgradedEmails.add(email);
      }
    }

    persistAuthStore();
    const finalOrders = getAllStoreOrdersFlat().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const paidUsers = Array.from(touchedUsers.values()).map((u) => sanitizeUser(u));

    return {
      stripeConfigured: Boolean(stripeClient),
      reconciledAt,
      summary: {
        stripeSubscriptionsFound: subsFound,
        stripeSessionsFound: sessionsFound,
        stripeInvoicesFound: invoicesFound,
        paidUsersCount: paidUsers.length,
        ordersCount: finalOrders.length,
        upgradedUsersCount: upgradedEmails.size
      },
      users: paidUsers,
      orders: finalOrders
    };
  }

  app.post('/api/stripe/reconcile-my-plan', async (req, res) => {
    try {
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid || !payload?.email) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec =
        authCtx.userRecord ||
        ensureBackendUserForEmail({
          email: payload.email,
          name: payload.email.split('@')[0],
          userId: payload.uid
        });
      const force = Boolean(req.body?.force);
      const result = await reconcileStripeForUserRecord(userRec, { force });

      const issuedAt = Date.now();
      userRec.lastTokenIat = issuedAt;
      syncDuplicateBackendUsers(userRec);
      persistAuthStore();
      const refreshedToken = signSessionToken({
        uid: userRec.id,
        email: userRec.email,
        role: userRec.role,
        name: userRec.name,
        plan: userRec.plan,
        creditsRemaining: userRec.creditsRemaining,
        subscriptionExpiresAt: userRec.subscriptionExpiresAt,
        stripeStatus: userRec.stripeStatus,
        planUpdatedAt: userRec.planUpdatedAt,
        iat: issuedAt,
        exp: issuedAt + 30 * 24 * 60 * 60 * 1000
      });
      setSessionCookie(req, res, refreshedToken, true);

      return res.json({
        success: true,
        activePlanFound: result.activePlanFound,
        upgraded: result.upgraded,
        user: sanitizeUser(userRec),
        orders: result.orders,
        token: refreshedToken
      });
    } catch (err: any) {
      console.error('Erro em POST /api/stripe/reconcile-my-plan:', err);
      return res.status(500).json({ error: 'Não foi possível verificar pagamentos da conta.' });
    }
  });

  app.post('/api/admin/stripe/reconcile-all', async (req, res) => {
    try {
      const authCtx = await resolvePaymentUserFromRequest(req);
      const cleanEmail = String(authCtx.payload?.email || authCtx.userRecord?.email || '').trim().toLowerCase();
      const isRootAdmin = Boolean(cleanEmail && ADMIN_EMAILS_BACKEND.has(cleanEmail));
      const isAdmin =
        isRootAdmin ||
        (authCtx.userRecord ? authCtx.userRecord.role === 'admin' : authCtx.payload?.role === 'admin');
      if (!authCtx.payload?.uid || !isAdmin || authCtx.userRecord?.status === 'suspended') {
        return res.status(403).json({ error: 'Acesso restrito a administradores.' });
      }
      const report = await reconcileAllStripeRecords();
      appendServerAuditLog(req, {
        actorUserId: authCtx.payload.uid,
        actorEmail: cleanEmail,
        actorRole: 'admin',
        action: 'admin_user_modified',
        category: 'admin',
        severity: 'info',
        status: 'success',
        targetResource: 'stripe/reconcile-all',
        details: `Reconciliação de pagamentos: ${report.summary.paidUsersCount} utilizadores pagos e ${report.summary.ordersCount} faturas verificadas.`
      });
      return res.json({ success: true, ...report });
    } catch (err: any) {
      console.error('Erro em POST /api/admin/stripe/reconcile-all:', err);
      return res.status(500).json({ error: err?.message || 'Falha ao reconciliar pagamentos.' });
    }
  });

  // -------------------------------------------------------------
  // 7. ADMIN NO-CODE PROMPT LIVE TESTER ENDPOINT (PRODUCTION)
  // -------------------------------------------------------------
  app.post('/api/admin/test-prompt', async (req, res) => {
    const startedAt = Date.now();
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      const userRec = payload ? (authStore.users[payload.uid] || findBackendUserByEmail(payload.email)) : undefined;
      const cleanCallerEmail = String(payload?.email || userRec?.email || '').trim().toLowerCase();
      const isCallerAdmin = Boolean(
        payload &&
          userRec?.status !== 'suspended' &&
          (ADMIN_EMAILS_BACKEND.has(cleanCallerEmail) ||
            (userRec ? userRec.role === 'admin' : payload.role === 'admin'))
      );
      if (!isCallerAdmin) {
        return res.status(403).json({ error: 'Acesso restrito a administradores autenticados.' });
      }

      const { systemInstruction, userPromptTemplate, sampleInput, temperature, preferredModel, fallbackModel } = req.body;
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY não configurada no servidor. Configure a chave de API nas variáveis de ambiente para executar testes ao vivo.'
        });
      }

      const fullPrompt = `${systemInstruction ? `INSTRUÇÃO DE SISTEMA:\n${systemInstruction}\n\n` : ''}TEMPLATE DO PROMPT:\n${userPromptTemplate || ''}\n\nDADOS DE TESTE DO ADMIN:\n${sampleInput || 'Gerente de Operações com 10 anos de experiência em logística e redução de custos.'}`;
      const response = await generateContentWithRetry(
        fullPrompt,
        {
          ...(typeof temperature === 'number' ? { temperature } : {})
        },
        { preferredModel, fallbackModel }
      );

      const textOut = response.text || '';
      const latencyMs = Date.now() - startedAt;
      const estimatedTokens = Math.ceil((fullPrompt.length + textOut.length) / 4);

      return res.json({
        output: textOut,
        modelUsed: preferredModel || 'gemini-4-hydrogen',
        latencyMs,
        estimatedTokens
      });
    } catch (err: any) {
      console.error('Erro em /api/admin/test-prompt:', err);
      return res.status(500).json({
        error: err?.message || 'Falha ao executar teste do prompt.',
        latencyMs: Date.now() - startedAt
      });
    }
  });

  // -------------------------------------------------------------
  // 8. FULL-STACK HYBRID AUTHENTICATION API (/api/auth/*)
  // -------------------------------------------------------------
  const isVercelEnv = Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_URL);
  const AUTH_DATA_DIR = isVercelEnv
    ? path.resolve('/tmp', '.data')
    : path.resolve(SERVER_ROOT_DIR, '.data');
  const AUTH_STORE_FILE = path.join(AUTH_DATA_DIR, 'auth-users.json');
  const AUTH_SECRET_FILE = path.join(AUTH_DATA_DIR, 'auth-secret.key');

  const ADMIN_EMAILS_BACKEND = new Set([
    'gugurai923@gmail.com',
    'admin@resume2job.vercel.app',
    'mballoaliou2000@yahoo.fr'
  ]);

  interface BackendUserRecord {
    id: string;
    name: string;
    email: string;
    passwordHash?: string;
    passwordSalt?: string;
    role: 'admin' | 'user';
    status: 'active' | 'suspended';
    plan: 'free' | 'pro' | 'executive';
    targetRole?: string;
    phone?: string;
    company?: string;
    notes?: string;
    avatarUrl?: string;
    creditsRemaining: number;
    creditsUsed: number;
    dailyAiCallsDate?: string;
    dailyAiCallsCount?: number;
    totalCvGenerated: number;
    billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
    monthsPaid?: number;
    subscriptionExpiresAt?: string;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    stripeStatus?: 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete';
    cancelAtPeriodEnd?: boolean;
    canceledAt?: string;
    cardBrand?: string;
    cardLast4?: string;
    cardExpMonth?: number;
    cardExpYear?: number;
    syncStatus?: 'ok' | 'pending' | 'error';
    syncError?: string;
    lastSyncAt?: string;
    authProviders: Array<'password' | 'google'>;
    firebaseUid?: string;
    lastTokenIat?: number;
    revokedBefore?: number;
    planUpdatedAt?: number;
    preferredLanguage?: string;
    welcomeEmailSentAt?: string;
    createdAt: string;
    updatedAt: string;
    lastLoginAt?: string;
  }

  interface PasswordResetRecord {
    email: string;
    codeHash: string;
    expiresAt: number;
    attempts: number;
  }

  interface SupportChatMessageRecord {
    id: string;
    threadId: string;
    senderId: string;
    senderName: string;
    senderRole: 'user' | 'admin';
    text: string;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSize?: number;
    createdAt: string;
  }

  interface SupportChatThreadRecord {
    id: string;
    userId: string;
    firebaseUid?: string;
    userName: string;
    userEmail: string;
    userAvatarUrl?: string;
    userPlan?: 'free' | 'pro' | 'executive';
    status: 'open' | 'resolved';
    lastMessageText?: string;
    lastMessageSenderRole?: 'user' | 'admin';
    lastMessageAt: string;
    unreadByUser: number;
    unreadByAdmin: number;
    createdAt: string;
    updatedAt: string;
    messages: SupportChatMessageRecord[];
  }

  interface AuthStoreData {
    users: Record<string, BackendUserRecord>;
    resetTokens: Record<string, PasswordResetRecord>;
    resumesByUser?: Record<string, any[]>;
    ordersByUser?: Record<string, any[]>;
    invoiceSeqByMonth?: Record<string, number>;
    coupons?: any[];
    adminConfig?: Record<string, any>;
    errorLogs?: any[];
    gdprRequests?: any[];
    impersonationLogs?: any[];
    auditLogs?: any[];
    notificationPrefsByUser?: Record<string, any>;
    notificationsByUser?: Record<string, any[]>;
    supportChats?: Record<string, SupportChatThreadRecord>;
    promoSessions?: Record<string, any>;
    telemetry?: ServerTelemetryData;
    telemetryVisitorIds?: string[];
    telemetryCountryVisitors?: Record<string, string[]>;
    processedWebhookEventIds?: string[];
  }

  const FIREBASE_PROJECT_ID =
    process.env.FIREBASE_PROJECT_ID ||
    firebaseAppletConfig?.projectId ||
    'gen-lang-client-0398048262';
  const FIREBASE_DATABASE_ID =
    process.env.FIREBASE_DATABASE_ID ||
    firebaseAppletConfig?.firestoreDatabaseId ||
    '(default)';

  function decodeFirestoreValue(val: any): any {
    if (!val || typeof val !== 'object') return undefined;
    if ('stringValue' in val) return String(val.stringValue);
    if ('integerValue' in val) return Number(val.integerValue);
    if ('doubleValue' in val) return Number(val.doubleValue);
    if ('booleanValue' in val) return Boolean(val.booleanValue);
    if ('nullValue' in val) return null;
    if ('timestampValue' in val) return String(val.timestampValue);
    if ('arrayValue' in val) {
      return Array.isArray(val.arrayValue?.values) ? val.arrayValue.values.map(decodeFirestoreValue) : [];
    }
    if ('mapValue' in val) {
      const obj: Record<string, any> = {};
      const fields = val.mapValue?.fields || {};
      for (const [k, v] of Object.entries(fields)) {
        obj[k] = decodeFirestoreValue(v);
      }
      return obj;
    }
    return undefined;
  }

  function decodeFirestoreDocFields(fields: Record<string, any> | undefined): Record<string, any> | null {
    if (!fields || typeof fields !== 'object') return null;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }

  async function fetchFirestoreUserDocDetailed(
    uid: string,
    firebaseIdToken: string
  ): Promise<{ status: 'found' | 'not_found' | 'error'; data: Record<string, any> | null }> {
    if (!uid || !firebaseIdToken || !/^[a-zA-Z0-9_\-]{1,128}$/.test(uid)) {
      return { status: 'error', data: null };
    }
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/users/${encodeURIComponent(uid)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${firebaseIdToken}` },
        signal: controller.signal
      }).finally(() => clearTimeout(timer));
      if (resp.status === 404) return { status: 'not_found', data: null };
      if (!resp.ok) return { status: 'error', data: null };
      const json = (await resp.json().catch(() => null)) as { fields?: Record<string, any> } | null;
      return { status: 'found', data: decodeFirestoreDocFields(json?.fields) };
    } catch {
      return { status: 'error', data: null };
    }
  }

  async function fetchFirestoreUserDoc(uid: string, firebaseIdToken: string): Promise<Record<string, any> | null> {
    const result = await fetchFirestoreUserDocDetailed(uid, firebaseIdToken);
    return result.data;
  }

  async function markFirestoreWelcomeEmailSent(
    uid: string,
    firebaseIdToken: string,
    sentAtIso: string
  ): Promise<boolean> {
    if (!uid || !firebaseIdToken || !/^[a-zA-Z0-9_\-]{1,128}$/.test(uid)) return false;
    try {
      const url =
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}` +
        `/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}` +
        `/documents/users/${encodeURIComponent(uid)}` +
        `?updateMask.fieldPaths=welcomeEmailSentAt&currentDocument.exists=true`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(url, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${firebaseIdToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fields: {
            welcomeEmailSentAt: { stringValue: sentAtIso.slice(0, 50) }
          }
        }),
        signal: controller.signal
      }).finally(() => clearTimeout(timer));
      return resp.ok;
    } catch {
      return false;
    }
  }

  async function fetchPublicFirestoreCollection(collectionName: string): Promise<Record<string, any>[]> {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents:runQuery`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: collectionName }],
            limit: 50
          }
        }),
        signal: controller.signal
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) return [];
      const json = (await resp.json().catch(() => null)) as Array<{ document?: { fields?: Record<string, any> } }> | null;
      if (!Array.isArray(json)) return [];
      return json
        .map((row) => decodeFirestoreDocFields(row?.document?.fields))
        .filter((item): item is Record<string, any> => Boolean(item));
    } catch {
      return [];
    }
  }

  async function fetchPublicFirestoreDoc(docPath: string): Promise<Record<string, any> | null> {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/${docPath}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const resp = await fetch(url, { method: 'GET', signal: controller.signal }).finally(() => clearTimeout(timer));
      if (!resp.ok) return null;
      const json = (await resp.json().catch(() => null)) as { fields?: Record<string, any> } | null;
      return decodeFirestoreDocFields(json?.fields);
    } catch {
      return null;
    }
  }

  function encodeFirestoreValue(val: any): Record<string, any> | null {
    if (val === undefined) return null;
    if (val === null) return { nullValue: null };
    if (typeof val === 'boolean') return { booleanValue: val };
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) return { integerValue: '0' };
      return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
    }
    if (typeof val === 'string') return { stringValue: val };
    if (Array.isArray(val)) {
      const values = val.map((item) => encodeFirestoreValue(item)).filter(Boolean);
      return { arrayValue: { values } };
    }
    if (typeof val === 'object') {
      const fields: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        const encoded = encodeFirestoreValue(v);
        if (encoded) fields[k] = encoded;
      }
      return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
  }

  async function patchFirestoreDoc(
    docPath: string,
    data: Record<string, any>,
    firebaseIdToken: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!firebaseIdToken || !data || typeof data !== 'object') {
      return { ok: false, error: 'missing-token' };
    }
    try {
      const fields: Record<string, any> = {};
      const fieldPaths: string[] = [];
      for (const [k, v] of Object.entries(data)) {
        const encoded = encodeFirestoreValue(v);
        if (encoded) {
          fields[k] = encoded;
          fieldPaths.push(k);
        }
      }
      if (fieldPaths.length === 0) return { ok: true };
      const maskParams = fieldPaths.map((fp) => `updateMask.fieldPaths=${encodeURIComponent(fp)}`).join('&');
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/${docPath}?${maskParams}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${firebaseIdToken}`
        },
        body: JSON.stringify({ fields }),
        signal: controller.signal
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) {
        const txt = await resp.text().catch(() => '');
        return { ok: false, error: `firestore-${resp.status}:${txt.slice(0, 120)}` };
      }
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'firestore-network-error' };
    }
  }

  let lastPublicConfigSyncAt = 0;
  let publicConfigSyncPromise: Promise<void> | null = null;
  async function syncPublicConfigFromFirestore(force = false): Promise<void> {
    const now = Date.now();
    if (!force && now - lastPublicConfigSyncAt < 25_000) {
      return;
    }
    if (publicConfigSyncPromise) {
      return publicConfigSyncPromise;
    }
    publicConfigSyncPromise = (async () => {
      try {
        const [quotasDocs, govDoc, plansDoc] = await Promise.all([
          fetchPublicFirestoreCollection('planQuotas'),
          fetchPublicFirestoreDoc('systemSettings/platformGovernance'),
          fetchPublicFirestoreDoc('systemSettings/editablePlans')
        ]);
        if (!authStore.adminConfig) authStore.adminConfig = {};
        let changed = false;
        const mergedByPlan = new Map<string, any>(DEFAULT_SERVER_PLAN_QUOTAS.map((q) => [q.planId, { ...q }]));
        for (const q of quotasDocs) {
          if (q?.planId && ['free', 'pro', 'executive'].includes(String(q.planId))) {
            mergedByPlan.set(String(q.planId), {
              ...(mergedByPlan.get(String(q.planId)) || {}),
              ...q
            });
          }
        }
        const nextQuotas = Array.from(mergedByPlan.values());
        if (JSON.stringify(authStore.adminConfig.planQuotas || null) !== JSON.stringify(nextQuotas)) {
          authStore.adminConfig.planQuotas = nextQuotas;
          changed = true;
        }
        if (govDoc && typeof govDoc === 'object') {
          const currentGov = (authStore.adminConfig.platformGovernance || {}) as Record<string, any>;
          const currentTs = currentGov.updatedAt ? Date.parse(String(currentGov.updatedAt)) : 0;
          const remoteTs = govDoc.updatedAt ? Date.parse(String(govDoc.updatedAt)) : 0;
          const preferLocal = Number.isFinite(currentTs) && Number.isFinite(remoteTs) && currentTs > remoteTs;
          const nextGov = preferLocal ? { ...govDoc, ...currentGov } : { ...currentGov, ...govDoc };
          if (!String(nextGov.pixKey || '').trim() && String(currentGov.pixKey || '').trim()) {
            nextGov.pixKey = currentGov.pixKey;
          }
          if (
            (!nextGov.stripePaymentLinks || Object.keys(nextGov.stripePaymentLinks).length === 0) &&
            currentGov.stripePaymentLinks &&
            Object.keys(currentGov.stripePaymentLinks).length > 0
          ) {
            nextGov.stripePaymentLinks = currentGov.stripePaymentLinks;
          }
          authStore.adminConfig.platformGovernance = nextGov;
          changed = true;
        }
        if (plansDoc && Array.isArray(plansDoc.plans)) {
          authStore.adminConfig.editablePlans = plansDoc.plans;
          changed = true;
        }
        lastPublicConfigSyncAt = Date.now();
        if (changed) {
          persistAuthStore();
        }
      } catch {
        lastPublicConfigSyncAt = Date.now();
      } finally {
        publicConfigSyncPromise = null;
      }
    })();
    return publicConfigSyncPromise;
  }
  publicConfigHydrateFn = syncPublicConfigFromFirestore;

  function extractFirebaseIdTokenFromRequest(req: express.Request): string {
    const fbHeader = String(req.headers['x-firebase-id-token'] || '').trim();
    if (fbHeader && fbHeader.split('.').length === 3) return fbHeader;
    const token = extractTokenFromRequest(req);
    if (token && token.split('.').length === 3) return token;
    return '';
  }

  let lastCouponsSyncAt = 0;
  let couponsSyncPromise: Promise<void> | null = null;
  async function syncCouponsFromFirestore(firebaseIdToken?: string, force = false): Promise<void> {
    if (!firebaseIdToken || firebaseIdToken.split('.').length !== 3) return;
    const now = Date.now();
    if (!force && now - lastCouponsSyncAt < 15_000) return;
    if (couponsSyncPromise) return couponsSyncPromise;

    couponsSyncPromise = (async () => {
      try {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents:runQuery`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${firebaseIdToken}`
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'coupons' }],
              limit: 200
            }
          }),
          signal: controller.signal
        }).finally(() => clearTimeout(timer));

        if (!resp.ok) {
          lastCouponsSyncAt = Date.now();
          return;
        }
        const json = (await resp.json().catch(() => null)) as Array<{ document?: { name?: string; fields?: Record<string, any> } }> | null;
        if (!Array.isArray(json)) {
          lastCouponsSyncAt = Date.now();
          return;
        }

        const localById = new Map<string, any>();
        for (const existing of authStore.coupons || []) {
          if (existing?.id) localById.set(String(existing.id), existing);
        }

        const remoteIds = new Set<string>();
        const merged: any[] = [];
        for (const row of json) {
          const docName = row?.document?.name || '';
          const docIdFromPath = docName ? docName.split('/').pop() || '' : '';
          const decoded = decodeFirestoreDocFields(row?.document?.fields);
          if (!decoded) continue;
          const norm = normalizeCouponRecord({ ...decoded, id: decoded.id || docIdFromPath });
          if (!norm) continue;
          remoteIds.add(norm.id);
          const local = localById.get(norm.id);
          if (local) {
            const localUpdatedMs = local.updatedAt ? Date.parse(String(local.updatedAt)) : 0;
            const remoteUpdatedMs = norm.updatedAt ? Date.parse(String(norm.updatedAt)) : 0;
            const mergedRedeemed = Array.from(
              new Set([
                ...(Array.isArray(local.redeemedOrderIds) ? local.redeemedOrderIds : []),
                ...(Array.isArray(norm.redeemedOrderIds) ? norm.redeemedOrderIds : [])
              ])
            ).slice(-500);
            const usedCount = Math.max(Number(local.usedCount) || 0, Number(norm.usedCount) || 0);
            const active =
              Number.isFinite(localUpdatedMs) && Number.isFinite(remoteUpdatedMs) && localUpdatedMs > remoteUpdatedMs
                ? Boolean(local.active)
                : Boolean(norm.active);
            merged.push({
              ...norm,
              active,
              usedCount,
              ...(mergedRedeemed.length > 0 ? { redeemedOrderIds: mergedRedeemed } : {})
            });
          } else {
            merged.push(norm);
          }
        }

        // Preserve brand-new local coupons created within the last 15s (before Firestore write settles)
        for (const local of authStore.coupons || []) {
          if (!local?.id || remoteIds.has(String(local.id))) continue;
          const createdMs = local.createdAt ? Date.parse(String(local.createdAt)) : 0;
          if (Number.isFinite(createdMs) && Date.now() - createdMs < 15_000) {
            merged.push(local);
          }
        }

        const prevSig = JSON.stringify(authStore.coupons || []);
        const nextSig = JSON.stringify(merged);
        if (prevSig !== nextSig) {
          authStore.coupons = merged;
          persistAuthStore();
        }
        lastCouponsSyncAt = Date.now();
      } catch {
        lastCouponsSyncAt = Date.now();
      } finally {
        couponsSyncPromise = null;
      }
    })();

    return couponsSyncPromise;
  }

  async function redeemCouponOnceOnServer(
    couponCode: string,
    orderId: string,
    adminFirebaseIdToken?: string
  ): Promise<{ ok: boolean; coupon?: any }> {
    const codeClean = String(couponCode || '').trim().toUpperCase();
    const cleanOrderId = String(orderId || '').trim();
    if (!codeClean || !cleanOrderId) return { ok: false };
    const list = authStore.coupons || [];
    const idx = list.findIndex((c) => String(c?.code || '').trim().toUpperCase() === codeClean && c?.active);
    const fallbackIdx =
      idx >= 0 ? idx : list.findIndex((c) => String(c?.code || '').trim().toUpperCase() === codeClean);
    if (fallbackIdx < 0) return { ok: false };

    const target = list[fallbackIdx];
    const redeemed: string[] = Array.isArray(target.redeemedOrderIds) ? target.redeemedOrderIds : [];
    if (redeemed.includes(cleanOrderId)) {
      return { ok: true, coupon: target };
    }

    const nextUsed = (Number(target.usedCount) || 0) + 1;
    const nowIso = new Date().toISOString();
    target.usedCount = nextUsed;
    target.updatedAt = nowIso;
    target.redeemedOrderIds = [...redeemed, cleanOrderId].slice(-500);
    persistAuthStore();

    if (adminFirebaseIdToken && target.id && /^[a-zA-Z0-9_\-]{1,128}$/.test(String(target.id))) {
      await patchFirestoreDoc(
        `coupons/${encodeURIComponent(String(target.id))}`,
        { usedCount: nextUsed, updatedAt: nowIso },
        adminFirebaseIdToken
      ).catch(() => null);
    }

    return { ok: true, coupon: target };
  }

  let runtimeFallbackSecret: string | null = null;
  function ensureAuthSecret(): string {
    if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
      return process.env.AUTH_SECRET;
    }
    if (isVercelEnv) {
      const privateEnvSecret =
        (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16 ? process.env.SESSION_SECRET : '') ||
        (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.length >= 16 ? process.env.STRIPE_SECRET_KEY : '') ||
        (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length >= 16 ? process.env.GEMINI_API_KEY : '');
      if (privateEnvSecret) {
        return crypto
          .createHmac('sha256', privateEnvSecret)
          .update(`cv-studio-vercel-auth-v2:${FIREBASE_PROJECT_ID}`)
          .digest('hex');
      }
      if (!runtimeFallbackSecret) {
        runtimeFallbackSecret = crypto.randomBytes(48).toString('hex');
      }
      return runtimeFallbackSecret;
    }
    try {
      if (!fs.existsSync(AUTH_DATA_DIR)) {
        fs.mkdirSync(AUTH_DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(AUTH_SECRET_FILE)) {
        const existingSecret = fs.readFileSync(AUTH_SECRET_FILE, 'utf8').trim();
        if (existingSecret.length >= 32) return existingSecret;
      }
      const generated = crypto.randomBytes(48).toString('hex');
      fs.writeFileSync(AUTH_SECRET_FILE, generated, { mode: 0o600 });
      return generated;
    } catch {
      if (!runtimeFallbackSecret) {
        runtimeFallbackSecret = crypto.randomBytes(48).toString('hex');
      }
      return runtimeFallbackSecret;
    }
  }

  const AUTH_TOKEN_SECRET = ensureAuthSecret();

  let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
  async function fetchFirebasePublicCerts(): Promise<Record<string, string>> {
    const now = Date.now();
    if (cachedFirebaseCerts && now < cachedFirebaseCerts.expiresAt) {
      return cachedFirebaseCerts.certs;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (!resp.ok) {
      throw new Error('Falha ao obter certificados públicos Firebase.');
    }
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const ttlMs = maxAgeMatch ? Math.max(60_000, Number(maxAgeMatch[1]) * 1000) : 3600_000;
    cachedFirebaseCerts = { certs, expiresAt: now + ttlMs };
    return certs;
  }

  interface VerifiedFirebaseClaims {
    sub: string;
    email: string;
    email_verified: boolean;
    name?: string;
    picture?: string;
    firebase?: { sign_in_provider?: string };
  }

  async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseClaims | null> {
    try {
      const parts = idToken.split('.');
      if (parts.length !== 3) return null;
      const [headerB64, payloadB64, sigB64] = parts;
      const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
      const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

      if (header?.alg !== 'RS256' || typeof header?.kid !== 'string') return null;

      let certs = await fetchFirebasePublicCerts();
      let certPem = certs[header.kid];
      if (!certPem) {
        cachedFirebaseCerts = null;
        certs = await fetchFirebasePublicCerts();
        certPem = certs[header.kid];
      }
      if (!certPem) return null;

      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${headerB64}.${payloadB64}`);
      verifier.end();
      const signatureBuf = Buffer.from(sigB64, 'base64url');
      if (!verifier.verify(certPem, signatureBuf)) return null;

      const nowSec = Math.floor(Date.now() / 1000);
      const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
      if (claims?.aud !== FIREBASE_PROJECT_ID) return null;
      if (claims?.iss !== expectedIssuer) return null;
      if (typeof claims?.sub !== 'string' || !claims.sub || claims.sub.length > 128) return null;
      if (typeof claims?.exp !== 'number' || claims.exp <= nowSec) return null;
      if (typeof claims?.iat !== 'number' || claims.iat > nowSec + 300) return null;
      if (typeof claims?.auth_time === 'number' && claims.auth_time > nowSec + 300) return null;
      if (typeof claims?.email !== 'string' || !claims.email) return null;

      return {
        sub: claims.sub,
        email: String(claims.email).trim().toLowerCase(),
        email_verified: Boolean(claims.email_verified),
        name: typeof claims.name === 'string' ? claims.name : undefined,
        picture: typeof claims.picture === 'string' ? claims.picture : undefined,
        firebase: claims.firebase
      };
    } catch {
      return null;
    }
  }

  function loadAuthStore(): AuthStoreData {
    try {
      if (fs.existsSync(AUTH_STORE_FILE)) {
        const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.users) {
          return {
            users: parsed.users || {},
            resetTokens: parsed.resetTokens || {},
            resumesByUser: parsed.resumesByUser || {},
            ordersByUser: parsed.ordersByUser || {},
            invoiceSeqByMonth:
              parsed.invoiceSeqByMonth && typeof parsed.invoiceSeqByMonth === 'object'
                ? parsed.invoiceSeqByMonth
                : {},
            coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
            adminConfig: parsed.adminConfig && typeof parsed.adminConfig === 'object' ? parsed.adminConfig : {},
            errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
            gdprRequests: Array.isArray(parsed.gdprRequests) ? parsed.gdprRequests : [],
            impersonationLogs: Array.isArray(parsed.impersonationLogs) ? parsed.impersonationLogs : [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            notificationPrefsByUser:
              parsed.notificationPrefsByUser && typeof parsed.notificationPrefsByUser === 'object'
                ? parsed.notificationPrefsByUser
                : {},
            notificationsByUser:
              parsed.notificationsByUser && typeof parsed.notificationsByUser === 'object'
                ? parsed.notificationsByUser
                : {},
            supportChats:
              parsed.supportChats && typeof parsed.supportChats === 'object'
                ? parsed.supportChats
                : {},
            promoSessions: parsed.promoSessions && typeof parsed.promoSessions === 'object' ? parsed.promoSessions : {},
            telemetry:
              parsed.telemetry && typeof parsed.telemetry === 'object'
                ? parsed.telemetry
                : createEmptyTelemetry(),
            telemetryVisitorIds: Array.isArray(parsed.telemetryVisitorIds) ? parsed.telemetryVisitorIds : [],
            processedWebhookEventIds: Array.isArray(parsed.processedWebhookEventIds)
              ? parsed.processedWebhookEventIds.slice(-500)
              : []
          };
        }
      }
    } catch (e) {
      console.warn('Aviso ao ler auth store, iniciando store limpo:', e);
    }
    return {
      users: {},
      resetTokens: {},
      resumesByUser: {},
      ordersByUser: {},
      invoiceSeqByMonth: {},
      coupons: [],
      adminConfig: {},
      errorLogs: [],
      gdprRequests: [],
      impersonationLogs: [],
      auditLogs: [],
      notificationPrefsByUser: {},
      notificationsByUser: {},
      supportChats: {},
      promoSessions: {},
      telemetry: createEmptyTelemetry(),
      telemetryVisitorIds: [],
      processedWebhookEventIds: []
    };
  }

  const authStore: AuthStoreData = loadAuthStore();
  if (!authStore.resumesByUser) authStore.resumesByUser = {};
  if (!authStore.ordersByUser) authStore.ordersByUser = {};
  if (!authStore.coupons) authStore.coupons = [];
  if (!authStore.adminConfig) authStore.adminConfig = {};
  if (!authStore.errorLogs) authStore.errorLogs = [];
  if (!authStore.gdprRequests) authStore.gdprRequests = [];
  if (!authStore.impersonationLogs) authStore.impersonationLogs = [];
  if (!authStore.auditLogs) authStore.auditLogs = [];
  if (!authStore.notificationPrefsByUser) authStore.notificationPrefsByUser = {};
  if (!authStore.notificationsByUser) authStore.notificationsByUser = {};
  if (!authStore.supportChats) authStore.supportChats = {};
  if (!authStore.promoSessions) authStore.promoSessions = {};
  if (!authStore.telemetry) authStore.telemetry = createEmptyTelemetry();
  if (!Array.isArray(authStore.telemetryVisitorIds)) authStore.telemetryVisitorIds = [];
  if (!Array.isArray(authStore.processedWebhookEventIds)) authStore.processedWebhookEventIds = [];

  function persistAuthStore() {
    try {
      if (!fs.existsSync(AUTH_DATA_DIR)) {
        fs.mkdirSync(AUTH_DATA_DIR, { recursive: true });
      }
      const tmpPath = `${AUTH_STORE_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(authStore, null, 2), { mode: 0o600 });
      fs.renameSync(tmpPath, AUTH_STORE_FILE);
    } catch (e) {
      console.warn('Aviso ao gravar auth store em disco:', e);
    }
  }

  const AUDIT_ALLOWED_ACTIONS = new Set([
    'subscription_upgraded',
    'subscription_canceled',
    'subscription_plan_sync_blocked',
    'payment_order_created',
    'payment_order_status_changed',
    'cv_exported_pdf',
    'cv_exported_docx',
    'cv_exported_json',
    'cv_export_blocked_unauthorized',
    'profile_updated',
    'password_changed',
    'account_login',
    'account_registered',
    'gdpr_request_submitted',
    'unauthorized_access_attempt',
    'admin_user_modified',
    'impersonation_event'
  ]);
  const AUDIT_ALLOWED_CATEGORIES = new Set(['subscription', 'cv_export', 'profile', 'security', 'admin']);
  const AUDIT_ALLOWED_SEVERITIES = new Set(['info', 'warning', 'critical']);
  const AUDIT_ALLOWED_STATUSES = new Set(['success', 'blocked', 'failure']);

  function sanitizeAuditMetadata(raw: any): Record<string, string | number | boolean> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, string | number | boolean> = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw)) {
      if (count >= 12) break;
      if (v === undefined || v === null) continue;
      const key = String(k).replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
      if (!key) continue;
      if (typeof v === 'string') {
        out[key] = sanitizeTelemetryText(v, 140);
        count += 1;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        out[key] = v;
        count += 1;
      } else if (typeof v === 'boolean') {
        out[key] = v;
        count += 1;
      }
    }
    return count > 0 ? out : undefined;
  }

  function appendServerAuditLog(
    req: express.Request | null,
    input: {
      id?: string;
      timestamp?: string;
      actorUserId?: string;
      actorEmail?: string;
      actorRole?: 'user' | 'admin' | 'anonymous' | 'system';
      action: string;
      category: 'subscription' | 'cv_export' | 'profile' | 'security' | 'admin';
      severity?: 'info' | 'warning' | 'critical';
      status?: 'success' | 'blocked' | 'failure';
      targetResource: string;
      details: string;
      metadata?: Record<string, string | number | boolean>;
    }
  ) {
    try {
      const action = AUDIT_ALLOWED_ACTIONS.has(input.action) ? input.action : 'unauthorized_access_attempt';
      const category = AUDIT_ALLOWED_CATEGORIES.has(input.category) ? input.category : 'security';
      const severity = AUDIT_ALLOWED_SEVERITIES.has(input.severity || '') ? input.severity! : 'info';
      const status = AUDIT_ALLOWED_STATUSES.has(input.status || '') ? input.status! : 'success';

      const safeIdRaw = String(input.id || `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`)
        .replace(/[^a-zA-Z0-9_\-]/g, '_')
        .slice(0, 128);

      const rawIp = req
        ? String(req.headers['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || '')
            .split(',')[0]
            .trim()
        : '';
      const rawUa = req ? String(req.headers['user-agent'] || '').trim() : '';
      const meta = sanitizeAuditMetadata(input.metadata);

      const entry = {
        id: safeIdRaw,
        timestamp: typeof input.timestamp === 'string' ? input.timestamp.slice(0, 50) : new Date().toISOString(),
        actorUserId: sanitizeTelemetryText(input.actorUserId || 'anonymous', 128) || 'anonymous',
        actorEmail: sanitizeTelemetryText(input.actorEmail || 'anonymous', 180) || 'anonymous',
        actorRole:
          input.actorRole && ['user', 'admin', 'anonymous', 'system'].includes(input.actorRole)
            ? input.actorRole
            : 'anonymous',
        action,
        category,
        severity,
        status,
        targetResource: sanitizeTelemetryText(input.targetResource || 'server/api', 180) || 'server/api',
        details: sanitizeTelemetryText(input.details || 'Evento de auditoria registado.', 600),
        ...(meta ? { metadata: meta } : {}),
        ...(rawUa ? { userAgent: sanitizeTelemetryText(rawUa, 250) } : {}),
        ...(rawIp ? { ipAddress: sanitizeTelemetryText(rawIp, 80) } : {})
      };

      authStore.auditLogs = [entry, ...(authStore.auditLogs || []).filter((a) => a.id !== entry.id)].slice(0, 500);
      persistAuthStore();
      return entry;
    } catch {
      return null;
    }
  }

  function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
    const salt = existingSalt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return { hash: derived, salt };
  }

  function verifyPasswordHash(password: string, storedHash: string, storedSalt: string): boolean {
    try {
      const derived = crypto.scryptSync(password, storedSalt, 64);
      const storedBuf = Buffer.from(storedHash, 'hex');
      if (derived.length !== storedBuf.length) return false;
      return crypto.timingSafeEqual(derived, storedBuf);
    } catch {
      return false;
    }
  }

  interface SessionTokenPayload {
    uid: string;
    email: string;
    role: string;
    exp: number;
    iat?: number;
    name?: string;
    plan?: 'free' | 'pro' | 'executive';
    creditsRemaining?: number;
    subscriptionExpiresAt?: string;
    stripeStatus?: string;
    planUpdatedAt?: number;
  }

  function signSessionToken(payload: SessionTokenPayload): string {
    const withIat: SessionTokenPayload = {
      ...payload,
      iat: typeof payload.iat === 'number' ? payload.iat : Date.now()
    };
    const encoded = Buffer.from(JSON.stringify(withIat), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifySessionToken(token: string): SessionTokenPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 2) return null;
      const [encoded, providedSig] = parts;
      const expectedSig = crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(encoded).digest('base64url');
      const a = Buffer.from(providedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (!payload?.uid || !payload?.exp || Date.now() > payload.exp) return null;
      const existingUser =
        authStore.users[payload.uid] ||
        (payload.email ? findBackendUserByEmail(payload.email) : undefined);
      if (existingUser) {
        if (existingUser.status === 'suspended') return null;
        if (typeof existingUser.revokedBefore === 'number' && (payload.iat || 0) < existingUser.revokedBefore) {
          return null;
        }
      }
      return payload;
    } catch {
      return null;
    }
  }

  function parseCookies(cookieHeader: string | undefined): Record<string, string> {
    const result: Record<string, string> = {};
    if (!cookieHeader) return result;
    cookieHeader.split(';').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx > 0) {
        const key = pair.slice(0, idx).trim();
        const val = pair.slice(idx + 1).trim();
        if (!key) return;
        try {
          result[key] = decodeURIComponent(val);
        } catch {
          result[key] = val;
        }
      }
    });
    return result;
  }

  function extractTokenFromRequest(req: express.Request): string | null {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookies = parseCookies(req.headers.cookie);
    return cookies['ce_session'] || null;
  }

  function setSessionCookie(req: express.Request, res: express.Response, token: string, rememberMe = true) {
    const isSecure =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production';
    const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    res.cookie('ce_session', token, {
      httpOnly: true,
      sameSite: isSecure ? 'none' : 'lax',
      secure: isSecure,
      ...(isSecure ? { partitioned: true } : {}),
      maxAge: maxAgeMs,
      path: '/'
    } as express.CookieOptions);
  }

  function getCombinedUserResumes(record: BackendUserRecord): any[] {
    const candidateKeys = new Set<string>([record.id]);
    if (record.firebaseUid) candidateKeys.add(record.firebaseUid);
    const cleanEmail = String(record.email || '').trim().toLowerCase();
    if (cleanEmail) {
      for (const u of Object.values(authStore.users)) {
        if (u?.email && u.email.toLowerCase() === cleanEmail) {
          candidateKeys.add(u.id);
          if (u.firebaseUid) candidateKeys.add(u.firebaseUid);
        }
      }
    }
    const seenIds = new Set<string>();
    const combined: any[] = [];
    for (const key of candidateKeys) {
      const arr = authStore.resumesByUser?.[key];
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (!item || !item.id || item.id === 'resume-default' || seenIds.has(item.id)) continue;
        seenIds.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }

  function sanitizeUser(record: BackendUserRecord) {
    const resumesCount = getCombinedUserResumes(record).length;
    const todayYmd = new Date().toISOString().slice(0, 10);
    const isAdmin = record.role === 'admin' || ADMIN_EMAILS_BACKEND.has(record.email.toLowerCase());
    const dailyUsedToday = record.dailyAiCallsDate === todayYmd ? Math.max(0, record.dailyAiCallsCount || 0) : 0;
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      status: record.status,
      plan: record.plan,
      targetRole: record.targetRole,
      phone: record.phone,
      company: record.company,
      notes: record.notes,
      avatarUrl: record.avatarUrl,
      creditsRemaining: record.creditsRemaining,
      creditsUsed: record.creditsUsed,
      dailyAiCallsDate: todayYmd,
      dailyAiCallsCount: dailyUsedToday,
      dailyAiLimit: getPlanDailyAiLimit(record.plan, isAdmin),
      totalCvGenerated: Math.max(record.totalCvGenerated || 0, resumesCount),
      billingCycle: record.billingCycle,
      monthsPaid: record.monthsPaid,
      subscriptionExpiresAt: record.subscriptionExpiresAt,
      stripeCustomerId: record.stripeCustomerId,
      stripeSubscriptionId: record.stripeSubscriptionId,
      stripeStatus: record.stripeStatus,
      cancelAtPeriodEnd: record.cancelAtPeriodEnd,
      canceledAt: record.canceledAt,
      cardBrand: record.cardBrand,
      cardLast4: record.cardLast4,
      cardExpMonth: record.cardExpMonth,
      cardExpYear: record.cardExpYear,
      syncStatus: record.syncStatus,
      syncError: record.syncError,
      lastSyncAt: record.lastSyncAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      planUpdatedAt: record.planUpdatedAt
    };
  }

  function findBackendUsersByEmail(email: string): BackendUserRecord[] {
    const clean = email.trim().toLowerCase();
    if (!clean) return [];
    return Object.values(authStore.users).filter((u) => u.email.toLowerCase() === clean);
  }

  function findBackendUserByEmail(email: string): BackendUserRecord | undefined {
    const matches = findBackendUsersByEmail(email);
    if (matches.length <= 1) return matches[0];
    return matches.sort((a, b) => (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0))[0];
  }

  function syncDuplicateBackendUsers(source: BackendUserRecord) {
    const cleanEmail = String(source.email || '').trim().toLowerCase();
    const matchedRecs: BackendUserRecord[] = [];
    let maxCv = source.totalCvGenerated || 0;
    let maxCreditsUsed = source.creditsUsed || 0;
    let welcomeSentAt = source.welcomeEmailSentAt;
    for (const rec of Object.values(authStore.users)) {
      if (!rec || rec === source) continue;
      const sameEmail = Boolean(cleanEmail && rec.email.toLowerCase() === cleanEmail);
      const sameFirebase =
        (source.firebaseUid && (rec.id === source.firebaseUid || rec.firebaseUid === source.firebaseUid)) ||
        rec.firebaseUid === source.id;
      if (!sameEmail && !sameFirebase) continue;
      matchedRecs.push(rec);
      maxCv = Math.max(maxCv, rec.totalCvGenerated || 0);
      maxCreditsUsed = Math.max(maxCreditsUsed, rec.creditsUsed || 0);
      if (!welcomeSentAt && rec.welcomeEmailSentAt) welcomeSentAt = rec.welcomeEmailSentAt;
    }
    source.totalCvGenerated = maxCv;
    source.creditsUsed = maxCreditsUsed;
    if (welcomeSentAt) source.welcomeEmailSentAt = welcomeSentAt;
    for (const rec of matchedRecs) {
      rec.role = source.role;
      rec.status = source.status;
      rec.plan = source.plan;
      rec.creditsRemaining = source.creditsRemaining;
      rec.creditsUsed = maxCreditsUsed;
      rec.totalCvGenerated = maxCv;
      rec.billingCycle = source.billingCycle;
      rec.monthsPaid = source.monthsPaid;
      rec.subscriptionExpiresAt = source.subscriptionExpiresAt;
      rec.stripeStatus = source.stripeStatus;
      rec.cancelAtPeriodEnd = source.cancelAtPeriodEnd;
      rec.canceledAt = source.canceledAt;
      if (source.cardBrand) rec.cardBrand = source.cardBrand;
      if (source.cardLast4) rec.cardLast4 = source.cardLast4;
      if (source.cardExpMonth) rec.cardExpMonth = source.cardExpMonth;
      if (source.cardExpYear) rec.cardExpYear = source.cardExpYear;
      if (source.syncStatus) rec.syncStatus = source.syncStatus;
      rec.syncError = source.syncError;
      if (source.lastSyncAt) rec.lastSyncAt = source.lastSyncAt;
      if (source.stripeCustomerId) rec.stripeCustomerId = source.stripeCustomerId;
      if (source.stripeSubscriptionId) rec.stripeSubscriptionId = source.stripeSubscriptionId;
      if (source.planUpdatedAt) rec.planUpdatedAt = source.planUpdatedAt;
      if (source.lastTokenIat) rec.lastTokenIat = source.lastTokenIat;
      if (typeof source.revokedBefore === 'number') {
        rec.revokedBefore = Math.max(rec.revokedBefore || 0, source.revokedBefore);
      }
      if (welcomeSentAt) rec.welcomeEmailSentAt = welcomeSentAt;
      if (source.updatedAt) rec.updatedAt = source.updatedAt;
      if (source.firebaseUid) rec.firebaseUid = source.firebaseUid;
    }
  }

  function incrementUserCvGeneratedRecord(req: express.Request, amount = 1): number | null {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) return null;
      const record = resolveAuthenticatedUserRecord(payload);
      if (!record || record.status === 'suspended') return null;
      const step = Math.max(1, Math.min(5, Math.round(Number(amount) || 1)));
      record.totalCvGenerated = (record.totalCvGenerated || 0) + step;
      record.updatedAt = new Date().toISOString();
      syncDuplicateBackendUsers(record);
      persistAuthStore();
      return sanitizeUser(record).totalCvGenerated;
    } catch {
      return null;
    }
  }

  function resolveAuthenticatedUserRecord(payload: SessionTokenPayload): BackendUserRecord | undefined {
    const existing =
      authStore.users[payload.uid] ||
      (payload.email ? findBackendUserByEmail(payload.email) : undefined);
    const tokenIat = typeof payload.iat === 'number' ? payload.iat : 0;
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    const isRootEmail = Boolean(cleanEmail && ADMIN_EMAILS_BACKEND.has(cleanEmail));
    const tokenIsAdmin = payload.role === 'admin' || isRootEmail;
    const tokenValidPlan: 'free' | 'pro' | 'executive' | undefined =
      payload.plan && ['free', 'pro', 'executive'].includes(payload.plan)
        ? payload.plan
        : undefined;

    if (existing) {
      const existingUpdatedMs = Date.parse(existing.updatedAt || '') || 0;
      const lastKnownIat = existing.lastTokenIat || 0;
      // If this request carries a verified JWT minted more recently than this Lambda's cached record,
      // sync role/plan/credits so multi-instance warm Lambdas never serve stale permissions.
      if (tokenIat > 0 && tokenIat > Math.max(lastKnownIat, existingUpdatedMs)) {
        let changed = false;
        if (tokenValidPlan && existing.plan !== tokenValidPlan) {
          existing.plan = tokenValidPlan;
          changed = true;
        }
        const resolvedRole: 'admin' | 'user' = tokenIsAdmin ? 'admin' : 'user';
        if (existing.role !== resolvedRole) {
          existing.role = resolvedRole;
          changed = true;
        }
        if (typeof payload.creditsRemaining === 'number' && Number.isFinite(payload.creditsRemaining)) {
          existing.creditsRemaining = payload.creditsRemaining;
          changed = true;
        } else if (changed && (existing.role === 'admin' || existing.plan !== 'free')) {
          existing.creditsRemaining = Math.max(
            existing.creditsRemaining || 0,
            existing.plan === 'executive' || existing.role === 'admin' ? 9999 : 100
          );
        }
        if (typeof payload.subscriptionExpiresAt === 'string') {
          existing.subscriptionExpiresAt = payload.subscriptionExpiresAt;
        } else if (tokenValidPlan === 'free' && payload.stripeStatus === 'canceled') {
          existing.subscriptionExpiresAt = undefined;
        }
        if (
          typeof payload.stripeStatus === 'string' &&
          ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(payload.stripeStatus)
        ) {
          existing.stripeStatus = payload.stripeStatus as BackendUserRecord['stripeStatus'];
        }
        if (typeof payload.planUpdatedAt === 'number' && Number.isFinite(payload.planUpdatedAt)) {
          existing.planUpdatedAt = Math.max(existing.planUpdatedAt || 0, payload.planUpdatedAt);
        }
        if (payload.name && payload.name.trim() && existing.name !== payload.name.trim()) {
          existing.name = payload.name.trim().slice(0, 120);
        }
        existing.lastTokenIat = tokenIat;
        if (changed) {
          existing.updatedAt = new Date(tokenIat).toISOString();
          syncDuplicateBackendUsers(existing);
          persistAuthStore();
        }
      } else if (isRootEmail && existing.role !== 'admin') {
        existing.role = 'admin';
      }
      return existing;
    }
    if (!isVercelEnv) return undefined;

    const validPlan: 'free' | 'pro' | 'executive' =
      tokenValidPlan || (tokenIsAdmin ? 'executive' : 'free');
    const nowIso = new Date().toISOString();
    const hydrated: BackendUserRecord = {
      id: payload.uid,
      name: String(payload.name || cleanEmail.split('@')[0] || 'Utilizador').trim().slice(0, 120),
      email: cleanEmail,
      role: tokenIsAdmin ? 'admin' : 'user',
      status: 'active',
      plan: validPlan,
      creditsRemaining:
        typeof payload.creditsRemaining === 'number' && Number.isFinite(payload.creditsRemaining)
          ? payload.creditsRemaining
          : tokenIsAdmin || validPlan !== 'free'
          ? 9999
          : getFreePlanDefaultCredits(),
      creditsUsed: 0,
      totalCvGenerated: 0,
      billingCycle: 'monthly',
      ...(typeof payload.subscriptionExpiresAt === 'string'
        ? { subscriptionExpiresAt: payload.subscriptionExpiresAt }
        : {}),
      ...(typeof payload.stripeStatus === 'string' &&
      ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(payload.stripeStatus)
        ? { stripeStatus: payload.stripeStatus as BackendUserRecord['stripeStatus'] }
        : {}),
      ...(typeof payload.planUpdatedAt === 'number' ? { planUpdatedAt: payload.planUpdatedAt } : {}),
      authProviders: ['password'],
      lastTokenIat: tokenIat || Date.now(),
      createdAt: nowIso,
      updatedAt: nowIso
    };
    authStore.users[payload.uid] = hydrated;
    persistAuthStore();
    return hydrated;
  }

  // Bounded per-IP rate limiter for auth endpoints
  const authRateLimit = new Map<string, { count: number; resetAt: number }>();
  function checkAuthRateLimit(req: express.Request, maxRequests = 30, windowMs = 60_000): boolean {
    const ip = getClientIp(req);
    const now = Date.now();
    if (authRateLimit.size > 5000) {
      for (const [k, v] of authRateLimit.entries()) {
        if (now > v.resetAt) authRateLimit.delete(k);
      }
      if (authRateLimit.size > 5000) authRateLimit.clear();
    }
    const cur = authRateLimit.get(ip);
    if (!cur || now > cur.resetAt) {
      authRateLimit.set(ip, { count: 1, resetAt: now + windowMs });
      return true;
    }
    cur.count += 1;
    return cur.count <= maxRequests;
  }

  // Per-account brute-force lockout protection on password login (mitigates distributed credential stuffing)
  const loginFailuresByEmail = new Map<string, { count: number; windowStart: number; lockedUntil: number }>();
  function isEmailLoginLocked(email: string): { locked: boolean; retryAfterSec: number } {
    const now = Date.now();
    const entry = loginFailuresByEmail.get(email);
    if (!entry) return { locked: false, retryAfterSec: 0 };
    if (entry.lockedUntil > now) {
      return { locked: true, retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)) };
    }
    if (now - entry.windowStart > 10 * 60_000) {
      loginFailuresByEmail.delete(email);
    }
    return { locked: false, retryAfterSec: 0 };
  }
  function recordFailedEmailLogin(email: string) {
    const now = Date.now();
    if (loginFailuresByEmail.size > 5000) {
      for (const [k, v] of loginFailuresByEmail.entries()) {
        if (now > v.lockedUntil && now - v.windowStart > 10 * 60_000) loginFailuresByEmail.delete(k);
      }
      if (loginFailuresByEmail.size > 5000) loginFailuresByEmail.clear();
    }
    const cur = loginFailuresByEmail.get(email);
    if (!cur || now - cur.windowStart > 10 * 60_000) {
      loginFailuresByEmail.set(email, { count: 1, windowStart: now, lockedUntil: 0 });
      return;
    }
    cur.count += 1;
    if (cur.count >= 8) {
      cur.lockedUntil = now + 5 * 60_000;
    }
  }
  function clearFailedEmailLogin(email: string) {
    loginFailuresByEmail.delete(email);
  }

  // -------------------------------------------------------------
  // ANTI-BOT REGISTRATION SHIELD (CAPTCHA + HONEYPOT + TIMING + DISPOSABLE EMAIL + STRICT RATE LIMIT)
  // -------------------------------------------------------------
  const checkSignupChallengeRateLimit = createRateLimiter(25, 60_000);
  const checkSignupAttemptLimit = createRateLimiter(12, 15 * 60_000);
  const checkSignupSuccessLimit = createRateLimiter(5, 60 * 60_000);

  interface SignupChallengeEntry {
    id: string;
    expectedAnswer: string;
    issuedAt: number;
    expiresAt: number;
    attempts: number;
  }
  const activeSignupChallenges = new Map<string, SignupChallengeEntry>();

  const DISPOSABLE_EMAIL_DOMAINS = new Set([
    'mailinator.com',
    'tempmail.com',
    'temp-mail.org',
    'temp-mail.io',
    '10minutemail.com',
    '10minutemail.net',
    'guerrillamail.com',
    'guerrillamail.info',
    'guerrillamail.org',
    'guerrillamail.net',
    'guerrillamailblock.com',
    'sharklasers.com',
    'grr.la',
    'yopmail.com',
    'yopmail.fr',
    'yopmail.net',
    'trashmail.com',
    'trashmail.net',
    'getnada.com',
    'nada.email',
    'dispostable.com',
    'maildrop.cc',
    'mohmal.com',
    'fakeinbox.com',
    'throwawaymail.com',
    'mailnesia.com',
    'mintemail.com',
    'mytemp.email',
    'emailondeck.com',
    'burnermail.io',
    'tempail.com',
    'tempr.email',
    'mailcatch.com',
    'moakt.com',
    'inboxbear.com',
    'spamgourmet.com',
    'spambog.com',
    'crazymailing.com',
    'dropmail.me',
    'harakirimail.com',
    'mail-temporaire.fr',
    'tmpmail.org',
    'tmpmail.net',
    'tempinbox.com',
    'trash-mail.com',
    'jetable.org',
    'wegwerfmail.de'
  ]);

  function isAutomatedBotUserAgent(req: express.Request): boolean {
    const ua = String(req.headers['user-agent'] || '').trim().toLowerCase();
    if (!ua || ua.length < 8) return true;
    return /(curl\/|wget\/|python-requests|python-urllib|aiohttp|httpx|scrapy|go-http-client|java\/|axios\/|node-fetch|undici|postmanruntime|insomnia\/|headlesschrome|phantomjs|selenium|playwright|puppeteer|mechanize|nikto|sqlmap|zgrab)/i.test(
      ua
    );
  }

  const consumedChallengeIds = new Set<string>();

  function hashChallengeAnswer(challengeId: string, answer: string): string {
    return crypto
      .createHmac('sha256', AUTH_TOKEN_SECRET)
      .update(`${challengeId}:${answer.trim()}`)
      .digest('base64url');
  }

  function signChallengeToken(challengeId: string, issuedAt: number, expectedAnswer: string): string {
    const ansHash = hashChallengeAnswer(challengeId, expectedAnswer);
    const payload = `${challengeId}.${issuedAt}.${ansHash}`;
    const sig = crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyChallengeToken(
    token: string,
    expectedChallengeId: string
  ): { issuedAt: number; ansHash: string } | null {
    try {
      const parts = String(token || '').split('.');
      if (parts.length !== 4) return null;
      const [cid, issuedRaw, ansHash, providedSig] = parts;
      if (cid !== expectedChallengeId) return null;
      const issuedAt = Number(issuedRaw);
      if (!Number.isFinite(issuedAt) || issuedAt <= 0 || Date.now() - issuedAt > 10 * 60_000) {
        return null;
      }
      const expectedSig = crypto
        .createHmac('sha256', AUTH_TOKEN_SECRET)
        .update(`${cid}.${issuedRaw}.${ansHash}`)
        .digest('base64url');
      const a = Buffer.from(providedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      return { issuedAt, ansHash };
    } catch {
      return null;
    }
  }

  function buildMathCaptchaSvg(chars: string[]): string {
    const width = 188;
    const height = 52;
    const lineColors = ['#cbd5e1', '#94a3b8', '#e2e8f0'];
    const textColors = ['#0f172a', '#1e293b', '#334155', '#92400e'];

    let noiseLines = '';
    for (let i = 0; i < 5; i += 1) {
      const x1 = crypto.randomInt(0, 40);
      const y1 = crypto.randomInt(5, height - 5);
      const cx = crypto.randomInt(50, 140);
      const cy = crypto.randomInt(2, height - 2);
      const x2 = crypto.randomInt(width - 40, width);
      const y2 = crypto.randomInt(5, height - 5);
      const color = lineColors[i % lineColors.length];
      noiseLines += `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="1.35" opacity="0.85"/>`;
    }

    let noiseDots = '';
    for (let i = 0; i < 16; i += 1) {
      const cx = crypto.randomInt(6, width - 6);
      const cy = crypto.randomInt(4, height - 4);
      const r = (crypto.randomInt(10, 22) / 10).toFixed(1);
      noiseDots += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#94a3b8" opacity="0.45"/>`;
    }

    const totalChars = chars.length;
    const step = (width - 28) / Math.max(1, totalChars);
    let glyphSvg = '';
    chars.forEach((ch, idx) => {
      const x = Math.round(16 + idx * step + crypto.randomInt(-2, 3));
      const y = Math.round(33 + crypto.randomInt(-5, 5));
      const rot = crypto.randomInt(-11, 12);
      const color = textColors[crypto.randomInt(0, textColors.length)];
      const safeChar = ch.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      glyphSvg += `<text x="${x}" y="${y}" fill="${color}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" font-weight="800" transform="rotate(${rot} ${x} ${y})">${safeChar}</text>`;
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="8" fill="#f8fafc"/>
  <path d="M0 17 H${width} M0 35 H${width} M47 0 V${height} M94 0 V${height} M141 0 V${height}" stroke="#e2e8f0" stroke-width="0.7" opacity="0.6"/>
  ${noiseLines}
  ${noiseDots}
  ${glyphSvg}
</svg>`;
  }

  app.get('/api/auth/signup-challenge', (req, res) => {
    if (!checkSignupChallengeRateLimit(req)) {
      return res.status(429).json({
        error: 'Demasiados pedidos de verificação. Aguarde um momento.'
      });
    }

    const now = Date.now();
    if (activeSignupChallenges.size > 4500) {
      for (const [k, v] of activeSignupChallenges.entries()) {
        if (now > v.expiresAt) activeSignupChallenges.delete(k);
      }
      if (activeSignupChallenges.size > 4500) activeSignupChallenges.clear();
    }

    const a = crypto.randomInt(2, 19);
    const b = crypto.randomInt(1, 15);
    const answer = a + b;

    const chars = [...String(a), '+', ...String(b), '=', '?'];
    const svgMarkup = buildMathCaptchaSvg(chars);
    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf8').toString('base64')}`;

    const challengeId = crypto.randomBytes(12).toString('hex');
    const issuedAt = now;
    const ttlMs = 10 * 60_000;

    activeSignupChallenges.set(challengeId, {
      id: challengeId,
      expectedAnswer: String(answer),
      issuedAt,
      expiresAt: issuedAt + ttlMs,
      attempts: 0
    });

    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    const botProtectionEnabled = gov.enableBotProtection !== false;

    return res.json({
      challengeId,
      challengeToken: signChallengeToken(challengeId, issuedAt, String(answer)),
      imageUrl: svgDataUrl,
      minWaitMs: 2000,
      expiresInSeconds: 600,
      botProtectionEnabled
    });
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
      if (gov.allowNewRegistrations === false) {
        return res.status(403).json({
          code: 'auth/registrations-paused',
          error: 'Novos registos estão temporariamente pausados pelo administrador.'
        });
      }

      if (!checkAuthRateLimit(req, 15, 60_000) || !checkSignupAttemptLimit(req)) {
        appendServerAuditLog(req, {
          actorRole: 'anonymous',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/auth/register',
          details: 'Registo bloqueado por excesso de tentativas consecutivas (proteção anti-robôs).',
          metadata: { httpStatus: 429, botReason: 'rate_limit' }
        });
        return res.status(429).json({
          code: 'auth/too-many-requests',
          error: 'Demasiadas tentativas consecutivas. Aguarde alguns minutos antes de tentar novamente.'
        });
      }

      const botProtectionEnabled = gov.enableBotProtection !== false;
      const {
        name,
        email,
        password,
        targetRole,
        rememberMe = true,
        language,
        challengeId,
        challengeToken,
        challengeAnswer
      } = req.body || {};

      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim();
      const cleanPassword = String(password || '');

      if (botProtectionEnabled) {
        // 1. Block known headless/script HTTP user-agents
        if (isAutomatedBotUserAgent(req)) {
          appendServerAuditLog(req, {
            actorEmail: cleanEmail || 'bot@unknown',
            actorRole: 'anonymous',
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'warning',
            status: 'blocked',
            targetResource: '/api/auth/register',
            details: 'Tentativa de registo automatizado bloqueada (cliente HTTP/robô detetado).',
            metadata: { httpStatus: 403, botReason: 'automated_user_agent' }
          });
          return res.status(403).json({
            code: 'auth/bot-detected',
            error: 'Registo bloqueado pela proteção anti-robôs. Utilize um navegador padrão.'
          });
        }

        // 2. Reject spam links inside name field
        if (!cleanName || cleanName.length > 100 || /(https?:\/\/|www\.|<script)/i.test(cleanName)) {
          return res.status(400).json({
            code: 'auth/invalid-name',
            error: 'Insira um nome válido sem URLs ou caracteres inválidos.'
          });
        }

        // 3. Server-signed single-use Addition CAPTCHA + human minimum timing check (stateless-capable for serverless)
        const cid = String(challengeId || '').trim();
        const ctok = String(challengeToken || '').trim();
        const cans = String(challengeAnswer ?? '').trim();

        const verifiedChallenge = cid && ctok ? verifyChallengeToken(ctok, cid) : null;
        if (!verifiedChallenge || consumedChallengeIds.has(cid)) {
          appendServerAuditLog(req, {
            actorEmail: cleanEmail || 'bot@no-token',
            actorRole: 'anonymous',
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'warning',
            status: 'blocked',
            targetResource: '/api/auth/register',
            details: 'Tentativa de registo bloqueada: desafio de verificação humana ausente, expirado ou inválido.',
            metadata: { httpStatus: 400, botReason: 'missing_or_invalid_captcha_token' }
          });
          return res.status(400).json({
            code: 'auth/captcha-expired',
            error: 'Complete a soma de verificação humana antes de criar a conta.'
          });
        }

        const entry = activeSignupChallenges.get(cid);
        if (entry && Date.now() > entry.expiresAt) {
          activeSignupChallenges.delete(cid);
          return res.status(400).json({
            code: 'auth/captcha-expired',
            error: 'O código de verificação expirou. Resolva a nova soma exibida.'
          });
        }

        const issuedTimestamp = entry ? entry.issuedAt : verifiedChallenge.issuedAt;
        if (Date.now() - issuedTimestamp < 800) {
          activeSignupChallenges.delete(cid);
          consumedChallengeIds.add(cid);
          appendServerAuditLog(req, {
            actorEmail: cleanEmail || 'bot@fast-submit',
            actorRole: 'anonymous',
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'warning',
            status: 'blocked',
            targetResource: '/api/auth/register',
            details: 'Submissão suspeita bloqueada por preenchimento instantâneo (< 0.8s).',
            metadata: { httpStatus: 403, botReason: 'submitted_too_fast' }
          });
          return res.status(403).json({
            code: 'auth/bot-detected',
            error: 'Submissão demasiado rápida detetada pela proteção anti-robôs. Tente novamente.'
          });
        }

        const submittedHash = cans ? hashChallengeAnswer(cid, cans) : '';
        const answerMatches =
          Boolean(cans) &&
          (entry
            ? cans === entry.expectedAnswer
            : submittedHash.length === verifiedChallenge.ansHash.length &&
              crypto.timingSafeEqual(Buffer.from(submittedHash), Buffer.from(verifiedChallenge.ansHash)));

        if (!answerMatches) {
          if (entry) {
            entry.attempts += 1;
            if (entry.attempts >= 2) {
              activeSignupChallenges.delete(cid);
              consumedChallengeIds.add(cid);
              return res.status(400).json({
                code: 'auth/captcha-expired',
                error: 'Resposta incorreta na verificação. Foi gerada uma nova soma.'
              });
            }
          }
          return res.status(400).json({
            code: 'auth/captcha-invalid',
            error: 'Resposta incorreta. Confira a soma na imagem e tente novamente.'
          });
        }

        // Single-use: consume challenge immediately
        activeSignupChallenges.delete(cid);
        if (consumedChallengeIds.size > 5000) consumedChallengeIds.clear();
        consumedChallengeIds.add(cid);
      }

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          code: 'auth/invalid-email',
          error: 'O formato do endereço de e-mail não é válido.'
        });
      }

      if (botProtectionEnabled) {
        const emailDomain = cleanEmail.split('@')[1] || '';
        if (DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)) {
          appendServerAuditLog(req, {
            actorEmail: cleanEmail,
            actorRole: 'anonymous',
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'warning',
            status: 'blocked',
            targetResource: '/api/auth/register',
            details: `Registo bloqueado: domínio de e-mail temporário/descartável (${emailDomain}).`,
            metadata: { httpStatus: 400, botReason: 'disposable_email' }
          });
          return res.status(400).json({
            code: 'auth/disposable-email',
            error: 'Não é permitido criar conta com e-mail temporário/descartável. Utilize um e-mail permanente (Gmail, Outlook ou corporativo).'
          });
        }
      }

      if (!cleanPassword || cleanPassword.length < 6) {
        return res.status(400).json({
          code: 'auth/weak-password',
          error: 'A palavra-passe deve conter pelo menos 6 caracteres.'
        });
      }

      const existing = findBackendUserByEmail(cleanEmail);
      if (existing) {
        return res.status(409).json({
          code: 'auth/email-already-in-use',
          error: 'Este endereço de e-mail já está associado a uma conta existente. Tente iniciar sessão.'
        });
      }

      if (!checkSignupSuccessLimit(req)) {
        appendServerAuditLog(req, {
          actorEmail: cleanEmail,
          actorRole: 'anonymous',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/auth/register',
          details: 'Limite horário de criação de novas contas por IP excedido.',
          metadata: { httpStatus: 429, botReason: 'hourly_signup_cap' }
        });
        return res.status(429).json({
          code: 'auth/too-many-requests',
          error: 'Limite temporário de novas contas atingido nesta rede. Tente novamente mais tarde.'
        });
      }

      const isAdmin = ADMIN_EMAILS_BACKEND.has(cleanEmail);
      const uid = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const { hash, salt } = hashPassword(cleanPassword);
      const nowIso = new Date().toISOString();

      const newUser: BackendUserRecord = {
        id: uid,
        name: cleanName || cleanEmail.split('@')[0] || 'Novo Assinante',
        email: cleanEmail,
        passwordHash: hash,
        passwordSalt: salt,
        role: isAdmin ? 'admin' : 'user',
        status: 'active',
        plan: isAdmin ? 'executive' : 'free',
        targetRole: targetRole ? String(targetRole).trim() : 'Profissional Executivo',
        creditsRemaining: isAdmin ? 9999 : getFreePlanDefaultCredits(),
        creditsUsed: 0,
        totalCvGenerated: 0,
        billingCycle: isAdmin ? 'yearly' : 'monthly',
        authProviders: ['password'],
        preferredLanguage: resolveEmailLang(language, req),
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso
      };

      authStore.users[uid] = newUser;
      persistAuthStore();
      void sendWelcomeEmail(newUser, req, language);

      appendServerAuditLog(req, {
        actorUserId: newUser.id,
        actorEmail: newUser.email,
        actorRole: newUser.role,
        action: 'account_registered',
        category: 'profile',
        severity: 'info',
        status: 'success',
        targetResource: `users/${newUser.id}`,
        details: 'Nova conta criada via formulário de registo (e-mail e palavra-passe).'
      });

      const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      const issuedAt = Date.now();
      newUser.lastTokenIat = issuedAt;
      const token = signSessionToken({
        uid: newUser.id,
        email: newUser.email,
        role: newUser.role,
        name: newUser.name,
        plan: newUser.plan,
        creditsRemaining: newUser.creditsRemaining,
        subscriptionExpiresAt: newUser.subscriptionExpiresAt,
        stripeStatus: newUser.stripeStatus,
        planUpdatedAt: newUser.planUpdatedAt,
        iat: issuedAt,
        exp: issuedAt + ttlMs
      });

      setSessionCookie(req, res, token, Boolean(rememberMe));

      return res.status(201).json({
        success: true,
        user: sanitizeUser(newUser),
        token
      });
    } catch (err: any) {
      console.error('Erro em /api/auth/register:', err);
      return res.status(500).json({ error: 'Falha ao registar conta no servidor.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      if (!checkAuthRateLimit(req, 30, 60_000)) {
        return res.status(429).json({
          code: 'auth/too-many-requests',
          error: 'Demasiadas tentativas consecutivas. Aguarde um minuto antes de tentar novamente.'
        });
      }

      const { email, password, rememberMe = true } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '');

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          code: 'auth/invalid-email',
          error: 'O formato do endereço de e-mail não é válido.'
        });
      }

      if (!cleanPassword) {
        return res.status(400).json({
          code: 'auth/missing-password',
          error: 'Por favor, insira a sua palavra-passe.'
        });
      }

      const emailLock = isEmailLoginLocked(cleanEmail);
      if (emailLock.locked) {
        appendServerAuditLog(req, {
          actorEmail: cleanEmail,
          actorRole: 'anonymous',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/auth/login',
          details: `Bloqueio temporário anti-força bruta acionado para ${cleanEmail}.`,
          metadata: { httpStatus: 429, retryAfterSec: emailLock.retryAfterSec }
        });
        return res.status(429).json({
          code: 'auth/too-many-requests',
          error: 'Demasiadas tentativas falhadas para esta conta. Aguarde alguns minutos antes de tentar novamente.'
        });
      }

      const userRecord = findBackendUserByEmail(cleanEmail);
      if (!userRecord || !userRecord.passwordHash || !userRecord.passwordSalt) {
        recordFailedEmailLogin(cleanEmail);
        appendServerAuditLog(req, {
          actorEmail: cleanEmail,
          actorRole: 'anonymous',
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/auth/login',
          details: 'Tentativa de início de sessão com conta inexistente ou sem credenciais de palavra-passe.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({
          code: 'auth/invalid-credential',
          error: 'Credenciais inválidas. Verifique o seu e-mail e palavra-passe.'
        });
      }

      const isValid = verifyPasswordHash(cleanPassword, userRecord.passwordHash, userRecord.passwordSalt);
      if (!isValid) {
        recordFailedEmailLogin(cleanEmail);
        appendServerAuditLog(req, {
          actorUserId: userRecord.id,
          actorEmail: userRecord.email,
          actorRole: userRecord.role,
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/auth/login',
          details: 'Palavra-passe incorreta durante tentativa de início de sessão.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({
          code: 'auth/invalid-credential',
          error: 'Credenciais inválidas. Verifique o seu e-mail e palavra-passe.'
        });
      }
      clearFailedEmailLogin(cleanEmail);

      if (userRecord.status === 'suspended') {
        appendServerAuditLog(req, {
          actorUserId: userRecord.id,
          actorEmail: userRecord.email,
          actorRole: userRecord.role,
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: '/api/auth/login',
          details: 'Tentativa de acesso bloqueada: conta suspensa pela administração.',
          metadata: { httpStatus: 403 }
        });
        return res.status(403).json({
          code: 'auth/user-disabled',
          error: 'Esta conta foi suspensa pela administração. Contacte o suporte.'
        });
      }

      const isAdmin = ADMIN_EMAILS_BACKEND.has(cleanEmail);
      if (isAdmin && userRecord.role !== 'admin') {
        userRecord.role = 'admin';
      }
      applySyncSubscriptionExpiration(userRecord);
      userRecord.lastLoginAt = new Date().toISOString();
      userRecord.updatedAt = userRecord.lastLoginAt;
      persistAuthStore();

      appendServerAuditLog(req, {
        actorUserId: userRecord.id,
        actorEmail: userRecord.email,
        actorRole: userRecord.role,
        action: 'account_login',
        category: 'profile',
        severity: 'info',
        status: 'success',
        targetResource: `users/${userRecord.id}`,
        details: 'Sessão iniciada por e-mail e palavra-passe.'
      });

      const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      const issuedAt = Date.now();
      userRecord.lastTokenIat = issuedAt;
      const token = signSessionToken({
        uid: userRecord.id,
        email: userRecord.email,
        role: userRecord.role,
        name: userRecord.name,
        plan: userRecord.plan,
        creditsRemaining: userRecord.creditsRemaining,
        subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
        stripeStatus: userRecord.stripeStatus,
        planUpdatedAt: userRecord.planUpdatedAt,
        iat: issuedAt,
        exp: issuedAt + ttlMs
      });

      setSessionCookie(req, res, token, Boolean(rememberMe));

      return res.json({
        success: true,
        user: sanitizeUser(userRecord),
        token
      });
    } catch (err: any) {
      console.error('Erro em /api/auth/login:', err);
      return res.status(500).json({ error: 'Falha ao iniciar sessão no servidor.' });
    }
  });

  app.post('/api/auth/sync-firebase', async (req, res) => {
    try {
      if (!checkAuthRateLimit(req, 40, 60_000)) {
        return res.status(429).json({ error: 'Demasiados pedidos de autenticação. Aguarde um minuto.' });
      }

      const {
        idToken: bodyIdToken,
        name,
        avatarUrl,
        provider = 'google',
        targetRole,
        rememberMe = true,
        language,
        isNewUser = false
      } = req.body || {};

      const headerToken = extractTokenFromRequest(req);
      const rawFirebaseToken =
        typeof bodyIdToken === 'string' && bodyIdToken.trim()
          ? bodyIdToken.trim()
          : headerToken && headerToken.split('.').length === 3
          ? headerToken
          : '';

      if (!rawFirebaseToken) {
        return res.status(401).json({ error: 'Token de identidade Firebase obrigatório.' });
      }

      const verified = await verifyFirebaseIdToken(rawFirebaseToken);
      if (!verified) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'critical',
          status: 'blocked',
          targetResource: '/api/auth/sync-firebase',
          details: 'Token de identidade Firebase inválido, expirado ou adulterado rejeitado na verificação RS256.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Token Firebase inválido, adulterado ou expirado.' });
      }

      const cleanUid = verified.sub;
      const cleanEmail = verified.email;
      const isVerifiedAdmin = verified.email_verified && ADMIN_EMAILS_BACKEND.has(cleanEmail);
      const nowIso = new Date().toISOString();

      // Check optional existing backend session JWT (e.g. from x-session-token or cookie)
      const sessionHeaderRaw = String(req.headers['x-session-token'] || '').trim();
      const cookies = parseCookies(req.headers.cookie);
      const rawSessionCandidate =
        sessionHeaderRaw ||
        (headerToken && headerToken !== rawFirebaseToken ? headerToken : '') ||
        cookies['ce_session'] ||
        '';
      const parsedSession = rawSessionCandidate ? verifySessionToken(rawSessionCandidate) : null;
      const validSessionPayload =
        parsedSession &&
        (parsedSession.uid === cleanUid ||
          (verified.email_verified && parsedSession.email.toLowerCase() === cleanEmail))
          ? parsedSession
          : null;

      // Fetch authoritative user record from Firestore (obeying firestore.rules via user's ID token)
      const firestoreResult = await fetchFirestoreUserDocDetailed(cleanUid, rawFirebaseToken);
      const firestoreUser = firestoreResult.data;
      const fsWelcomeSentAt =
        typeof firestoreUser?.welcomeEmailSentAt === 'string' && firestoreUser.welcomeEmailSentAt.trim()
          ? firestoreUser.welcomeEmailSentAt.trim()
          : undefined;
      const fsUpdatedMs = firestoreUser
        ? Date.parse(String(firestoreUser.updatedAt || firestoreUser.createdAt || '')) || 0
        : 0;

      // Prevent account takeover via unverified email: only lookup by email if email_verified is true
      let record =
        authStore.users[cleanUid] ||
        (verified.email_verified ? findBackendUserByEmail(cleanEmail) : undefined);

      const fsPlan =
        firestoreUser?.plan && ['free', 'pro', 'executive'].includes(firestoreUser.plan)
          ? (firestoreUser.plan as 'free' | 'pro' | 'executive')
          : undefined;
      const fsRole =
        firestoreUser?.role && ['admin', 'user'].includes(firestoreUser.role)
          ? (firestoreUser.role as 'admin' | 'user')
          : undefined;
      const fsStatus =
        firestoreUser?.status && ['active', 'suspended'].includes(firestoreUser.status)
          ? (firestoreUser.status as 'active' | 'suspended')
          : undefined;
      const fsCredits =
        typeof firestoreUser?.creditsRemaining === 'number' && Number.isFinite(firestoreUser.creditsRemaining)
          ? firestoreUser.creditsRemaining
          : undefined;

      // Determine whether a verified backend paid checkout / self-downgrade is newer than Firestore
      const recordPlanMs = record?.planUpdatedAt || 0;
      const sessionPlanMs = validSessionPayload?.planUpdatedAt || 0;
      const backendPlanMs = Math.max(recordPlanMs, sessionPlanMs);
      const useSessionPlan = Boolean(
        validSessionPayload && sessionPlanMs > recordPlanMs && validSessionPayload.plan
      );
      const candidatePlan = useSessionPlan ? validSessionPayload?.plan : record?.plan;
      const candidateStripeStatus = useSessionPlan
        ? validSessionPayload?.stripeStatus
        : record?.stripeStatus;
      const candidateCredits = useSessionPlan
        ? validSessionPayload?.creditsRemaining
        : record?.creditsRemaining;
      const candidateExpires = useSessionPlan
        ? validSessionPayload?.subscriptionExpiresAt
        : record?.subscriptionExpiresAt;
      const backendPlanIsNewer = Boolean(
        backendPlanMs > fsUpdatedMs &&
          candidatePlan &&
          ((candidatePlan !== 'free' && candidateStripeStatus === 'active') ||
            (candidatePlan === 'free' && candidateStripeStatus === 'canceled'))
      );

      if (!record) {
        const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
        if (gov.allowNewRegistrations === false && !isVerifiedAdmin && !firestoreUser) {
          return res.status(403).json({
            code: 'auth/registrations-paused',
            error: 'Novos registos estão temporariamente pausados pelo administrador.'
          });
        }
        const resolvedRole: 'admin' | 'user' = isVerifiedAdmin ? 'admin' : fsRole || 'user';
        const resolvedPlan: 'free' | 'pro' | 'executive' = isVerifiedAdmin
          ? 'executive'
          : backendPlanIsNewer && candidatePlan
          ? candidatePlan
          : fsPlan || 'free';
        const resolvedCredits =
          backendPlanIsNewer && typeof candidateCredits === 'number'
            ? candidateCredits
            : fsCredits !== undefined
            ? fsCredits
            : isVerifiedAdmin || resolvedPlan === 'executive'
            ? 9999
            : resolvedPlan === 'pro'
            ? 100
            : getFreePlanDefaultCredits();

        record = {
          id: cleanUid,
          name: String(firestoreUser?.name || name || verified.name || cleanEmail.split('@')[0] || 'Utilizador').trim().slice(0, 120),
          email: cleanEmail,
          role: resolvedRole,
          status: fsStatus || 'active',
          plan: resolvedPlan,
          targetRole:
            typeof firestoreUser?.targetRole === 'string' && firestoreUser.targetRole.trim()
              ? firestoreUser.targetRole.trim().slice(0, 150)
              : typeof targetRole === 'string' && targetRole.trim()
              ? targetRole.trim().slice(0, 150)
              : 'Profissional Executivo',
          phone: typeof firestoreUser?.phone === 'string' ? firestoreUser.phone.slice(0, 50) : undefined,
          company: typeof firestoreUser?.company === 'string' ? firestoreUser.company.slice(0, 120) : undefined,
          avatarUrl: typeof avatarUrl === 'string' && avatarUrl.startsWith('https://')
            ? avatarUrl.slice(0, 500)
            : typeof firestoreUser?.avatarUrl === 'string' && firestoreUser.avatarUrl.startsWith('https://')
            ? firestoreUser.avatarUrl.slice(0, 500)
            : verified.picture || undefined,
          creditsRemaining: resolvedCredits,
          creditsUsed: typeof firestoreUser?.creditsUsed === 'number' ? firestoreUser.creditsUsed : 0,
          totalCvGenerated: typeof firestoreUser?.totalCvGenerated === 'number' ? firestoreUser.totalCvGenerated : 0,
          billingCycle:
            firestoreUser?.billingCycle && ['monthly', 'quarterly', 'semiannual', 'yearly'].includes(firestoreUser.billingCycle)
              ? firestoreUser.billingCycle
              : isVerifiedAdmin
              ? 'yearly'
              : 'monthly',
          subscriptionExpiresAt: backendPlanIsNewer
            ? candidateExpires
            : typeof firestoreUser?.subscriptionExpiresAt === 'string'
            ? firestoreUser.subscriptionExpiresAt
            : undefined,
          stripeCustomerId: typeof firestoreUser?.stripeCustomerId === 'string' ? firestoreUser.stripeCustomerId : undefined,
          stripeSubscriptionId: typeof firestoreUser?.stripeSubscriptionId === 'string' ? firestoreUser.stripeSubscriptionId : undefined,
          stripeStatus: backendPlanIsNewer
            ? (candidateStripeStatus as BackendUserRecord['stripeStatus'])
            : typeof firestoreUser?.stripeStatus === 'string' &&
              ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(firestoreUser.stripeStatus)
            ? (firestoreUser.stripeStatus as BackendUserRecord['stripeStatus'])
            : undefined,
          ...(backendPlanMs > 0 ? { planUpdatedAt: backendPlanMs } : {}),
          notes: typeof firestoreUser?.notes === 'string' ? firestoreUser.notes : undefined,
          authProviders: [
            verified.firebase?.sign_in_provider === 'password' || provider === 'password' ? 'password' : 'google'
          ],
          firebaseUid: cleanUid,
          preferredLanguage: resolveEmailLang(language, req),
          ...(fsWelcomeSentAt ? { welcomeEmailSentAt: fsWelcomeSentAt } : {}),
          createdAt: typeof firestoreUser?.createdAt === 'string' ? firestoreUser.createdAt : nowIso,
          updatedAt: nowIso,
          lastLoginAt: nowIso
        };
        if (fsWelcomeSentAt) {
          getWelcomeEmailKeys(record, cleanUid).forEach((k) => welcomeEmailDispatchedKeys.add(k));
        }
        authStore.users[record.id] = record;
        const fsCreatedMs = firestoreUser ? Date.parse(String(firestoreUser.createdAt || '')) || 0 : 0;
        const isJustCreatedFsDoc =
          firestoreResult.status === 'found' &&
          fsCreatedMs > 0 &&
          Math.abs(Date.now() - fsCreatedMs) < 5 * 60 * 1000;
        const isBrandNewRegistration =
          isNewUser === true &&
          !record.welcomeEmailSentAt &&
          !fsWelcomeSentAt &&
          (firestoreResult.status === 'not_found' || isJustCreatedFsDoc);
        appendServerAuditLog(req, {
          actorUserId: record.id,
          actorEmail: record.email,
          actorRole: record.role,
          action: isBrandNewRegistration ? 'account_registered' : 'account_login',
          category: 'profile',
          severity: 'info',
          status: 'success',
          targetResource: `users/${record.id}`,
          details: isBrandNewRegistration
            ? `Nova conta registada via autenticação federada (${record.authProviders.join(', ')}).`
            : `Sessão restaurada/autenticada com token RS256 (${record.authProviders.join(', ')}).`,
          metadata: { provider: record.authProviders[0] || 'google' }
        });
        if (isBrandNewRegistration) {
          void sendWelcomeEmail(record, req, language, {
            firebaseIdToken: rawFirebaseToken,
            firebaseUid: cleanUid
          });
        }
      } else {
        if (fsStatus === 'suspended' || (!firestoreUser && record.status === 'suspended')) {
          appendServerAuditLog(req, {
            actorUserId: record.id,
            actorEmail: record.email,
            actorRole: record.role,
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'critical',
            status: 'blocked',
            targetResource: '/api/auth/sync-firebase',
            details: 'Tentativa de início de sessão Google/Firebase bloqueada: conta suspensa pela administração.',
            metadata: { httpStatus: 403 }
          });
          return res.status(403).json({
            code: 'auth/user-disabled',
            error: 'Esta conta foi suspensa pela administração. Contacte o suporte.'
          });
        }
        record.firebaseUid = cleanUid;
        if (firestoreUser) {
          // Firestore is always authoritative for role & status (unless root allowlist)
          record.role = isVerifiedAdmin ? 'admin' : fsRole || 'user';
          if (fsStatus) record.status = fsStatus;

          const backendHasUnexpiredPaidPlan = Boolean(
            candidatePlan &&
              candidatePlan !== 'free' &&
              (candidateStripeStatus === 'active' || candidateStripeStatus === 'trialing') &&
              candidateExpires &&
              Date.parse(candidateExpires) > Date.now() &&
              fsPlan === 'free' &&
              firestoreUser.stripeStatus !== 'canceled'
          );

          if ((backendPlanIsNewer || backendHasUnexpiredPaidPlan) && candidatePlan) {
            record.plan = candidatePlan;
            if (typeof candidateCredits === 'number' && Number.isFinite(candidateCredits)) {
              record.creditsRemaining = candidateCredits;
            }
            record.subscriptionExpiresAt = candidateExpires;
            record.stripeStatus = candidateStripeStatus as BackendUserRecord['stripeStatus'];
            record.planUpdatedAt = Math.max(backendPlanMs, Date.now());
          } else {
            if (fsPlan) record.plan = fsPlan;
            if (fsCredits !== undefined) record.creditsRemaining = fsCredits;
            if (typeof firestoreUser.subscriptionExpiresAt === 'string') {
              record.subscriptionExpiresAt = firestoreUser.subscriptionExpiresAt;
            } else if (firestoreUser.subscriptionExpiresAt === null || fsPlan === 'free') {
              record.subscriptionExpiresAt = undefined;
            }
            if (
              typeof firestoreUser.stripeStatus === 'string' &&
              ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(firestoreUser.stripeStatus)
            ) {
              record.stripeStatus = firestoreUser.stripeStatus as BackendUserRecord['stripeStatus'];
            } else if (firestoreUser.stripeStatus === null || fsPlan === 'free') {
              record.stripeStatus = undefined;
            }
            if (fsUpdatedMs > (record.planUpdatedAt || 0)) {
              record.planUpdatedAt = fsUpdatedMs;
            }
          }
          if (
            firestoreUser.billingCycle &&
            ['monthly', 'quarterly', 'semiannual', 'yearly'].includes(firestoreUser.billingCycle)
          ) {
            record.billingCycle = firestoreUser.billingCycle;
          }
          if (typeof firestoreUser.notes === 'string') record.notes = firestoreUser.notes;
          if (typeof firestoreUser.name === 'string' && firestoreUser.name.trim()) {
            record.name = firestoreUser.name.trim().slice(0, 120);
          }
          if (typeof firestoreUser.totalCvGenerated === 'number' && Number.isFinite(firestoreUser.totalCvGenerated)) {
            record.totalCvGenerated = Math.max(record.totalCvGenerated || 0, Math.round(firestoreUser.totalCvGenerated));
          }
          if (typeof firestoreUser.creditsUsed === 'number' && Number.isFinite(firestoreUser.creditsUsed)) {
            record.creditsUsed = Math.max(record.creditsUsed || 0, Math.round(firestoreUser.creditsUsed));
          }
        } else if (backendPlanIsNewer && candidatePlan) {
          record.plan = candidatePlan;
          if (typeof candidateCredits === 'number' && Number.isFinite(candidateCredits)) {
            record.creditsRemaining = candidateCredits;
          }
          record.subscriptionExpiresAt = candidateExpires;
          record.stripeStatus = candidateStripeStatus as BackendUserRecord['stripeStatus'];
          record.planUpdatedAt = backendPlanMs;
        }
        if (name && (!record.name || record.name === 'Utilizador')) {
          record.name = String(name).trim().slice(0, 120);
        }
        if (typeof avatarUrl === 'string' && avatarUrl.startsWith('https://')) {
          record.avatarUrl = avatarUrl.slice(0, 500);
        } else if (verified.picture && !record.avatarUrl) {
          record.avatarUrl = verified.picture;
        }
        if (typeof targetRole === 'string' && targetRole.trim() && !record.targetRole) {
          record.targetRole = targetRole.trim().slice(0, 150);
        }
        if (isVerifiedAdmin) {
          record.role = 'admin';
          if (record.plan === 'free') record.plan = 'executive';
        }
        const provKey =
          verified.firebase?.sign_in_provider === 'password' || provider === 'password' ? 'password' : 'google';
        if (!record.authProviders.includes(provKey)) {
          record.authProviders.push(provKey);
        }
        record.lastLoginAt = nowIso;
        record.updatedAt = nowIso;
        if (fsWelcomeSentAt && !record.welcomeEmailSentAt) {
          record.welcomeEmailSentAt = fsWelcomeSentAt;
          getWelcomeEmailKeys(record, cleanUid).forEach((k) => welcomeEmailDispatchedKeys.add(k));
        }
        appendServerAuditLog(req, {
          actorUserId: record.id,
          actorEmail: record.email,
          actorRole: record.role,
          action: 'account_login',
          category: 'profile',
          severity: 'info',
          status: 'success',
          targetResource: `users/${record.id}`,
          details: `Sessão autenticada com token RS256 (${provKey}).`,
          metadata: { provider: provKey }
        });
      }

      applySyncSubscriptionExpiration(record);
      const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      const issuedAt = Date.now();
      record.lastTokenIat = issuedAt;
      syncDuplicateBackendUsers(record);
      persistAuthStore();

      const token = signSessionToken({
        uid: record.id,
        email: record.email,
        role: record.role,
        name: record.name,
        plan: record.plan,
        creditsRemaining: record.creditsRemaining,
        subscriptionExpiresAt: record.subscriptionExpiresAt,
        stripeStatus: record.stripeStatus,
        planUpdatedAt: record.planUpdatedAt,
        iat: issuedAt,
        exp: issuedAt + ttlMs
      });

      setSessionCookie(req, res, token, Boolean(rememberMe));

      return res.json({
        success: true,
        user: sanitizeUser(record),
        token,
        ...(record.welcomeEmailSentAt ? { welcomeEmailSentAt: record.welcomeEmailSentAt } : {})
      });
    } catch (err: any) {
      console.error('Erro em /api/auth/sync-firebase:', err);
      return res.status(500).json({ error: 'Falha ao sincronizar sessão Firebase.' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      if (!token) {
        return res.json({ authenticated: false, user: null });
      }
      const payload = verifySessionToken(token);
      if (!payload) {
        return res.json({ authenticated: false, user: null });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.json({ authenticated: false, user: null });
      }

      // If caller also provides a Firebase ID token, reconcile against authoritative Firestore doc
      const fbHeaderRaw = String(req.headers['x-firebase-id-token'] || '').trim();
      let refreshedToken: string | undefined;
      if (fbHeaderRaw && fbHeaderRaw.split('.').length === 3) {
        const verified = await verifyFirebaseIdToken(fbHeaderRaw);
        if (verified && (verified.sub === userRecord.id || verified.sub === userRecord.firebaseUid || (verified.email_verified && verified.email === userRecord.email.toLowerCase()))) {
          const isVerifiedAdmin = verified.email_verified && ADMIN_EMAILS_BACKEND.has(verified.email);
          const fsUser = await fetchFirestoreUserDoc(verified.sub, fbHeaderRaw);
          if (fsUser) {
            if (fsUser.status === 'suspended') {
              userRecord.status = 'suspended';
              syncDuplicateBackendUsers(userRecord);
              persistAuthStore();
              return res.json({ authenticated: false, user: null });
            }
            const fsUpdatedMs = Date.parse(String(fsUser.updatedAt || fsUser.createdAt || '')) || 0;
            const prevSignature = `${userRecord.plan}|${userRecord.role}|${userRecord.creditsRemaining}|${userRecord.status}|${userRecord.stripeStatus || ''}`;

            // Role & status always follow Firestore (+ root allowlist)
            userRecord.role = isVerifiedAdmin ? 'admin' : fsUser.role === 'admin' ? 'admin' : 'user';
            if (fsUser.status && ['active', 'suspended'].includes(fsUser.status)) {
              userRecord.status = fsUser.status;
            }

            // Plan/credits follow Firestore unless backend has a strictly newer verified checkout/cancellation
            // OR backend holds an active unexpired paid subscription while Firestore is still 'free' (not canceled)
            const backendHasUnexpiredPaid = Boolean(
              userRecord.plan !== 'free' &&
                (userRecord.stripeStatus === 'active' || userRecord.stripeStatus === 'trialing') &&
                userRecord.subscriptionExpiresAt &&
                Date.parse(userRecord.subscriptionExpiresAt) > Date.now() &&
                fsUser.plan === 'free' &&
                fsUser.stripeStatus !== 'canceled'
            );
            const backendPlanIsNewer = Boolean(
              backendHasUnexpiredPaid ||
                ((userRecord.planUpdatedAt || 0) > fsUpdatedMs &&
                  ((userRecord.plan !== 'free' && (userRecord.stripeStatus === 'active' || userRecord.stripeStatus === 'trialing')) ||
                    (userRecord.plan === 'free' && userRecord.stripeStatus === 'canceled')))
            );
            if (!backendPlanIsNewer) {
              if (fsUser.plan && ['free', 'pro', 'executive'].includes(fsUser.plan)) {
                userRecord.plan = isVerifiedAdmin && fsUser.plan === 'free' ? 'executive' : fsUser.plan;
              }
              if (typeof fsUser.creditsRemaining === 'number' && Number.isFinite(fsUser.creditsRemaining)) {
                userRecord.creditsRemaining = fsUser.creditsRemaining;
              }
              if (typeof fsUser.subscriptionExpiresAt === 'string') {
                userRecord.subscriptionExpiresAt = fsUser.subscriptionExpiresAt;
              } else if (fsUser.subscriptionExpiresAt === null || userRecord.plan === 'free') {
                userRecord.subscriptionExpiresAt = undefined;
              }
              if (
                typeof fsUser.stripeStatus === 'string' &&
                ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(fsUser.stripeStatus)
              ) {
                userRecord.stripeStatus = fsUser.stripeStatus as BackendUserRecord['stripeStatus'];
              } else if (fsUser.stripeStatus === null || userRecord.plan === 'free') {
                userRecord.stripeStatus = undefined;
              }
              if (fsUpdatedMs > (userRecord.planUpdatedAt || 0)) {
                userRecord.planUpdatedAt = fsUpdatedMs;
              }
            }
            if (typeof fsUser.totalCvGenerated === 'number' && Number.isFinite(fsUser.totalCvGenerated)) {
              const mergedCv = Math.max(userRecord.totalCvGenerated || 0, Math.round(fsUser.totalCvGenerated));
              if (mergedCv !== (userRecord.totalCvGenerated || 0)) {
                userRecord.totalCvGenerated = mergedCv;
                syncDuplicateBackendUsers(userRecord);
                persistAuthStore();
              }
            }
            if (typeof fsUser.creditsUsed === 'number' && Number.isFinite(fsUser.creditsUsed)) {
              const mergedUsed = Math.max(userRecord.creditsUsed || 0, Math.round(fsUser.creditsUsed));
              if (mergedUsed !== (userRecord.creditsUsed || 0)) {
                userRecord.creditsUsed = mergedUsed;
                syncDuplicateBackendUsers(userRecord);
                persistAuthStore();
              }
            }

            const nextSignature = `${userRecord.plan}|${userRecord.role}|${userRecord.creditsRemaining}|${userRecord.status}|${userRecord.stripeStatus || ''}`;
            if (nextSignature !== prevSignature) {
              const issuedAt = Date.now();
              userRecord.lastTokenIat = issuedAt;
              userRecord.updatedAt = new Date(issuedAt).toISOString();
              syncDuplicateBackendUsers(userRecord);
              persistAuthStore();
              refreshedToken = signSessionToken({
                uid: userRecord.id,
                email: userRecord.email,
                role: userRecord.role,
                name: userRecord.name,
                plan: userRecord.plan,
                creditsRemaining: userRecord.creditsRemaining,
                subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
                stripeStatus: userRecord.stripeStatus,
                planUpdatedAt: userRecord.planUpdatedAt,
                iat: issuedAt,
                exp: payload.exp > issuedAt ? payload.exp : issuedAt + 7 * 24 * 60 * 60 * 1000
              });
              setSessionCookie(req, res, refreshedToken, true);
            }
          }
        }
      }

      // Enforce expiration on /api/auth/me (including live Stripe renewal check when applicable)
      if (
        userRecord.plan !== 'free' &&
        userRecord.role !== 'admin' &&
        !ADMIN_EMAILS_BACKEND.has(userRecord.email.toLowerCase()) &&
        userRecord.subscriptionExpiresAt
      ) {
        const expMs = Date.parse(userRecord.subscriptionExpiresAt);
        if (Number.isFinite(expMs) && expMs <= Date.now()) {
          let renewedViaStripe = false;
          if (
            stripeClient &&
            userRecord.stripeSubscriptionId &&
            userRecord.stripeSubscriptionId.startsWith('sub_') &&
            !userRecord.stripeSubscriptionId.startsWith('sub_promo_') &&
            userRecord.stripeStatus !== 'canceled'
          ) {
            const liveSub = await stripeClient.subscriptions
              .retrieve(userRecord.stripeSubscriptionId)
              .catch(() => null);
            const livePeriodIso = extractStripeSubPeriodEndIso(liveSub);
            if (liveSub && (liveSub.status === 'active' || liveSub.status === 'trialing') && livePeriodIso) {
              userRecord.subscriptionExpiresAt = livePeriodIso;
              userRecord.stripeStatus = liveSub.status === 'trialing' ? 'trialing' : 'active';
              userRecord.updatedAt = new Date().toISOString();
              syncDuplicateBackendUsers(userRecord);
              persistAuthStore();
              renewedViaStripe = true;
            }
          }
          if (!renewedViaStripe) {
            const downgraded = applySyncSubscriptionExpiration(userRecord, true);
            if (downgraded) {
              persistAuthStore();
              const issuedAt = Date.now();
              userRecord.lastTokenIat = issuedAt;
              refreshedToken = signSessionToken({
                uid: userRecord.id,
                email: userRecord.email,
                role: userRecord.role,
                name: userRecord.name,
                plan: userRecord.plan,
                creditsRemaining: userRecord.creditsRemaining,
                subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
                stripeStatus: userRecord.stripeStatus,
                planUpdatedAt: userRecord.planUpdatedAt,
                iat: issuedAt,
                exp: payload.exp > issuedAt ? payload.exp : issuedAt + 7 * 24 * 60 * 60 * 1000
              });
              setSessionCookie(req, res, refreshedToken, true);
            }
          }
        }
      }

      return res.json({
        authenticated: true,
        user: sanitizeUser(userRecord),
        ...(refreshedToken ? { token: refreshedToken } : {})
      });
    } catch {
      return res.json({ authenticated: false, user: null });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const isSecure =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      process.env.NODE_ENV === 'production';
    res.clearCookie('ce_session', {
      path: '/',
      httpOnly: true,
      sameSite: isSecure ? 'none' : 'lax',
      secure: isSecure,
      ...(isSecure ? { partitioned: true } : {})
    } as express.CookieOptions);
    return res.json({ success: true });
  });

  app.patch('/api/auth/profile', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload) {
        return res.status(401).json({ error: 'Sessão expirada ou inválida. Inicie sessão novamente.' });
      }

      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(userRecord?.status === 'suspended' ? 403 : 404).json({
          error: userRecord?.status === 'suspended' ? 'Esta conta foi suspensa.' : 'Utilizador não encontrado.'
        });
      }

      const { name, targetRole, phone, company } = req.body || {};
      const changedFields: string[] = [];
      if (typeof name === 'string' && name.trim() && name.trim() !== userRecord.name) {
        userRecord.name = name.trim().slice(0, 120);
        changedFields.push('name');
      }
      if (typeof targetRole === 'string' && targetRole.trim() !== (userRecord.targetRole || '')) {
        userRecord.targetRole = targetRole.trim().slice(0, 150);
        changedFields.push('targetRole');
      }
      if (typeof phone === 'string' && phone.trim() !== (userRecord.phone || '')) {
        userRecord.phone = phone.trim().slice(0, 50);
        changedFields.push('phone');
      }
      if (typeof company === 'string' && company.trim() !== (userRecord.company || '')) {
        userRecord.company = company.trim().slice(0, 120);
        changedFields.push('company');
      }
      userRecord.updatedAt = new Date().toISOString();

      persistAuthStore();
      if (changedFields.length > 0) {
        appendServerAuditLog(req, {
          actorUserId: userRecord.id,
          actorEmail: userRecord.email,
          actorRole: userRecord.role,
          action: 'profile_updated',
          category: 'profile',
          severity: 'info',
          status: 'success',
          targetResource: `users/${userRecord.id}`,
          details: `Perfil atualizado via servidor (${changedFields.join(', ')}).`,
          metadata: { changedFields: changedFields.join(', ') }
        });
      }
      return res.json({ success: true, user: sanitizeUser(userRecord) });
    } catch (err: any) {
      console.error('Erro em /api/auth/profile:', err);
      return res.status(500).json({ error: 'Erro ao atualizar perfil no servidor.' });
    }
  });

  function buildDefaultNotificationPrefs(userId: string) {
    return {
      id: 'notifications',
      userId,
      systemEnabled: true,
      emailEnabled: true,
      events: {
        translation: { system: true, email: true },
        export: { system: true, email: true },
        resumeUpdate: { system: true, email: false }
      },
      updatedAt: new Date().toISOString()
    };
  }

  function sanitizeServerNotificationPrefs(userId: string, body: any) {
    const def = buildDefaultNotificationPrefs(userId);
    const ev = body?.events || {};
    return {
      id: 'notifications',
      userId,
      systemEnabled: typeof body?.systemEnabled === 'boolean' ? body.systemEnabled : def.systemEnabled,
      emailEnabled: typeof body?.emailEnabled === 'boolean' ? body.emailEnabled : def.emailEnabled,
      events: {
        translation: {
          system: typeof ev?.translation?.system === 'boolean' ? ev.translation.system : def.events.translation.system,
          email: typeof ev?.translation?.email === 'boolean' ? ev.translation.email : def.events.translation.email
        },
        export: {
          system: typeof ev?.export?.system === 'boolean' ? ev.export.system : def.events.export.system,
          email: typeof ev?.export?.email === 'boolean' ? ev.export.email : def.events.export.email
        },
        resumeUpdate: {
          system:
            typeof ev?.resumeUpdate?.system === 'boolean'
              ? ev.resumeUpdate.system
              : def.events.resumeUpdate.system,
          email:
            typeof ev?.resumeUpdate?.email === 'boolean' ? ev.resumeUpdate.email : def.events.resumeUpdate.email
        }
      },
      updatedAt: new Date().toISOString()
    };
  }

  app.get('/api/auth/notification-preferences', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const existing = authStore.notificationPrefsByUser?.[payload.uid];
      const preferences = existing
        ? sanitizeServerNotificationPrefs(payload.uid, existing)
        : buildDefaultNotificationPrefs(payload.uid);
      return res.json({ preferences });
    } catch {
      return res.status(500).json({ error: 'Erro ao carregar preferências de notificações.' });
    }
  });

  app.put('/api/auth/notification-preferences', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(403).json({ error: 'Conta indisponível ou suspensa.' });
      }
      const preferences = sanitizeServerNotificationPrefs(payload.uid, req.body || {});
      if (!authStore.notificationPrefsByUser) authStore.notificationPrefsByUser = {};
      authStore.notificationPrefsByUser[payload.uid] = preferences;
      persistAuthStore();

      appendServerAuditLog(req, {
        actorUserId: userRecord.id,
        actorEmail: userRecord.email,
        actorRole: userRecord.role,
        action: 'profile_updated',
        category: 'profile',
        severity: 'info',
        status: 'success',
        targetResource: `users/${userRecord.id}/preferences/notifications`,
        details: `Preferências de notificações atualizadas (sistema=${preferences.systemEnabled}, email=${preferences.emailEnabled}).`,
        metadata: {
          systemEnabled: preferences.systemEnabled,
          emailEnabled: preferences.emailEnabled
        }
      });

      return res.json({ success: true, preferences });
    } catch {
      return res.status(500).json({ error: 'Erro ao guardar preferências de notificações.' });
    }
  });

  function resolveUserNotificationKeys(payloadUid: string, userRec?: BackendUserRecord | null): string[] {
    return Array.from(
      new Set(
        [userRec?.id, payloadUid, userRec?.firebaseUid]
          .map((v) => String(v || '').trim())
          .filter(Boolean)
      )
    );
  }

  app.get('/api/notifications', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec = resolveAuthenticatedUserRecord(payload);
      const keys = resolveUserNotificationKeys(payload.uid, userRec);
      const byId = new Map<string, any>();
      for (const k of keys) {
        const list = authStore.notificationsByUser?.[k] || [];
        for (const item of list) {
          if (!item?.id) continue;
          const prev = byId.get(item.id);
          if (!prev) {
            byId.set(item.id, item);
          } else {
            byId.set(item.id, { ...prev, ...item, read: Boolean(prev.read || item.read) });
          }
        }
      }
      const items = Array.from(byId.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 40);
      return res.json({ notifications: items });
    } catch {
      return res.status(500).json({ error: 'Erro ao carregar notificações.' });
    }
  });

  app.post('/api/notifications/dispatch', async (req, res) => {
    try {
      if (!checkTelemetryRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas notificações em sequência.' });
      }
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(403).json({ error: 'Conta indisponível ou suspensa.' });
      }

      const body = req.body || {};
      const eventType = ['translation', 'export', 'resume_update'].includes(body.eventType)
        ? body.eventType
        : 'resume_update';

      const prefs = authStore.notificationPrefsByUser?.[payload.uid]
        ? sanitizeServerNotificationPrefs(payload.uid, authStore.notificationPrefsByUser[payload.uid])
        : buildDefaultNotificationPrefs(payload.uid);
      const evCfg =
        eventType === 'translation'
          ? prefs.events.translation
          : eventType === 'export'
          ? prefs.events.export
          : prefs.events.resumeUpdate;

      const allowSystem = Boolean(prefs.systemEnabled && evCfg.system && body.channelSystem !== false);
      const allowEmail = Boolean(prefs.emailEnabled && evCfg.email && body.channelEmail !== false);

      if (!allowSystem && !allowEmail) {
        return res.json({ success: true, skipped: true, emailDeliveryStatus: 'not_requested' });
      }

      const safeTitle = sanitizeTelemetryText(body.title || 'Notificação', 140) || 'Notificação';
      const safeMessage =
        sanitizeTelemetryText(body.message || 'Atualização concluída.', 500) || 'Atualização concluída.';
      const safeId = String(body.id || `ntf_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`)
        .replace(/[^a-zA-Z0-9_\-]/g, '_')
        .slice(0, 128);

      let emailDeliveryStatus: 'not_requested' | 'sent' | 'queued' = allowEmail ? 'queued' : 'not_requested';

      if (allowEmail && userRecord.email && isEmailSendingConfigured()) {
        const appUrl = resolvePublicAppBaseUrl(req);
        const userLang = resolveSharedEmailLang(
          userRecord.preferredLanguage,
          String(req.headers['accept-language'] || '')
        );
        let renderedEmail: { subject: string; text: string; html: string };
        if (eventType === 'export') {
          renderedEmail = buildResumeDownloadedEmailTemplate({
            lang: userLang,
            name: userRecord.name || userRecord.email.split('@')[0],
            documentTitle: safeTitle,
            documentDetail: safeMessage,
            targetResource: typeof body.targetResource === 'string' ? body.targetResource : undefined,
            appUrl,
            supportEmail: SUPPORT_EMAIL
          });
        } else if (eventType === 'translation') {
          renderedEmail = buildLifecycleEmailTemplate({
            kind: 'translation_completed',
            lang: userLang,
            name: userRecord.name,
            email: userRecord.email,
            detailText: safeMessage,
            appUrl,
            supportEmail: SUPPORT_EMAIL
          });
        } else {
          renderedEmail = {
            subject: `${safeTitle} — ResumeSpec`,
            text: `${safeTitle}\n\n${safeMessage}\n\n${appUrl}\n\n${SUPPORT_EMAIL}`,
            html: buildBrandedEmailHtml({
              lang: userLang,
              preheader: safeMessage,
              heading: safeTitle,
              bodyParagraphs: [safeMessage],
              ctaLabel: userLang === 'pt' ? 'Abrir o ResumeSpec' : 'Open ResumeSpec',
              ctaUrl: appUrl,
              footerNote:
                userLang === 'pt'
                  ? 'Notificação gerida nas suas preferências do ResumeSpec:'
                  : 'Notification managed in your ResumeSpec preferences:'
            })
          };
        }
        const emailResult = await sendResumespecEmail({
          to: userRecord.email,
          subject: renderedEmail.subject,
          text: renderedEmail.text,
          html: renderedEmail.html,
          replyTo: SUPPORT_EMAIL
        });
        if (emailResult.ok) {
          emailDeliveryStatus = 'sent';
        }
      } else if (allowEmail && process.env.NOTIFICATION_WEBHOOK_URL) {
        try {
          const parsedUrl = await assertSafeExternalUrl(process.env.NOTIFICATION_WEBHOOK_URL);
          const webhookResp = await fetch(parsedUrl.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: userRecord.email,
              userName: userRecord.name,
              eventType,
              title: safeTitle,
              message: safeMessage,
              createdAt: new Date().toISOString()
            })
          });
          if (webhookResp.ok) {
            emailDeliveryStatus = 'sent';
          }
        } catch {
          emailDeliveryStatus = 'queued';
        }
      }

      const notification = {
        id: safeId,
        userId: payload.uid,
        eventType,
        title: safeTitle,
        message: safeMessage,
        channelSystem: allowSystem,
        channelEmail: allowEmail,
        emailDeliveryStatus,
        read: !allowSystem,
        createdAt: typeof body.createdAt === 'string' ? body.createdAt.slice(0, 50) : new Date().toISOString(),
        ...(typeof body.targetResource === 'string' && body.targetResource
          ? { targetResource: sanitizeTelemetryText(body.targetResource, 180) }
          : {})
      };

      if (!authStore.notificationsByUser) authStore.notificationsByUser = {};
      const existing = authStore.notificationsByUser[payload.uid] || [];
      authStore.notificationsByUser[payload.uid] = [
        notification,
        ...existing.filter((n) => n.id !== notification.id)
      ].slice(0, 40);
      persistAuthStore();

      return res.status(201).json({
        success: true,
        notification,
        emailDeliveryStatus
      });
    } catch {
      return res.status(500).json({ error: 'Erro ao processar notificação.' });
    }
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec = resolveAuthenticatedUserRecord(payload);
      const keys = resolveUserNotificationKeys(payload.uid, userRec);
      const targetId = String(req.params.id || '');
      if (authStore.notificationsByUser) {
        for (const k of keys) {
          const list = authStore.notificationsByUser[k];
          if (!Array.isArray(list)) continue;
          authStore.notificationsByUser[k] = list.map((item) =>
            targetId === 'all' || item.id === targetId ? { ...item, read: true } : item
          );
        }
        persistAuthStore();
      }
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ error: 'Erro ao atualizar notificação.' });
    }
  });

  app.delete('/api/notifications', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec = resolveAuthenticatedUserRecord(payload);
      const keys = resolveUserNotificationKeys(payload.uid, userRec);
      if (authStore.notificationsByUser) {
        for (const k of keys) {
          authStore.notificationsByUser[k] = [];
        }
        persistAuthStore();
      }
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ error: 'Erro ao limpar notificações.' });
    }
  });

  app.post('/api/auth/sync-plan', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados pedidos. Aguarde um minuto.' });
      }
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload) {
        return res.status(401).json({ error: 'Sessão inválida.' });
      }

      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(404).json({ error: 'Utilizador não encontrado ou suspenso.' });
      }

      const {
        plan,
        billingCycle,
        subscriptionExpiresAt,
        stripeCustomerId,
        stripeSubscriptionId,
        stripeStatus
      } = req.body || {};

      const isAdmin =
        userRecord.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());

      // Self-downgrade or cancellation is always permitted for the account owner
      if (stripeStatus === 'canceled' && !plan) {
        const issuedAt = Date.now();
        const nowIso = new Date(issuedAt).toISOString();
        userRecord.stripeStatus = 'canceled';
        userRecord.cancelAtPeriodEnd = true;
        if (!userRecord.canceledAt) userRecord.canceledAt = nowIso;
        userRecord.planUpdatedAt = issuedAt;
        userRecord.lastTokenIat = issuedAt;
        userRecord.updatedAt = nowIso;
        syncDuplicateBackendUsers(userRecord);
        persistAuthStore();
        const refreshedToken = signSessionToken({
          uid: userRecord.id,
          email: userRecord.email,
          role: userRecord.role,
          name: userRecord.name,
          plan: userRecord.plan,
          creditsRemaining: userRecord.creditsRemaining,
          subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
          stripeStatus: userRecord.stripeStatus,
          planUpdatedAt: userRecord.planUpdatedAt,
          iat: issuedAt,
          exp: payload.exp > issuedAt ? payload.exp : issuedAt + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
        return res.json({ success: true, user: sanitizeUser(userRecord), token: refreshedToken });
      }

      if (plan === 'free') {
        const issuedAt = Date.now();
        const freeDefault = getFreePlanDefaultCredits();
        userRecord.plan = 'free';
        userRecord.creditsRemaining = Math.min(userRecord.creditsRemaining ?? freeDefault, freeDefault);
        userRecord.stripeStatus = 'canceled';
        userRecord.subscriptionExpiresAt = undefined;
        userRecord.monthsPaid = 0;
        userRecord.planUpdatedAt = issuedAt;
        userRecord.lastTokenIat = issuedAt;
        userRecord.updatedAt = new Date(issuedAt).toISOString();
        syncDuplicateBackendUsers(userRecord);
        persistAuthStore();
        const refreshedToken = signSessionToken({
          uid: userRecord.id,
          email: userRecord.email,
          role: userRecord.role,
          name: userRecord.name,
          plan: userRecord.plan,
          creditsRemaining: userRecord.creditsRemaining,
          subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
          stripeStatus: userRecord.stripeStatus,
          planUpdatedAt: userRecord.planUpdatedAt,
          iat: issuedAt,
          exp: payload.exp > issuedAt ? payload.exp : issuedAt + 30 * 24 * 60 * 60 * 1000
        });
        setSessionCookie(req, res, refreshedToken, true);
        return res.json({ success: true, user: sanitizeUser(userRecord), token: refreshedToken });
      }

      // Paid upgrades MUST be verified server-side (Admin OR verified Promo/Order/Stripe Subscription)
      if (plan && ['pro', 'executive'].includes(plan)) {
        let verifiedPaid = isAdmin;
        const subId = typeof stripeSubscriptionId === 'string' ? stripeSubscriptionId.trim() : '';
        let verifiedOrder: any = null;
        let verifiedStripeSubPeriodEnd: string | undefined;

        const userOrders = getCombinedUserOrders(userRecord);
        if (subId) {
          verifiedOrder = userOrders.find(
            (o) => o?.stripeSubscriptionId === subId && o?.status === 'paid' && o?.plan === plan
          );
        } else {
          verifiedOrder = userOrders.find((o) => o?.status === 'paid' && o?.plan === plan);
        }

        if (!verifiedPaid && subId) {
          const hasPromo = Object.values(authStore.promoSessions || {}).some(
            (p: any) =>
              p?.subscriptionId === subId &&
              p?.plan === plan &&
              (p?.userId === userRecord.id || String(p?.userEmail || '').toLowerCase() === userRecord.email.toLowerCase())
          );
          if (verifiedOrder || hasPromo) {
            verifiedPaid = true;
          } else if (stripeClient && subId.startsWith('sub_') && !subId.startsWith('sub_promo_')) {
            const sub = await stripeClient.subscriptions.retrieve(subId, { expand: ['latest_invoice'] }).catch(() => null);
            const latestInv = sub?.latest_invoice as any;
            const subCustomerId = typeof sub?.customer === 'string' ? sub.customer : (sub?.customer as any)?.id;
            const subActive =
              sub?.status === 'active' || sub?.status === 'trialing' || latestInv?.status === 'paid';
            const ownsSub =
              sub?.metadata?.userId === userRecord.id ||
              String(sub?.metadata?.userEmail || '').toLowerCase() === userRecord.email.toLowerCase() ||
              (userRecord.stripeCustomerId && userRecord.stripeCustomerId === subCustomerId);
            if (subActive && ownsSub) {
              verifiedPaid = true;
              verifiedStripeSubPeriodEnd = extractStripeSubPeriodEndIso(sub);
            }
          }
        }

        if (!verifiedPaid) {
          appendServerAuditLog(req, {
            actorUserId: userRecord.id,
            actorEmail: userRecord.email,
            actorRole: 'user',
            action: 'subscription_plan_sync_blocked',
            category: 'subscription',
            severity: 'critical',
            status: 'blocked',
            targetResource: `users/${userRecord.id}`,
            details: `Tentativa bloqueada de alteração para plano pago (${plan}) sem pagamento ou subscrição verificada.`,
            metadata: { requestedPlan: String(plan), httpStatus: 403 }
          });
          return res.status(403).json({
            error: 'Alteração de plano bloqueada: pagamento ou assinatura ainda não verificado no servidor.'
          });
        }

        const normalizedCycle = normalizeServerCycle(billingCycle || verifiedOrder?.billingCycle || userRecord.billingCycle);
        const spec = getServerCycleSpec(normalizedCycle);
        const requestedMonths = Number((req.body || {}).monthsPaid || 0);
        const resolvedMonthsPaid = Math.max(
          1,
          Math.round(
            Number(verifiedOrder?.monthsPaid) > 0
              ? Number(verifiedOrder.monthsPaid)
              : isAdmin && requestedMonths > 0
              ? requestedMonths
              : Number(userRecord.monthsPaid) > 0 && userRecord.plan === plan
              ? Number(userRecord.monthsPaid)
              : spec.months
          )
        );

        const nowMs = Date.now();
        const existingExpiresMs = userRecord.subscriptionExpiresAt ? Date.parse(userRecord.subscriptionExpiresAt) : 0;
        const orderExpiresMs = verifiedOrder?.subscriptionExpiresAt
          ? Date.parse(verifiedOrder.subscriptionExpiresAt)
          : 0;
        const stripeSubExpiresMs = verifiedStripeSubPeriodEnd ? Date.parse(verifiedStripeSubPeriodEnd) : 0;
        const adminExpiresMs =
          typeof subscriptionExpiresAt === 'string' && isAdmin ? Date.parse(subscriptionExpiresAt) : 0;

        let resolvedExpiresAt: string;
        if (Number.isFinite(adminExpiresMs) && adminExpiresMs > nowMs) {
          resolvedExpiresAt = new Date(adminExpiresMs).toISOString();
        } else if (Number.isFinite(orderExpiresMs) && orderExpiresMs > nowMs) {
          resolvedExpiresAt = new Date(orderExpiresMs).toISOString();
        } else if (Number.isFinite(stripeSubExpiresMs) && stripeSubExpiresMs > nowMs) {
          resolvedExpiresAt = new Date(stripeSubExpiresMs).toISOString();
        } else if (Number.isFinite(existingExpiresMs) && existingExpiresMs > nowMs && userRecord.plan === plan) {
          // Preserve already-verified active expiration instead of truncating to 30/90 days
          resolvedExpiresAt = new Date(existingExpiresMs).toISOString();
        } else {
          resolvedExpiresAt = addServerCalendarMonths(nowMs, resolvedMonthsPaid);
        }

        userRecord.plan = plan;
        userRecord.billingCycle = normalizedCycle;
        userRecord.monthsPaid = resolvedMonthsPaid;
        userRecord.creditsRemaining = 9999;
        userRecord.subscriptionExpiresAt = resolvedExpiresAt;
        if (typeof stripeCustomerId === 'string' && stripeCustomerId.startsWith('cus_')) {
          userRecord.stripeCustomerId = stripeCustomerId;
        }
        if (subId) userRecord.stripeSubscriptionId = subId;
        userRecord.stripeStatus = 'active';
        appendServerAuditLog(req, {
          actorUserId: userRecord.id,
          actorEmail: userRecord.email,
          actorRole: isAdmin ? 'admin' : 'user',
          action: 'subscription_upgraded',
          category: 'subscription',
          severity: 'info',
          status: 'success',
          targetResource: `users/${userRecord.id}`,
          details: `Subscrição ativada/atualizada para ${plan} (${normalizedCycle} · ${resolvedMonthsPaid} meses).`,
          metadata: { plan, billingCycle: normalizedCycle, monthsPaid: resolvedMonthsPaid }
        });
      }

      const issuedAt = Date.now();
      userRecord.planUpdatedAt = issuedAt;
      userRecord.lastTokenIat = issuedAt;
      userRecord.updatedAt = new Date(issuedAt).toISOString();
      syncDuplicateBackendUsers(userRecord);
      persistAuthStore();
      const refreshedToken = signSessionToken({
        uid: userRecord.id,
        email: userRecord.email,
        role: userRecord.role,
        name: userRecord.name,
        plan: userRecord.plan,
        creditsRemaining: userRecord.creditsRemaining,
        subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
        stripeStatus: userRecord.stripeStatus,
        planUpdatedAt: userRecord.planUpdatedAt,
        iat: issuedAt,
        exp: payload.exp > issuedAt ? payload.exp : issuedAt + 30 * 24 * 60 * 60 * 1000
      });
      setSessionCookie(req, res, refreshedToken, true);
      return res.json({ success: true, user: sanitizeUser(userRecord), token: refreshedToken });
    } catch {
      return res.status(500).json({ error: 'Falha ao sincronizar estado da assinatura.' });
    }
  });

  app.post('/api/auth/change-password', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload) {
        return res.status(401).json({ error: 'Sessão expirada. Inicie sessão novamente.' });
      }

      const userRecord = authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(userRecord?.status === 'suspended' ? 403 : 404).json({
          error: userRecord?.status === 'suspended' ? 'Esta conta encontra-se suspensa.' : 'Conta não encontrada.'
        });
      }

      const { currentPassword, newPassword } = req.body || {};
      if (!newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: 'A nova palavra-passe deve ter pelo menos 6 caracteres.' });
      }

      if (userRecord.passwordHash && userRecord.passwordSalt) {
        if (!currentPassword || !verifyPasswordHash(String(currentPassword), userRecord.passwordHash, userRecord.passwordSalt)) {
          appendServerAuditLog(req, {
            actorUserId: userRecord.id,
            actorEmail: userRecord.email,
            actorRole: userRecord.role,
            action: 'unauthorized_access_attempt',
            category: 'security',
            severity: 'warning',
            status: 'blocked',
            targetResource: '/api/auth/change-password',
            details: 'Tentativa de alteração de palavra-passe rejeitada: palavra-passe atual incorreta.',
            metadata: { httpStatus: 401 }
          });
          return res.status(401).json({ error: 'A palavra-passe atual está incorreta.' });
        }
      }

      const { hash, salt } = hashPassword(String(newPassword));
      const nowMs = Date.now();
      userRecord.passwordHash = hash;
      userRecord.passwordSalt = salt;
      if (!userRecord.authProviders.includes('password')) {
        userRecord.authProviders.push('password');
      }
      userRecord.revokedBefore = nowMs;
      userRecord.lastTokenIat = nowMs;
      userRecord.updatedAt = new Date(nowMs).toISOString();
      syncDuplicateBackendUsers(userRecord);
      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: userRecord.id,
        actorEmail: userRecord.email,
        actorRole: userRecord.role,
        action: 'password_changed',
        category: 'profile',
        severity: 'warning',
        status: 'success',
        targetResource: `users/${userRecord.id}`,
        details: 'Palavra-passe da conta alterada com autenticação confirmada e tokens anteriores revogados.'
      });

      const refreshedToken = signSessionToken({
        uid: userRecord.id,
        email: userRecord.email,
        role: userRecord.role,
        name: userRecord.name,
        plan: userRecord.plan,
        creditsRemaining: userRecord.creditsRemaining,
        subscriptionExpiresAt: userRecord.subscriptionExpiresAt,
        stripeStatus: userRecord.stripeStatus,
        planUpdatedAt: userRecord.planUpdatedAt,
        iat: nowMs,
        exp: nowMs + 30 * 24 * 60 * 60 * 1000
      });
      setSessionCookie(req, res, refreshedToken, true);
      void sendLifecycleEmail({
        user: userRecord,
        email: userRecord.email,
        kind: 'password_reset_confirmed',
        notifTitle: 'Palavra-passe atualizada',
        notifMessage: 'A palavra-passe da sua conta ResumeSpec foi alterada com sucesso.',
        targetResource: 'profile/security',
        req
      });

      return res.json({ success: true, token: refreshedToken, message: 'Palavra-passe atualizada com sucesso.' });
    } catch (err: any) {
      console.error('Erro em /api/auth/change-password:', err);
      return res.status(500).json({ error: 'Falha ao atualizar palavra-passe.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      if (!checkAuthRateLimit(req, 8, 60_000)) {
        return res.status(429).json({ error: 'Demasiados pedidos de recuperação. Aguarde um minuto.' });
      }

      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Insira um endereço de e-mail válido.' });
      }

      const matchedUser = findBackendUserByEmail(cleanEmail);
      if (matchedUser && matchedUser.status !== 'suspended' && isEmailSendingConfigured()) {
        const otpCode = String(crypto.randomInt(100000, 1000000));
        const codeHash = crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(`${cleanEmail}:${otpCode}`).digest('hex');
        authStore.resetTokens[cleanEmail] = {
          email: cleanEmail,
          codeHash,
          expiresAt: Date.now() + 15 * 60 * 1000,
          attempts: 0
        };
        persistAuthStore();
        await sendLifecycleEmail({
          user: matchedUser,
          email: cleanEmail,
          kind: 'password_reset_code',
          code: otpCode,
          skipInApp: true,
          req
        });
      }

      // Security: Never expose reset OTP codes in HTTP responses or enumerate user existence
      return res.json({
        success: true,
        mode: 'email_recovery',
        message: isEmailSendingConfigured()
          ? `Se existir uma conta compatível para este e-mail, enviámos as instruções de recuperação a partir de ${SUPPORT_EMAIL}. Se usar login Google, utilize o botão Google.`
          : `Por segurança, os códigos de redefinição não são exibidos no navegador. Se esta conta usar login Google, utilize o botão Google acima; caso contrário, solicite apoio através de ${SUPPORT_EMAIL}.`
      });
    } catch (err: any) {
      console.error('Erro em /api/auth/forgot-password:', err);
      return res.status(500).json({ error: 'Erro ao iniciar recuperação de palavra-passe.' });
    }
  });

  app.post('/api/auth/reset-password', (req, res) => {
    try {
      if (!checkAuthRateLimit(req, 12, 60_000)) {
        return res.status(429).json({ error: 'Demasiadas tentativas de redefinição. Aguarde um minuto.' });
      }
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const code = String(req.body?.code || '').trim();
      const newPassword = String(req.body?.newPassword || '');

      if (!cleanEmail || !code || newPassword.length < 6) {
        return res.status(400).json({ error: 'Preencha o e-mail, o código de 6 dígitos e uma nova palavra-passe (mín. 6 caracteres).' });
      }

      const resetRec = authStore.resetTokens[cleanEmail];
      if (!resetRec || Date.now() > resetRec.expiresAt) {
        return res.status(400).json({ error: 'Código de recuperação inválido ou expirado. Solicite um novo código.' });
      }

      resetRec.attempts += 1;
      if (resetRec.attempts > 5) {
        delete authStore.resetTokens[cleanEmail];
        persistAuthStore();
        return res.status(429).json({ error: 'Limite de tentativas excedido. Solicite um novo código.' });
      }

      const expectedHash = crypto.createHmac('sha256', AUTH_TOKEN_SECRET).update(`${cleanEmail}:${code}`).digest('hex');
      const a = Buffer.from(resetRec.codeHash, 'utf8');
      const b = Buffer.from(expectedHash, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        persistAuthStore();
        return res.status(400).json({ error: 'Código de verificação incorreto.' });
      }

      const userRecord = findBackendUserByEmail(cleanEmail);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(userRecord?.status === 'suspended' ? 403 : 404).json({
          error: userRecord?.status === 'suspended' ? 'Esta conta encontra-se suspensa.' : 'Conta não encontrada.'
        });
      }

      const { hash, salt } = hashPassword(newPassword);
      const nowMs = Date.now();
      userRecord.passwordHash = hash;
      userRecord.passwordSalt = salt;
      if (!userRecord.authProviders.includes('password')) {
        userRecord.authProviders.push('password');
      }
      userRecord.revokedBefore = nowMs;
      userRecord.lastTokenIat = nowMs;
      userRecord.updatedAt = new Date(nowMs).toISOString();
      delete authStore.resetTokens[cleanEmail];
      syncDuplicateBackendUsers(userRecord);
      persistAuthStore();

      const token = signSessionToken({
        uid: userRecord.id,
        email: userRecord.email,
        role: userRecord.role,
        iat: nowMs,
        exp: nowMs + 30 * 24 * 60 * 60 * 1000
      });
      setSessionCookie(req, res, token, true);
      void sendLifecycleEmail({
        user: userRecord,
        email: userRecord.email,
        kind: 'password_reset_confirmed',
        notifTitle: 'Palavra-passe redefinida',
        notifMessage: 'A sua palavra-passe foi redefinida com sucesso.',
        targetResource: 'profile/security',
        req
      });

      return res.json({
        success: true,
        user: sanitizeUser(userRecord),
        token,
        message: 'Palavra-passe redefinida e sessão iniciada com sucesso!'
      });
    } catch (err: any) {
      console.error('Erro em /api/auth/reset-password:', err);
      return res.status(500).json({ error: 'Falha ao redefinir palavra-passe.' });
    }
  });

  // Saved Resumes Persistence API (supports both backend-auth and Firebase-synced users)
  app.get('/api/resumes', (req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/resumes',
          details: 'Tentativa não autenticada de listar currículos guardados.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(401).json({ error: 'Conta inválida, removida ou suspensa.' });
      }
      const ownerUid = userRecord.id;
      const list = getCombinedUserResumes(userRecord);
      return res.json({ resumes: list, ownerUid });
    } catch (err: any) {
      console.error('Erro em GET /api/resumes:', err);
      return res.status(500).json({ error: 'Erro ao carregar currículos guardados.' });
    }
  });

  app.post('/api/auth/track-cv-activity', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(401).json({ error: 'Conta inválida ou suspensa.' });
      }
      const body = req.body || {};
      const delta = Math.max(0, Math.min(5, Math.round(Number(body.increment ?? 1) || 0)));
      if (delta > 0) {
        userRecord.totalCvGenerated = (userRecord.totalCvGenerated || 0) + delta;
        userRecord.updatedAt = new Date().toISOString();
        syncDuplicateBackendUsers(userRecord);
        persistAuthStore();
      }
      if (body.eventType === 'resume_started') {
        recordServerTelemetry({ type: 'resume_started' });
      } else if (body.eventType === 'word_exported') {
        recordServerTelemetry({
          type: 'word_exported',
          templateStyle: typeof body.templateStyle === 'string' ? body.templateStyle : undefined
        });
      }
      return res.json({
        success: true,
        totalCvGenerated: sanitizeUser(userRecord).totalCvGenerated
      });
    } catch (err: any) {
      console.error('Erro em POST /api/auth/track-cv-activity:', err);
      return res.status(500).json({ error: 'Falha ao registar atividade de currículo.' });
    }
  });

  app.post('/api/resumes', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: '/api/resumes',
          details: 'Tentativa não autenticada de gravar currículo no servidor.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(401).json({ error: 'Conta inválida, removida ou suspensa.' });
      }
      const ownerUid = userRecord.id;
      const { id, title, targetJob, updatedAt, data } = req.body || {};
      if (!id || !title || !data) {
        return res.status(400).json({ error: 'Dados do currículo incompletos.' });
      }
      if (!authStore.resumesByUser) {
        authStore.resumesByUser = {};
      }
      const existing = (authStore.resumesByUser[ownerUid] || []).filter((r) => r && r.id && r.id !== 'resume-default');
      const savedItem = {
        id: String(id).slice(0, 128),
        title: String(title).trim().slice(0, 150),
        targetJob: String(targetJob || 'Vaga Executiva').trim().slice(0, 180),
        updatedAt: String(updatedAt || new Date().toLocaleDateString('pt-PT')),
        data
      };

      const isAdminOwner =
        userRecord.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(userRecord.email || '').toLowerCase());
      const planQuota = getServerPlanQuota(userRecord.plan || 'free');
      const maxResumesLimit = Number(planQuota?.maxResumes);
      const isReplacingExisting = existing.some((r) => r.id === savedItem.id || r.title === savedItem.title);
      if (
        !isAdminOwner &&
        !isReplacingExisting &&
        !planQuota?.unlimited &&
        Number.isFinite(maxResumesLimit) &&
        maxResumesLimit >= 0 &&
        maxResumesLimit < 9999 &&
        existing.length >= maxResumesLimit
      ) {
        return res.status(402).json({
          error: `Limite de ${maxResumesLimit} currículo(s) guardado(s) no plano ${planQuota?.planName || userRecord.plan} atingido. Faça upgrade para guardar mais versões.`,
          quotaExceeded: true,
          maxResumes: maxResumesLimit
        });
      }

      authStore.resumesByUser[ownerUid] = [
        savedItem,
        ...existing.filter((r) => r.id !== savedItem.id && r.title !== savedItem.title)
      ].slice(0, 50);
      if (!isReplacingExisting) {
        userRecord.totalCvGenerated = (userRecord.totalCvGenerated || 0) + 1;
        recordServerTelemetry({ type: 'resume_started' });
      }
      userRecord.updatedAt = new Date().toISOString();
      syncDuplicateBackendUsers(userRecord);
      persistAuthStore();
      return res.status(201).json({
        success: true,
        resume: savedItem,
        totalCvGenerated: sanitizeUser(userRecord).totalCvGenerated
      });
    } catch (err: any) {
      console.error('Erro em POST /api/resumes:', err);
      return res.status(500).json({ error: 'Falha ao guardar currículo no servidor.' });
    }
  });

  app.patch('/api/resumes/:id', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: `/api/resumes/${String(req.params.id || '').slice(0, 60)}`,
          details: 'Tentativa não autenticada de renomear currículo.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(401).json({ error: 'Conta inválida, removida ou suspensa.' });
      }
      const ownerUid = userRecord.id;
      const resumeId = String(req.params.id || '').trim().slice(0, 128);
      const nextTitle = String(req.body?.title || '').trim().slice(0, 150);
      if (!resumeId || !nextTitle) {
        return res.status(400).json({ error: 'ID e novo nome do currículo são obrigatórios.' });
      }
      const nextUpdatedAt = String(req.body?.updatedAt || new Date().toLocaleDateString('pt-PT')).slice(0, 50);
      if (!authStore.resumesByUser) {
        authStore.resumesByUser = {};
      }
      const existingList = authStore.resumesByUser[ownerUid] || [];
      let updatedResume: any = null;
      authStore.resumesByUser[ownerUid] = existingList.map((r) => {
        if (r && r.id === resumeId) {
          updatedResume = { ...r, title: nextTitle, updatedAt: nextUpdatedAt };
          return updatedResume;
        }
        return r;
      });
      if (updatedResume) {
        userRecord.updatedAt = new Date().toISOString();
        syncDuplicateBackendUsers(userRecord);
        persistAuthStore();
      }
      return res.json({ success: true, resume: updatedResume });
    } catch (err: any) {
      console.error('Erro em PATCH /api/resumes/:id:', err);
      return res.status(500).json({ error: 'Falha ao alterar o nome do currículo no servidor.' });
    }
  });

  app.delete('/api/resumes/:id', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        appendServerAuditLog(req, {
          action: 'unauthorized_access_attempt',
          category: 'security',
          severity: 'warning',
          status: 'blocked',
          targetResource: `/api/resumes/${String(req.params.id || '').slice(0, 60)}`,
          details: 'Tentativa não autenticada de eliminar currículo.',
          metadata: { httpStatus: 401 }
        });
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRecord = resolveAuthenticatedUserRecord(payload);
      if (!userRecord || userRecord.status === 'suspended') {
        return res.status(401).json({ error: 'Conta inválida, removida ou suspensa.' });
      }
      const ownerUid = userRecord.id;
      const resumeId = String(req.params.id || '');
      if (authStore.resumesByUser && authStore.resumesByUser[ownerUid]) {
        authStore.resumesByUser[ownerUid] = authStore.resumesByUser[ownerUid].filter(
          (r) => r.id !== resumeId
        );
        persistAuthStore();
      }
      return res.json({ success: true });
    } catch (err: any) {
      console.error('Erro em DELETE /api/resumes/:id:', err);
      return res.status(500).json({ error: 'Falha ao remover currículo do servidor.' });
    }
  });

  app.get('/api/admin/users/:id/resumes', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const targetId = String(req.params.id || '').trim();
    const targetUser =
      authStore.users[targetId] ||
      Object.values(authStore.users).find((u) => u.id === targetId || u.firebaseUid === targetId);
    const lookupKey = targetUser?.id || targetId;
    const list = targetUser
      ? getCombinedUserResumes(targetUser)
      : Array.isArray(authStore.resumesByUser?.[lookupKey])
      ? authStore.resumesByUser[lookupKey].filter((r) => r && r.id && r.id !== 'resume-default')
      : [];
    return res.json({ resumes: list, ownerUid: lookupKey });
  });

  // Orders Persistence API for Backend-Authenticated users
  app.get('/api/orders', async (req, res) => {
    try {
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      if (userRec?.status === 'suspended') {
        return res.status(403).json({ error: 'Esta conta encontra-se suspensa.' });
      }
      let list = getCombinedUserOrders(userRec || payload.uid);
      if (userRec && stripeClient && (req.query.sync === '1' || list.length === 0)) {
        const reconciled = await reconcileStripeForUserRecord(userRec, { force: req.query.sync === '1' });
        list = reconciled.orders;
      }
      return res.json({ orders: list });
    } catch (err: any) {
      console.error('Erro em GET /api/orders:', err);
      return res.status(500).json({ error: 'Erro ao carregar faturas.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas requisições de pedido. Aguarde um minuto.' });
      }
      const authCtx = await resolvePaymentUserFromRequest(req);
      if (authCtx.errorStatus) {
        return res.status(authCtx.errorStatus).json({ error: authCtx.errorMessage });
      }
      const payload = authCtx.payload;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Sessão não autenticada.' });
      }
      const userRec = authCtx.userRecord || authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
      if (userRec?.status === 'suspended') {
        return res.status(403).json({ error: 'Esta conta encontra-se suspensa.' });
      }
      const ownerUid = userRec?.id || payload.uid;
      const isAdmin =
        userRec?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase());

      const bodyOrder = req.body || {};
      const cleanOrderId = String(bodyOrder.id || '').trim();
      const cleanOrderNumber = String(bodyOrder.orderNumber || '').trim();
      if (!cleanOrderId || !/^[a-zA-Z0-9_-]{3,128}$/.test(cleanOrderId) || !cleanOrderNumber || cleanOrderNumber.length > 60) {
        return res.status(400).json({ error: 'Dados ou identificador do pedido inválidos.' });
      }

      const plan: 'pro' | 'executive' = bodyOrder.plan === 'executive' ? 'executive' : 'pro';
      const billingCycle = normalizeServerCycle(bodyOrder.billingCycle);
      const rawPm = String(bodyOrder.paymentMethod || '').toLowerCase();
      const paymentMethod: 'pix' | 'multicaixa' | 'transfer' | 'card' =
        rawPm === 'pix'
          ? 'pix'
          : rawPm === 'multicaixa'
          ? 'multicaixa'
          : rawPm === 'transfer'
          ? 'transfer'
          : 'card';
      const requestedStatus = bodyOrder.status;

      // Non-admins cannot self-approve Pix/Multicaixa/Transfer payments as 'paid' or forge 'paid' orders without server/Stripe verification
      let verifiedStatus: 'pending' | 'paid' | 'refunded' | 'failed' = 'pending';
      if (isAdmin && ['paid', 'pending', 'refunded', 'failed'].includes(requestedStatus)) {
        verifiedStatus = requestedStatus;
      } else if (paymentMethod === 'card' && requestedStatus === 'paid') {
        const subId = typeof bodyOrder.stripeSubscriptionId === 'string' ? bodyOrder.stripeSubscriptionId : '';
        const existingOrders = getCombinedUserOrders(userRec || ownerUid);
        const alreadyVerifiedOnServer =
          existingOrders.some((o) => o?.stripeSubscriptionId === subId && o?.status === 'paid') ||
          Object.values(authStore.promoSessions || {}).some(
            (p: any) =>
              p?.subscriptionId === subId &&
              (p?.userId === ownerUid ||
                p?.userId === payload.uid ||
                String(p?.userEmail || '').toLowerCase() === String(userRec?.email || payload.email || '').toLowerCase())
          );

        if (alreadyVerifiedOnServer) {
          verifiedStatus = 'paid';
        } else if (stripeClient && subId.startsWith('sub_') && !subId.startsWith('sub_promo_')) {
          const sub = await stripeClient.subscriptions.retrieve(subId, { expand: ['latest_invoice'] }).catch(() => null);
          const latestInv = sub?.latest_invoice as any;
          const subCusId = typeof sub?.customer === 'string' ? sub.customer : (sub?.customer as any)?.id;
          const ownsSub =
            sub?.metadata?.userId === ownerUid ||
            sub?.metadata?.userId === payload.uid ||
            String(sub?.metadata?.userEmail || '').toLowerCase() === String(userRec?.email || payload.email || '').toLowerCase() ||
            (userRec?.stripeCustomerId && userRec.stripeCustomerId === subCusId);
          if (ownsSub && (sub?.status === 'active' || sub?.status === 'trialing' || latestInv?.status === 'paid')) {
            verifiedStatus = 'paid';
          }
        }
        if (verifiedStatus !== 'paid') {
          appendServerAuditLog(req, {
            actorUserId: ownerUid,
            actorEmail: userRec?.email || payload.email,
            actorRole: isAdmin ? 'admin' : 'user',
            action: 'unauthorized_access_attempt',
            category: 'subscription',
            severity: 'critical',
            status: 'blocked',
            targetResource: '/api/orders',
            details: `Tentativa bloqueada de criar pedido de cartão marcado como pago sem confirmação (${plan}/${billingCycle}).`,
            metadata: { httpStatus: 403, plan, paymentMethod }
          });
          return res.status(403).json({ error: 'Pagamento com cartão ainda não verificado pelo servidor.' });
        }
      }

      const pricing = resolveServerPlanPricing(plan, billingCycle, bodyOrder.couponCode);
      const currency = String(bodyOrder.currency || (paymentMethod === 'pix' ? 'BRL' : 'USD')).toUpperCase().slice(0, 10);
      const authoritativeAmount =
        currency === 'BRL'
          ? Math.round(pricing.finalPriceUSD * 5.4 * 100) / 100
          : pricing.finalPriceUSD;
      const computedAmount =
        typeof bodyOrder.amount === 'number' && Number.isFinite(bodyOrder.amount) && bodyOrder.amount >= 0
          ? isAdmin || verifiedStatus === 'paid'
            ? bodyOrder.amount
            : authoritativeAmount
          : authoritativeAmount;

      const sanitizedOrder = {
        id: String(bodyOrder.id).slice(0, 128),
        orderNumber: String(bodyOrder.orderNumber).slice(0, 60),
        userId: ownerUid,
        userName: String(bodyOrder.userName || userRec?.name || 'Cliente').slice(0, 120),
        userEmail: String(userRec?.email || payload.email || '').slice(0, 180),
        plan,
        billingCycle,
        amount: computedAmount,
        currency,
        paymentMethod,
        status: verifiedStatus,
        stripeSubscriptionId:
          typeof bodyOrder.stripeSubscriptionId === 'string' ? bodyOrder.stripeSubscriptionId.slice(0, 128) : undefined,
        stripePaymentIntentId:
          typeof bodyOrder.stripePaymentIntentId === 'string' ? bodyOrder.stripePaymentIntentId.slice(0, 128) : undefined,
        receiptUrl:
          typeof bodyOrder.receiptUrl === 'string' &&
          (bodyOrder.receiptUrl.startsWith('https://') || bodyOrder.receiptUrl.startsWith('/api/orders/'))
            ? bodyOrder.receiptUrl.slice(0, 500)
            : undefined,
        createdAt: typeof bodyOrder.createdAt === 'string' ? bodyOrder.createdAt.slice(0, 50) : new Date().toISOString(),
        notes: typeof bodyOrder.notes === 'string' ? bodyOrder.notes.slice(0, 500) : ''
      };

      upsertUserOrder(ownerUid, sanitizedOrder);
      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: payload.uid,
        actorEmail: sanitizedOrder.userEmail,
        actorRole: isAdmin ? 'admin' : 'user',
        action: 'payment_order_created',
        category: 'subscription',
        severity: 'info',
        status: 'success',
        targetResource: `orders/${sanitizedOrder.id}`,
        details: `Pedido ${sanitizedOrder.orderNumber} registado (${plan}/${billingCycle}, ${paymentMethod}, status=${verifiedStatus}).`,
        metadata: { plan, billingCycle, paymentMethod, status: verifiedStatus, amount: computedAmount, currency }
      });
      return res.status(201).json({ success: true, order: sanitizedOrder });
    } catch (err: any) {
      console.error('Erro em POST /api/orders:', err);
      return res.status(500).json({ error: 'Erro ao registar pedido no servidor.' });
    }
  });

  const MAX_PROOF_FILE_BYTES = 2 * 1024 * 1024;
  const MAX_MEMORY_PROOF_ENTRIES = 80;
  function compressBufferIfSmaller(buf: Buffer): { buffer: Buffer; compressed: boolean } {
    try {
      const gz = zlib.gzipSync(buf, { level: 9 });
      if (gz.length < buf.length * 0.96) {
        return { buffer: gz, compressed: true };
      }
    } catch {
      // keep raw buffer if gzip fails
    }
    return { buffer: buf, compressed: false };
  }
  function decompressBufferIfNeeded(buf: Buffer, compression?: string): Buffer {
    if (compression === 'gzip') {
      return zlib.gunzipSync(buf);
    }
    return buf;
  }
  function setBoundedMemoryProof<T>(map: Map<string, T>, key: string, value: T): void {
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    while (map.size > MAX_MEMORY_PROOF_ENTRIES) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }
  function matchesStoredProofOwner(
    meta: { ownerId?: string; ownerEmail?: string } | null | undefined,
    callerRec: BackendUserRecord,
    callerUid: string,
    callerEmail: string
  ): boolean {
    if (!meta) return false;
    const mId = String(meta.ownerId || '').trim();
    const mEmail = String(meta.ownerEmail || '').trim().toLowerCase();
    if (mEmail && callerEmail && mEmail === callerEmail) return true;
    if (
      mId &&
      (mId === callerUid ||
        mId === callerRec.id ||
        (callerRec.firebaseUid && mId === callerRec.firebaseUid))
    ) {
      return true;
    }
    return false;
  }
  const memoryPixReceipts = new Map<
    string,
    {
      mimeType: string;
      fileName: string;
      sha256: string;
      scannedAt: string;
      buffer: Buffer;
      compressed: boolean;
      ownerId?: string;
      ownerEmail?: string;
    }
  >();
  const memorySupportAttachments = new Map<
    string,
    {
      mimeType: string;
      originalName: string;
      sha256: string;
      scannedAt: string;
      buffer: Buffer;
      compressed: boolean;
      ownerId?: string;
      ownerEmail?: string;
    }
  >();
  const PIX_RECEIPT_MIME_EXT: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'application/pdf': 'pdf'
  };
  const CANONICAL_SAFE_MIME: Record<string, string> = {
    'image/png': 'image/png',
    'image/jpeg': 'image/jpeg',
    'image/jpg': 'image/jpeg',
    'image/webp': 'image/webp',
    'application/pdf': 'application/pdf'
  };

  function validateReceiptMagicBytes(mimeType: string, buffer: Buffer): boolean {
    if (buffer.length < 32) return false;
    if (mimeType === 'image/png') {
      const hasSig =
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a;
      const hasIhdr = buffer.subarray(12, 16).toString('ascii') === 'IHDR';
      const hasIend = buffer.includes(Buffer.from('IEND', 'ascii'));
      return hasSig && hasIhdr && hasIend;
    }
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      const hasSoi = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const tailStart = Math.max(0, buffer.length - 64);
      const hasEoi = buffer.subarray(tailStart).includes(Buffer.from([0xff, 0xd9]));
      return hasSoi && hasEoi;
    }
    if (mimeType === 'image/webp') {
      const hasRiff =
        buffer.length >= 16 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';
      if (!hasRiff) return false;
      const riffSize = buffer.readUInt32LE(4) + 8;
      return riffSize <= buffer.length + 16 && riffSize >= 16;
    }
    if (mimeType === 'application/pdf') {
      const head = buffer.subarray(0, 8).toString('ascii');
      if (!/^%PDF-[12]\./.test(head)) return false;
      const tail = buffer.subarray(Math.max(0, buffer.length - 1024)).toString('ascii');
      return tail.includes('%%EOF');
    }
    return false;
  }

  function scanUploadedProofBuffer(
    rawMimeType: unknown,
    rawBase64: unknown,
    originalName?: unknown,
    req?: express.Request
  ): {
    ok: boolean;
    buffer?: Buffer;
    mimeType?: string;
    ext?: string;
    fileName?: string;
    size?: number;
    sha256?: string;
    scannedAt?: string;
    error?: string;
  } {
    const rawMime = String(rawMimeType || '').toLowerCase().trim();
    const canonicalMime = CANONICAL_SAFE_MIME[rawMime];
    const ext = canonicalMime ? PIX_RECEIPT_MIME_EXT[canonicalMime] : undefined;
    if (!canonicalMime || !ext || typeof rawBase64 !== 'string' || !rawBase64.trim()) {
      return { ok: false, error: 'Formato inválido. Apenas PDF ou imagem (PNG, JPG, WebP).' };
    }
    const stripped = rawBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!stripped || stripped.length > Math.ceil(MAX_PROOF_FILE_BYTES * 1.4) || !/^[A-Za-z0-9+/=]+$/.test(stripped)) {
      return { ok: false, error: 'Ficheiro inválido ou corrompido (codificação rejeitada).' };
    }
    const buffer = Buffer.from(stripped, 'base64');
    if (buffer.length < 32 || buffer.length >= MAX_PROOF_FILE_BYTES) {
      return { ok: false, error: 'O comprovativo deve ter entre 32 bytes e 2 MB.' };
    }

    const rejectThreat = (reason: string, publicMessage: string) => {
      recordBlockedUploadAttempt(req || null, {
        reason,
        mimeType: canonicalMime,
        fileName: typeof originalName === 'string' ? originalName : undefined
      });
      return { ok: false, error: publicMessage };
    };

    if (!validateReceiptMagicBytes(canonicalMime, buffer)) {
      return rejectThreat(
        'Estrutura binária inválida ou incompatível com o tipo declarado',
        'Ficheiro bloqueado: o conteúdo real não corresponde a uma imagem ou PDF íntegro.'
      );
    }

    const ascii = buffer.toString('latin1');
    // 1. EICAR standard antivirus test string
    if (ascii.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')) {
      return rejectThreat(
        'Assinatura de vírus/teste EICAR detetada',
        'Ficheiro bloqueado pela proteção antivírus.'
      );
    }
    // 2. Embedded executable / script headers
    if (
      ascii.includes('This program cannot be run in DOS mode') ||
      buffer.subarray(0, 4).toString('latin1') === '\x7fELF' ||
      (buffer[0] === 0x4d && buffer[1] === 0x5a) ||
      (buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa) ||
      (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) ||
      ascii.slice(0, 32).startsWith('#!/')
    ) {
      return rejectThreat(
        'Executável ou arquivo compactado embutido detetado',
        'Ficheiro bloqueado por conter assinatura de código executável ou arquivo não permitido.'
      );
    }
    // 3. Polyglot web/XSS script injection inside images or PDFs
    const lowerSample = ascii.toLowerCase();
    const xssPatterns = [
      '<script',
      '<!doctype html',
      '<html',
      '<svg',
      '<?php',
      'javascript:',
      'onerror=',
      'onload=',
      'eval(atob('
    ];
    for (const pat of xssPatterns) {
      if (lowerSample.includes(pat)) {
        return rejectThreat(
          `Conteúdo ativo/web suspeito detetado (${pat})`,
          'Ficheiro bloqueado por conter código web ou script não permitido.'
        );
      }
    }
    // 4. PDF active-content & exploit scanning (blocks JS, launch, embedded executables, auto-actions)
    if (canonicalMime === 'application/pdf') {
      const dangerousPdfTokens: Array<{ regex: RegExp; label: string }> = [
        { regex: /\/JavaScript\b/i, label: 'PDF /JavaScript' },
        { regex: /\/JS[\s(<[\r\n]/i, label: 'PDF /JS' },
        { regex: /\/Launch\b/i, label: 'PDF /Launch' },
        { regex: /\/OpenAction\b/i, label: 'PDF /OpenAction' },
        { regex: /\/AA[\s(<[\r\n]/i, label: 'PDF /AA (AutoAction)' },
        { regex: /\/EmbeddedFile\b/i, label: 'PDF /EmbeddedFile' },
        { regex: /\/EmbeddedFiles\b/i, label: 'PDF /EmbeddedFiles' },
        { regex: /\/RichMedia\b/i, label: 'PDF /RichMedia' },
        { regex: /\/XFA\b/i, label: 'PDF /XFA' },
        { regex: /\/SubmitForm\b/i, label: 'PDF /SubmitForm' },
        { regex: /\/ImportData\b/i, label: 'PDF /ImportData' },
        { regex: /\/GoToE\b/i, label: 'PDF /GoToE' }
      ];
      for (const tok of dangerousPdfTokens) {
        if (tok.regex.test(ascii)) {
          return rejectThreat(
            `Conteúdo ativo perigoso detetado em PDF (${tok.label})`,
            'PDF bloqueado pela proteção de segurança: contém scripts, ações automáticas ou ficheiros embutidos não permitidos. Envie uma foto/captura de ecrã ou PDF simples do banco.'
          );
        }
      }
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const safeName = sanitizeAttachmentDownloadName(originalName, ext);
    return {
      ok: true,
      buffer,
      mimeType: canonicalMime,
      ext,
      fileName: safeName,
      size: buffer.length,
      sha256,
      scannedAt: new Date().toISOString()
    };
  }

  function applySafeReceiptHeaders(
    res: express.Response,
    opts: { mimeType: string; fileName: string; wantsDownload: boolean; sha256?: string }
  ) {
    const safeMime = CANONICAL_SAFE_MIME[String(opts.mimeType || '').toLowerCase()] || 'application/octet-stream';
    const ext = PIX_RECEIPT_MIME_EXT[safeMime] || 'bin';
    const safeFileName = sanitizeAttachmentDownloadName(opts.fileName, ext);
    res.setHeader('Content-Type', safeMime);
    res.setHeader(
      'Content-Disposition',
      `${opts.wantsDownload ? 'attachment' : 'inline'}; filename="${safeFileName}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox; frame-ancestors 'self'");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Receipt-Scan-Status', 'clean');
    if (opts.sha256) {
      res.setHeader('X-Receipt-SHA256', opts.sha256);
    }
  }

  function resolveReceiptPath(receiptsDir: string, filename: string): string | null {
    const resolvedDir = path.resolve(receiptsDir);
    const candidate = path.resolve(resolvedDir, filename);
    if (!candidate.startsWith(resolvedDir + path.sep)) return null;
    return candidate;
  }

  function sanitizeAttachmentDownloadName(rawName: unknown, ext: string): string {
    const base = String(rawName || '')
      .trim()
      .replace(/[^\w.\-() ]+/g, '_')
      .slice(0, 120);
    if (!base) return `comprovativo.${ext}`;
    if (base.toLowerCase().endsWith(`.${ext}`)) return base;
    return `${base.replace(/\.+$/, '')}.${ext}`;
  }

  function storePixReceiptFile(
    orderId: string,
    mimeType: unknown,
    base64Data: unknown,
    req?: express.Request,
    originalName?: unknown,
    owner?: { ownerId?: string; ownerEmail?: string }
  ): {
    ok: boolean;
    receiptUrl?: string;
    mimeType?: string;
    fileName?: string;
    size?: number;
    sha256?: string;
    scannedAt?: string;
    error?: string;
  } {
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
      return { ok: false, error: 'Identificador de pedido inválido.' };
    }
    const scan = scanUploadedProofBuffer(mimeType, base64Data, originalName, req);
    if (!scan.ok || !scan.buffer || !scan.mimeType || !scan.ext || !scan.sha256 || !scan.scannedAt) {
      return { ok: false, error: scan.error || 'Comprovativo inválido ou bloqueado.' };
    }

    const ownerId = owner?.ownerId ? String(owner.ownerId).trim().slice(0, 128) : undefined;
    const ownerEmail = owner?.ownerEmail ? String(owner.ownerEmail).trim().toLowerCase().slice(0, 180) : undefined;
    const storedPayload = compressBufferIfSmaller(scan.buffer);
    setBoundedMemoryProof(memoryPixReceipts, orderId, {
      mimeType: scan.mimeType,
      fileName: scan.fileName || `comprovativo-${orderId}.${scan.ext}`,
      sha256: scan.sha256,
      scannedAt: scan.scannedAt,
      buffer: storedPayload.buffer,
      compressed: storedPayload.compressed,
      ownerId,
      ownerEmail
    });
    try {
      const receiptsDir = path.resolve(AUTH_DATA_DIR, 'receipts');
      if (!fs.existsSync(receiptsDir)) {
        fs.mkdirSync(receiptsDir, { recursive: true });
      }
      const diskFileName = storedPayload.compressed ? `${orderId}.${scan.ext}.gz` : `${orderId}.${scan.ext}`;
      const binPath = resolveReceiptPath(receiptsDir, diskFileName);
      const metaPath = resolveReceiptPath(receiptsDir, `${orderId}.meta.json`);
      if (binPath && metaPath) {
        fs.writeFileSync(binPath, storedPayload.buffer, { mode: 0o600 });
        fs.writeFileSync(
          metaPath,
          JSON.stringify({
            mimeType: scan.mimeType,
            ext: scan.ext,
            fileName: scan.fileName,
            sha256: scan.sha256,
            size: scan.size,
            storedSize: storedPayload.buffer.length,
            compression: storedPayload.compressed ? 'gzip' : 'none',
            ...(ownerId ? { ownerId } : {}),
            ...(ownerEmail ? { ownerEmail } : {}),
            scanStatus: 'clean',
            scannedAt: scan.scannedAt
          }),
          { mode: 0o600 }
        );
      }
    } catch {
      // serverless read-only fallback uses memoryPixReceipts
    }
    return {
      ok: true,
      receiptUrl: `/api/orders/${orderId}/receipt`,
      mimeType: scan.mimeType,
      fileName: scan.fileName,
      size: scan.size,
      sha256: scan.sha256,
      scannedAt: scan.scannedAt
    };
  }

  function storeSupportAttachmentFile(
    attachmentId: string,
    mimeType: unknown,
    base64Data: unknown,
    originalName?: unknown,
    req?: express.Request,
    owner?: { ownerId?: string; ownerEmail?: string }
  ): {
    ok: boolean;
    attachmentUrl?: string;
    attachmentName?: string;
    attachmentMimeType?: string;
    attachmentSize?: number;
    attachmentSha256?: string;
    error?: string;
  } {
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(attachmentId)) {
      return { ok: false, error: 'Identificador de anexo inválido.' };
    }
    const scan = scanUploadedProofBuffer(mimeType, base64Data, originalName, req);
    if (!scan.ok || !scan.buffer || !scan.mimeType || !scan.ext || !scan.sha256 || !scan.scannedAt) {
      return { ok: false, error: scan.error || 'Comprovativo inválido ou bloqueado.' };
    }

    const ownerId = owner?.ownerId ? String(owner.ownerId).trim().slice(0, 128) : undefined;
    const ownerEmail = owner?.ownerEmail ? String(owner.ownerEmail).trim().toLowerCase().slice(0, 180) : undefined;
    const safeName = scan.fileName || `comprovativo.${scan.ext}`;
    const storedPayload = compressBufferIfSmaller(scan.buffer);
    setBoundedMemoryProof(memorySupportAttachments, attachmentId, {
      mimeType: scan.mimeType,
      originalName: safeName,
      sha256: scan.sha256,
      scannedAt: scan.scannedAt,
      buffer: storedPayload.buffer,
      compressed: storedPayload.compressed,
      ownerId,
      ownerEmail
    });

    try {
      const attachDir = path.resolve(AUTH_DATA_DIR, 'support-attachments');
      if (!fs.existsSync(attachDir)) {
        fs.mkdirSync(attachDir, { recursive: true });
      }
      const diskFileName = storedPayload.compressed
        ? `${attachmentId}.${scan.ext}.gz`
        : `${attachmentId}.${scan.ext}`;
      const binPath = resolveReceiptPath(attachDir, diskFileName);
      const metaPath = resolveReceiptPath(attachDir, `${attachmentId}.meta.json`);
      if (binPath && metaPath) {
        fs.writeFileSync(binPath, storedPayload.buffer, { mode: 0o600 });
        fs.writeFileSync(
          metaPath,
          JSON.stringify({
            mimeType: scan.mimeType,
            ext: scan.ext,
            originalName: safeName,
            size: scan.size,
            storedSize: storedPayload.buffer.length,
            compression: storedPayload.compressed ? 'gzip' : 'none',
            ...(ownerId ? { ownerId } : {}),
            ...(ownerEmail ? { ownerEmail } : {}),
            sha256: scan.sha256,
            scanStatus: 'clean',
            scannedAt: scan.scannedAt
          }),
          { mode: 0o600 }
        );
      }
    } catch {
      // read-only container fallback uses memorySupportAttachments
    }

    return {
      ok: true,
      attachmentUrl: `/api/support-chat/attachments/${attachmentId}`,
      attachmentName: safeName,
      attachmentMimeType: scan.mimeType,
      attachmentSize: scan.size,
      attachmentSha256: scan.sha256
    };
  }

  app.post('/api/orders/:orderId/receipt', (req, res) => {
    try {
      if (!checkUploadRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados uploads. Aguarde um minuto.' });
      }
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária.' });
      }
      const orderId = String(req.params.orderId || '').trim();
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
        return res.status(400).json({ error: 'Identificador de pedido inválido.' });
      }
      const callerRec = resolveAuthenticatedUserRecord(payload);
      if (callerRec?.status === 'suspended') {
        return res.status(403).json({ error: 'Esta conta encontra-se suspensa.' });
      }
      const combinedOrders = getCombinedUserOrders(callerRec || payload.uid);
      let order = combinedOrders.find((o) => o?.id === orderId) || null;
      if (!order && callerRec?.email) {
        const cleanEmail = String(callerRec.email).trim().toLowerCase();
        const found = findOrderByIdAcrossStore(orderId);
        if (found && String(found.userEmail || '').trim().toLowerCase() === cleanEmail) {
          order = found;
        }
      }
      if (!order) {
        return res.status(404).json({ error: 'Pedido não encontrado.' });
      }
      const { mimeType, base64Data, fileName } = req.body || {};
      const stored = storePixReceiptFile(orderId, mimeType, base64Data, req, fileName, {
        ownerId: callerRec?.id || payload.uid,
        ownerEmail: callerRec?.email || order.userEmail
      });
      if (!stored.ok || !stored.receiptUrl) {
        return res.status(400).json({ error: stored.error || 'Comprovante inválido ou bloqueado pela verificação de segurança.' });
      }

      order.receiptUrl = stored.receiptUrl;
      order.receiptMimeType = stored.mimeType;
      order.receiptFileName = stored.fileName;
      order.receiptSize = stored.size;
      order.receiptSha256 = stored.sha256;
      order.receiptScanStatus = 'clean';
      order.receiptScannedAt = stored.scannedAt;
      order.updatedAt = new Date().toISOString();
      persistAuthStore();

      return res.json({
        success: true,
        receiptUrl: stored.receiptUrl,
        receiptScanStatus: 'clean',
        receiptSha256: stored.sha256,
        receiptSize: stored.size
      });
    } catch (err) {
      console.error('Erro em POST /api/orders/:orderId/receipt:', err);
      return res.status(500).json({ error: 'Falha ao guardar o comprovante.' });
    }
  });

  app.get('/api/orders/:orderId/receipt', async (req, res) => {
    try {
      const authRes = await resolveSupportUserFromRequest(req, 'Sessão não autenticada.');
      if (!authRes.userRec || !authRes.uid) {
        return res.status(authRes.status || 401).json({ error: authRes.error || 'Sessão não autenticada.' });
      }
      const orderId = String(req.params.orderId || '').trim();
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(orderId)) {
        return res.status(400).json({ error: 'Identificador inválido.' });
      }
      const callerRec = authRes.userRec;
      if (callerRec.status === 'suspended') {
        return res.status(403).json({ error: 'Esta conta encontra-se suspensa.' });
      }
      const callerEmail = String(callerRec.email || authRes.email || '').trim().toLowerCase();
      const isAdmin =
        callerRec.role === 'admin' || ADMIN_EMAILS_BACKEND.has(callerEmail);
      const targetOrderUrl = `/api/orders/${orderId}/receipt`;
      const ownsOrder =
        getCombinedUserOrders(callerRec || authRes.uid).some((o) => o?.id === orderId) ||
        Object.values(authStore.supportChats || {}).some((th) => {
          if (!th || !Array.isArray(th.messages)) return false;
          const belongsToCaller =
            th.userId === authRes.uid ||
            th.id === authRes.uid ||
            th.userId === callerRec.id ||
            th.id === callerRec.id ||
            (callerRec.firebaseUid &&
              (th.userId === callerRec.firebaseUid || th.firebaseUid === callerRec.firebaseUid || th.id === callerRec.firebaseUid)) ||
            (callerEmail && String(th.userEmail || '').trim().toLowerCase() === callerEmail);
          return belongsToCaller && th.messages.some((m) => m?.attachmentUrl === targetOrderUrl);
        });

      const wantsDownload = req.query.download === '1' || req.query.download === 'true';
      const mem = memoryPixReceipts.get(orderId);
      if (mem) {
        if (!isAdmin && !ownsOrder && !matchesStoredProofOwner(mem, callerRec, authRes.uid, callerEmail)) {
          return res.status(403).json({ error: 'Acesso negado ao comprovante.' });
        }
        applySafeReceiptHeaders(res, {
          mimeType: mem.mimeType,
          fileName: mem.fileName,
          wantsDownload,
          sha256: mem.sha256
        });
        return res.send(decompressBufferIfNeeded(mem.buffer, mem.compressed ? 'gzip' : 'none'));
      }

      const receiptsDir = path.resolve(AUTH_DATA_DIR, 'receipts');
      const metaPath = resolveReceiptPath(receiptsDir, `${orderId}.meta.json`);
      if (metaPath && fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (!isAdmin && !ownsOrder && !matchesStoredProofOwner(meta, callerRec, authRes.uid, callerEmail)) {
          return res.status(403).json({ error: 'Acesso negado ao comprovante.' });
        }
        const safeMime = CANONICAL_SAFE_MIME[String(meta.mimeType || '').toLowerCase()] || '';
        const safeExt = safeMime ? PIX_RECEIPT_MIME_EXT[safeMime] : '';
        const isGz = meta.compression === 'gzip';
        const filePath = safeExt
          ? resolveReceiptPath(receiptsDir, isGz ? `${orderId}.${safeExt}.gz` : `${orderId}.${safeExt}`)
          : null;
        if (filePath && fs.existsSync(filePath)) {
          applySafeReceiptHeaders(res, {
            mimeType: safeMime,
            fileName: meta.fileName || `comprovativo-${orderId}.${safeExt}`,
            wantsDownload,
            sha256: meta.sha256
          });
          return res.send(decompressBufferIfNeeded(fs.readFileSync(filePath), isGz ? 'gzip' : 'none'));
        }
      }

      return res.status(404).json({ error: 'Comprovante não encontrado.' });
    } catch (err) {
      console.error('Erro em GET /api/orders/:orderId/receipt:', err);
      return res.status(500).json({ error: 'Erro ao carregar comprovante.' });
    }
  });

  // -------------------------------------------------------------
  // 9. PRODUCTION ADMIN BACKOFFICE & PUBLIC CONFIG API
  // -------------------------------------------------------------
  function requireAdminSession(req: express.Request, res: express.Response) {
    const token = extractTokenFromRequest(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      appendServerAuditLog(req, {
        action: 'unauthorized_access_attempt',
        category: 'security',
        severity: 'warning',
        status: 'blocked',
        targetResource: req.originalUrl || '/api/admin',
        details: 'Tentativa não autenticada de acesso a rota administrativa protegida.',
        metadata: { httpStatus: 401, method: req.method }
      });
      res.status(401).json({ error: 'Sessão administrativa não autenticada.' });
      return null;
    }
    const userRec = resolveAuthenticatedUserRecord(payload);
    if (userRec?.status === 'suspended') {
      appendServerAuditLog(req, {
        actorUserId: payload.uid,
        actorEmail: payload.email,
        actorRole: userRec.role,
        action: 'unauthorized_access_attempt',
        category: 'security',
        severity: 'critical',
        status: 'blocked',
        targetResource: req.originalUrl || '/api/admin',
        details: 'Conta suspensa tentou executar ação administrativa.',
        metadata: { httpStatus: 403, method: req.method }
      });
      res.status(403).json({ error: 'Conta administrativa suspensa.' });
      return null;
    }
    const cleanEmail = String(payload.email || userRec?.email || '').trim().toLowerCase();
    const isRootAdmin = Boolean(cleanEmail && ADMIN_EMAILS_BACKEND.has(cleanEmail));
    const isAdm =
      isRootAdmin ||
      (userRec ? userRec.role === 'admin' : payload.role === 'admin');
    if (!isAdm) {
      appendServerAuditLog(req, {
        actorUserId: payload.uid,
        actorEmail: payload.email,
        actorRole: 'user',
        action: 'unauthorized_access_attempt',
        category: 'security',
        severity: 'critical',
        status: 'blocked',
        targetResource: req.originalUrl || '/api/admin',
        details: 'Utilizador padrão tentou aceder a recurso restrito de administração (escalação de privilégios bloqueada).',
        metadata: { httpStatus: 403, method: req.method }
      });
      res.status(403).json({ error: 'Acesso restrito a administradores.' });
      return null;
    }
    return payload;
  }

  async function requireAdminSessionAsync(req: express.Request, res: express.Response) {
    const token = extractTokenFromRequest(req);
    const hmacPayload = token ? verifySessionToken(token) : null;
    if (hmacPayload) {
      return requireAdminSession(req, res);
    }
    const authRes = await resolveSupportUserFromRequest(req, 'Sessão administrativa não autenticada.');
    if (!authRes.userRec || !authRes.uid) {
      res.status(authRes.status || 401).json({ error: authRes.error || 'Sessão administrativa não autenticada.' });
      return null;
    }
    if (authRes.userRec.status === 'suspended') {
      res.status(403).json({ error: 'Conta administrativa suspensa.' });
      return null;
    }
    const cleanEmail = String(authRes.userRec.email || authRes.email || '').trim().toLowerCase();
    const isRootAdmin = Boolean(cleanEmail && ADMIN_EMAILS_BACKEND.has(cleanEmail));
    const isAdm = isRootAdmin || authRes.userRec.role === 'admin';
    if (!isAdm) {
      res.status(403).json({ error: 'Acesso restrito a administradores.' });
      return null;
    }
    return {
      uid: authRes.uid,
      email: cleanEmail,
      role: 'admin' as const,
      name: authRes.userRec.name,
      plan: authRes.userRec.plan,
      creditsRemaining: authRes.userRec.creditsRemaining,
      iat: Date.now(),
      exp: Date.now() + 3600_000
    };
  }

  // Public runtime config (non-sensitive frontend settings, plans, banners, templates, snippets, locales)
  app.get('/api/public/config', async (_req, res) => {
    await syncPublicConfigFromFirestore(false).catch(() => {});
    const cfg = authStore.adminConfig || {};
    return res.json({
      editablePlans: cfg.editablePlans || null,
      platformGovernance: cfg.platformGovernance || null,
      systemBanners: cfg.systemBanners || null,
      adminTemplates: cfg.adminTemplates || null,
      professionSnippets: cfg.professionSnippets || null,
      systemLocales: cfg.systemLocales || null,
      planQuotas: cfg.planQuotas || null
    });
  });

  // Public active coupons validation & usage tracking (only exposes active non-expired vouchers)
  app.get('/api/coupons/public', async (req, res) => {
    const fbToken = extractFirebaseIdTokenFromRequest(req);
    if (fbToken) {
      await syncCouponsFromFirestore(fbToken, false);
    }
    const now = Date.now();
    const activeCoupons = (authStore.coupons || [])
      .filter((c) => {
        if (!c?.active) return false;
        const expMs = c.expiresAt ? Date.parse(String(c.expiresAt)) : NaN;
        if (Number.isFinite(expMs) && expMs < now) return false;
        if (Number(c.maxUses) > 0 && Number(c.usedCount) >= Number(c.maxUses)) return false;
        if (Number(c.discountPercent) <= 0) return false;
        return true;
      })
      .map((c) => sanitizePublicCoupon(c))
      .filter(Boolean);
    return res.json({ coupons: activeCoupons });
  });

  // Authoritative read-only coupon validation (NEVER increments usedCount on preview/apply)
  app.post('/api/coupons/validate', async (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ valid: false, error: 'Demasiadas tentativas. Aguarde um minuto.' });
      }
      const codeClean = String(req.body?.code || '').trim().toUpperCase();
      if (!codeClean) {
        return res.status(400).json({ valid: false, reason: 'invalid', error: 'Informe um código de cupom.' });
      }
      const fbToken = extractFirebaseIdTokenFromRequest(req);
      if (fbToken) {
        await syncCouponsFromFirestore(fbToken, false);
      }
      let evaluation = evaluateCouponCandidate(codeClean);
      if (evaluation.status === 'invalid' && fbToken) {
        await syncCouponsFromFirestore(fbToken, true);
        evaluation = evaluateCouponCandidate(codeClean);
      }
      if (evaluation.status === 'applied' && evaluation.coupon) {
        return res.json({
          valid: true,
          reason: 'applied',
          coupon: sanitizePublicCoupon(evaluation.coupon)
        });
      }
      return res.json({
        valid: false,
        reason: evaluation.status,
        error: evaluation.error || 'Cupom inválido ou indisponível.'
      });
    } catch {
      return res.status(500).json({ valid: false, error: 'Erro ao validar o cupom.' });
    }
  });

  app.post('/api/coupons/:id/use', (req, res) => {
    try {
      if (!checkPaymentRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados pedidos. Aguarde um minuto.' });
      }
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload?.uid) {
        return res.status(401).json({ error: 'Autenticação necessária para utilizar cupom.' });
      }
      const couponId = String(req.params.id || '');
      const list = authStore.coupons || [];
      const idx = list.findIndex((c) => c.id === couponId && c.active);
      if (idx < 0) {
        return res.status(404).json({ error: 'Cupom não encontrado ou inativo.' });
      }
      const expMs = list[idx].expiresAt ? Date.parse(String(list[idx].expiresAt)) : NaN;
      if (Number.isFinite(expMs) && expMs < Date.now()) {
        return res.status(409).json({ error: 'Este cupom já expirou.' });
      }
      const curUsed = Number(list[idx].usedCount) || 0;
      const maxUses = Number(list[idx].maxUses) || 0;
      if (maxUses > 0 && curUsed >= maxUses) {
        return res.status(409).json({ error: 'Este cupom já atingiu o limite máximo de utilizações.' });
      }
      list[idx].usedCount = curUsed + 1;
      list[idx].updatedAt = new Date().toISOString();
      persistAuthStore();
      return res.json({ success: true, coupon: sanitizePublicCoupon(list[idx]) });
    } catch {
      return res.status(500).json({ error: 'Erro ao atualizar uso do cupom.' });
    }
  });

  // Error telemetry intake from client (rate-limited & scrubbed of credentials)
  app.post('/api/error-logs', (req, res) => {
    try {
      if (!checkTelemetryRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados registos de erro. Aguarde um minuto.' });
      }
      const log = req.body || {};
      if (!log.errorMessage) {
        return res.status(400).json({ error: 'errorMessage obrigatório.' });
      }
      const rawLogId =
        typeof log.id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(log.id.trim())
          ? log.id.trim()
          : `err-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const parsedTs = typeof log.timestamp === 'string' ? Date.parse(log.timestamp) : NaN;
      const entry = {
        id: rawLogId,
        timestamp: Number.isFinite(parsedTs) ? new Date(parsedTs).toISOString() : new Date().toISOString(),
        userEmail: sanitizeTelemetryText(log.userEmail || '', 180),
        operationType: sanitizeTelemetryText(log.operationType || 'unknown', 80),
        errorMessage: scrubMonitorText(sanitizeTelemetryText(log.errorMessage, 1000), 1000),
        modelUsed: sanitizeTelemetryText(log.modelUsed || 'n/a', 80),
        resolved: false
      };
      authStore.errorLogs = [entry, ...(authStore.errorLogs || [])].slice(0, 100);
      persistAuthStore();
      return res.status(201).json({ success: true, log: entry });
    } catch {
      return res.status(500).json({ error: 'Erro ao registar log.' });
    }
  });

  // Authenticated user GDPR submission endpoint
  app.post('/api/gdpr/request', (req, res) => {
    try {
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload) {
        return res.status(401).json({ error: 'Autenticação necessária para submeter pedido RGPD.' });
      }
      const { requestType, notes } = req.body || {};
      if (!['export_data', 'delete_account'].includes(requestType)) {
        return res.status(400).json({ error: 'Tipo de pedido RGPD inválido.' });
      }
      const reqItem = {
        id: `gdpr-${Date.now()}`,
        userId: payload.uid,
        userEmail: payload.email,
        requestType,
        status: 'pending',
        requestedAt: new Date().toISOString(),
        notes: notes ? String(notes).slice(0, 400) : 'Solicitação submetida pelo titular da conta.'
      };
      authStore.gdprRequests = [reqItem, ...(authStore.gdprRequests || [])].slice(0, 100);
      persistAuthStore();
      return res.status(201).json({ success: true, request: reqItem });
    } catch {
      return res.status(500).json({ error: 'Erro ao registar pedido RGPD.' });
    }
  });

  // Security Audit Logs Intake & Retrieval
  app.post('/api/audit-logs', (req, res) => {
    try {
      if (!checkTelemetryRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados registos de auditoria. Aguarde um minuto.' });
      }
      const token = extractTokenFromRequest(req);
      const payload = token ? verifySessionToken(token) : null;
      const body = req.body || {};

      if (!body.action || !body.targetResource || !body.details) {
        return res.status(400).json({ error: 'action, targetResource e details são obrigatórios.' });
      }

      const requestedAction = String(body.action);
      if (!AUDIT_ALLOWED_ACTIONS.has(requestedAction)) {
        return res.status(400).json({ error: 'Ação de auditoria não reconhecida.' });
      }

      const isAdminCaller = Boolean(
        payload &&
          (payload.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase()))
      );

      // Unauthenticated requests may only log blocked/unauthorized security attempts
      if (!payload && requestedAction !== 'unauthorized_access_attempt' && requestedAction !== 'cv_export_blocked_unauthorized') {
        return res.status(401).json({ error: 'Autenticação necessária para registar esta ação de auditoria.' });
      }

      const entry = appendServerAuditLog(req, {
        id: typeof body.id === 'string' ? body.id : undefined,
        timestamp: typeof body.timestamp === 'string' ? body.timestamp : undefined,
        actorUserId: payload?.uid || 'anonymous',
        actorEmail: payload?.email || 'anonymous',
        actorRole: payload ? (isAdminCaller ? 'admin' : 'user') : 'anonymous',
        action:
          !isAdminCaller && ['admin_user_modified', 'impersonation_event', 'payment_order_status_changed'].includes(requestedAction)
            ? 'unauthorized_access_attempt'
            : requestedAction,
        category: AUDIT_ALLOWED_CATEGORIES.has(body.category) ? body.category : 'security',
        severity: AUDIT_ALLOWED_SEVERITIES.has(body.severity) ? body.severity : 'info',
        status: AUDIT_ALLOWED_STATUSES.has(body.status) ? body.status : 'success',
        targetResource: String(body.targetResource),
        details: String(body.details),
        metadata: body.metadata
      });

      return res.status(201).json({ success: true, log: entry });
    } catch {
      return res.status(500).json({ error: 'Erro ao gravar log de auditoria.' });
    }
  });

  app.get('/api/audit-logs/me', (req, res) => {
    const token = extractTokenFromRequest(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload?.uid) {
      return res.status(401).json({ error: 'Sessão não autenticada.' });
    }
    const own = (authStore.auditLogs || [])
      .filter((item) => item?.actorUserId === payload.uid)
      .slice(0, 60);
    return res.json({ auditLogs: own });
  });

  app.get('/api/admin/audit-logs', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    return res.json({ auditLogs: authStore.auditLogs || [] });
  });

  // Public Telemetry Intake (Visits, Live Presence Heartbeat, Pages, Clicks, Geo/IP, Funnel, UX Feedback, Exports)
  app.post('/api/telemetry/event', async (req, res) => {
    try {
      if (!checkTelemetryRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados eventos de telemetria.' });
      }
      const body = req.body || {};
      const type = String(body.type || '');
      const uaParsed = parseUserAgentFallback(String(req.headers['user-agent'] || ''));
      const ip = getClientIp(req);
      const hasEdgeCountryHeader = Boolean(
        req.headers['x-vercel-ip-country'] ||
          req.headers['cf-ipcountry'] ||
          req.headers['x-appengine-country']
      );
      let ipGeo = isPublicRoutableIp(ip) ? getCachedIpGeo(ip) : null;
      if (!ipGeo && isPublicRoutableIp(ip) && (type === 'visit' || type === 'heartbeat' || type === 'session_registered')) {
        ipGeo = await Promise.race([
          lookupIpGeoCached(ip),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), hasEdgeCountryHeader ? 500 : 1100))
        ]);
      }
      const geo = resolveClientGeo(req, body.countryHint, body.timezone, ipGeo);

      // Verify caller identity strictly from server token (never trust client-sent role/email)
      let verifiedUserType: 'guest' | 'free' | 'paid' | 'admin' = 'guest';
      let verifiedEmail: string | undefined;
      let verifiedName: string | undefined;
      try {
        const tok = extractTokenFromRequest(req);
        const payload = tok ? verifySessionToken(tok) : null;
        if (payload?.uid) {
          const rec = resolveAuthenticatedUserRecord(payload);
          verifiedEmail = rec?.email || payload.email;
          verifiedName = rec?.name;
          if (rec?.role === 'admin' || ADMIN_EMAILS_BACKEND.has(String(verifiedEmail || '').toLowerCase())) {
            verifiedUserType = 'admin';
          } else if (rec?.plan && rec.plan !== 'free') {
            verifiedUserType = 'paid';
          } else {
            verifiedUserType = 'free';
          }
        }
      } catch {
        verifiedUserType = 'guest';
      }

      const resolvedDevice: TelemetryDeviceType =
        body.device === 'mobile' || body.device === 'tablet' || body.device === 'desktop'
          ? body.device
          : uaParsed.device;
      const resolvedOs = typeof body.os === 'string' && body.os.trim() ? body.os : uaParsed.os;
      const resolvedBrowser = typeof body.browser === 'string' && body.browser.trim() ? body.browser : uaParsed.browser;
      const resolvedLang = typeof body.language === 'string' ? body.language.slice(0, 24) : undefined;
      const resolvedConnection = typeof body.connectionType === 'string' ? body.connectionType.slice(0, 32) : undefined;
      const resolvedScreen = typeof body.screenResolution === 'string' ? body.screenResolution.slice(0, 32) : undefined;
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : undefined;
      const visitorId = typeof body.visitorId === 'string' ? body.visitorId : undefined;

      // If GeoIP wasn't ready within 1.2s, continue resolving in background and patch the session
      if (!ipGeo && isPublicRoutableIp(ip) && sessionId) {
        void lookupIpGeoCached(ip).then((resolved) => {
          if (!resolved) return;
          const tel = ensureServerTelemetry();
          upsertTelemetrySession(tel, sessionId, {
            country: resolved.country,
            countrySource: resolved.countrySource,
            region: resolved.region || undefined,
            city: resolved.city || undefined,
            postal: resolved.postal || undefined,
            latitude: resolved.latitude,
            longitude: resolved.longitude,
            timezone: resolved.timezone || undefined,
            isp: resolved.isp || undefined,
            org: resolved.org || undefined,
            asn: resolved.asn || undefined
          });
        }).catch(() => {});
      }

      if (type === 'visit') {
        const source = classifyTrafficSource(body.referrer, body.utmSource);
        recordServerTelemetry({
          type: 'visit',
          visitorId,
          sessionId,
          device: resolvedDevice,
          os: resolvedOs,
          browser: resolvedBrowser,
          ip,
          country: geo.country,
          countrySource: geo.countrySource,
          region: geo.region || undefined,
          city: geo.city || undefined,
          postal: geo.postal || undefined,
          latitude: geo.latitude,
          longitude: geo.longitude,
          timezone: geo.timezone || undefined,
          isp: geo.isp || undefined,
          org: geo.org || undefined,
          asn: geo.asn || undefined,
          connectionType: resolvedConnection,
          screenResolution: resolvedScreen,
          language: resolvedLang,
          source,
          referrer: typeof body.referrer === 'string' ? body.referrer.slice(0, 180) : undefined,
          utmCampaign: typeof body.utmCampaign === 'string' ? body.utmCampaign.slice(0, 64) : undefined,
          currentPage: typeof body.currentPage === 'string' ? body.currentPage.slice(0, 48) : 'home',
          userType: verifiedUserType,
          userEmail: verifiedEmail,
          userName: verifiedName
        });
      } else if (type === 'heartbeat') {
        recordServerTelemetry({
          type: 'heartbeat',
          visitorId,
          sessionId,
          device: resolvedDevice,
          os: resolvedOs,
          browser: resolvedBrowser,
          ip,
          country: geo.country,
          countrySource: geo.countrySource,
          region: geo.region || undefined,
          city: geo.city || undefined,
          postal: geo.postal || undefined,
          latitude: geo.latitude,
          longitude: geo.longitude,
          timezone: geo.timezone || undefined,
          isp: geo.isp || undefined,
          org: geo.org || undefined,
          asn: geo.asn || undefined,
          connectionType: resolvedConnection,
          screenResolution: resolvedScreen,
          language: resolvedLang,
          currentPage: typeof body.currentPage === 'string' ? body.currentPage.slice(0, 48) : 'home',
          durationSec: Number(body.durationSec) || 0,
          userType: verifiedUserType,
          userEmail: verifiedEmail,
          userName: verifiedName
        });
      } else if (type === 'page_view' && typeof body.page === 'string') {
        recordServerTelemetry({
          type: 'page_view',
          visitorId,
          sessionId,
          page: body.page,
          ip,
          country: geo.country,
          countrySource: geo.countrySource,
          region: geo.region || undefined,
          city: geo.city || undefined,
          isp: geo.isp || undefined,
          userType: verifiedUserType,
          userEmail: verifiedEmail,
          userName: verifiedName
        });
      } else if (type === 'click' && (typeof body.target === 'string' || typeof body.label === 'string')) {
        recordServerTelemetry({
          type: 'click',
          visitorId,
          sessionId,
          target: String(body.target || body.label || '').slice(0, 80),
          category: typeof body.category === 'string' ? body.category : 'ui',
          page: typeof body.page === 'string' ? body.page : 'home',
          label: typeof body.label === 'string' ? body.label : undefined,
          ip,
          country: geo.country,
          city: geo.city,
          userType: verifiedUserType,
          userEmail: verifiedEmail
        });
      } else if (type === 'clicks_batch' && Array.isArray(body.clicks)) {
        const items = body.clicks.slice(0, 20);
        for (const clk of items) {
          if (!clk || (typeof clk.target !== 'string' && typeof clk.label !== 'string')) continue;
          recordServerTelemetry({
            type: 'click',
            visitorId,
            sessionId,
            target: String(clk.target || clk.label || '').slice(0, 80),
            category: typeof clk.category === 'string' ? clk.category : 'ui',
            page: typeof clk.page === 'string' ? clk.page : 'home',
            label: typeof clk.label === 'string' ? clk.label : undefined,
            ip,
            country: geo.country,
            city: geo.city,
            userType: verifiedUserType,
            userEmail: verifiedEmail
          });
        }
      } else if (type === 'stage' && typeof body.stage === 'string') {
        recordServerTelemetry({
          type: 'stage',
          sessionId,
          visitorId,
          stage: body.stage,
          startedCv: Boolean(body.startedCv),
          completedCv: Boolean(body.completedCv),
          registered: verifiedUserType !== 'guest',
          ip,
          country: geo.country,
          city: geo.city,
          userType: verifiedUserType,
          userEmail: verifiedEmail
        });
      } else if (type === 'session_registered') {
        if (verifiedUserType !== 'guest' && verifiedEmail) {
          recordServerTelemetry({
            type: 'session_registered',
            sessionId,
            visitorId,
            ip,
            country: geo.country,
            countrySource: geo.countrySource,
            region: geo.region || undefined,
            city: geo.city || undefined,
            isp: geo.isp || undefined,
            org: geo.org || undefined,
            asn: geo.asn || undefined,
            userType: verifiedUserType,
            userEmail: verifiedEmail,
            userName: verifiedName
          });
        } else {
          recordServerTelemetry({
            type: 'visit',
            sessionId,
            visitorId,
            ip,
            country: geo.country,
            countrySource: geo.countrySource,
            region: geo.region || undefined,
            city: geo.city || undefined,
            isp: geo.isp || undefined,
            org: geo.org || undefined,
            asn: geo.asn || undefined,
            userType: 'guest'
          });
        }
      } else if (type === 'resume_started') {
        recordServerTelemetry({ type: 'resume_started', sessionId, ip, country: geo.country, city: geo.city });
      } else if (type === 'checkout_opened') {
        recordServerTelemetry({ type: 'checkout_opened', sessionId, ip, country: geo.country, city: geo.city });
      } else if (type === 'word_exported') {
        recordServerTelemetry({
          type: 'word_exported',
          templateStyle: typeof body.templateStyle === 'string' ? body.templateStyle : undefined,
          sessionId,
          ip,
          country: geo.country,
          city: geo.city
        });
      } else if (type === 'pdf_exported') {
        recordServerTelemetry({
          type: 'pdf_exported',
          templateStyle: typeof body.templateStyle === 'string' ? body.templateStyle : undefined,
          sessionId,
          ip,
          country: geo.country,
          city: geo.city
        });
      } else if (type === 'template_selected' && typeof body.templateStyle === 'string') {
        recordServerTelemetry({ type: 'template_selected', templateStyle: body.templateStyle });
      } else if (type === 'language_switched' && typeof body.language === 'string') {
        recordServerTelemetry({ type: 'language_switched', language: body.language });
      } else if (type === 'drop_off_reason' && typeof body.reasonKey === 'string') {
        recordServerTelemetry({
          type: 'drop_off_reason',
          sessionId,
          reasonKey: body.reasonKey,
          lastStage: typeof body.lastStage === 'string' ? body.lastStage : undefined
        });
      } else if (type === 'session_end') {
        recordServerTelemetry({
          type: 'session_end',
          sessionId,
          durationSec: Number(body.durationSec) || 0,
          lastStage: typeof body.lastStage === 'string' ? body.lastStage : undefined,
          startedCv: Boolean(body.startedCv),
          completedCv: Boolean(body.completedCv),
          exportedWord: Boolean(body.exportedWord),
          exportedPdf: Boolean(body.exportedPdf),
          registered: verifiedUserType !== 'guest'
        });
      } else if (type === 'ux_feedback' && typeof body.rating === 'number') {
        recordServerTelemetry({
          type: 'ux_feedback',
          sessionId,
          rating: body.rating,
          category: typeof body.category === 'string' ? body.category : 'geral',
          comment: typeof body.comment === 'string' ? body.comment : '',
          device: resolvedDevice,
          stage: typeof body.stage === 'string' ? body.stage : 'editor',
          userType: verifiedUserType === 'paid' || verifiedUserType === 'admin' ? 'paid' : verifiedUserType === 'free' ? 'free' : 'visitor'
        });
      } else {
        return res.status(400).json({ error: 'Evento de telemetria inválido.' });
      }
      const responseSource =
        type === 'visit' ? classifyTrafficSource(body.referrer, body.utmSource) : undefined;
      return res.status(201).json({
        success: true,
        context: {
          ip,
          country: geo.country,
          countrySource: geo.countrySource,
          region: geo.region || '',
          city: geo.city || '',
          postal: geo.postal || '',
          latitude: geo.latitude ?? null,
          longitude: geo.longitude ?? null,
          timezone: geo.timezone || '',
          isp: geo.isp || '',
          org: geo.org || '',
          asn: geo.asn || '',
          source: responseSource,
          userType: verifiedUserType,
          userEmail: verifiedEmail || null,
          userName: verifiedName || null
        }
      });
    } catch {
      return res.status(500).json({ error: 'Erro ao registar telemetria.' });
    }
  });

  // Live Analytics & Online Presence Snapshot (Admin Only)
  app.get('/api/admin/analytics/live', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({
      telemetry: buildTelemetrySnapshotWithPresence(),
      livePresence: buildLivePresenceSnapshot(),
      serverTime: new Date().toISOString()
    });
  });

  // Retroactive GeoIP lookup for historical sessions missing country (Admin Only)
  app.post('/api/admin/analytics/resolve-ips', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    try {
      const ipsRaw = Array.isArray(req.body?.ips) ? req.body.ips : [];
      const uniqueIps = Array.from(
        new Set(
          ipsRaw
            .map((v: unknown) => String(v || '').trim())
            .filter((ip: string) => isPublicRoutableIp(ip))
        )
      ).slice(0, 15) as string[];
      const resolved: Record<string, GeoIpResolved> = {};
      await Promise.all(
        uniqueIps.map(async (ip) => {
          const hit = await Promise.race([
            lookupIpGeoCached(ip),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1800))
          ]);
          if (hit && hit.country && hit.country !== 'XX') {
            resolved[ip] = hit;
          }
        })
      );
      return res.json({ resolved });
    } catch {
      return res.status(500).json({ error: 'Erro ao resolver GeoIP em lote.' });
    }
  });

  // Live Gemini Model Health & Latency Probe (Admin Only)
  app.get('/api/admin/ai-health', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const shouldProbe = String(req.query?.probe || '') === '1';
    if (shouldProbe && ai) {
      const routing = (authStore.adminConfig?.aiRouting || {}) as Record<string, any>;
      const probeModels = Array.from(
        new Set([
          routing.primaryModel || 'gemini-4-hydrogen',
          routing.fallbackModel || 'gemini-3.1-flash-lite',
          'gemini-4-hydrogen',
          'gemini-3.1-flash-lite'
        ])
      ).filter((m) => typeof m === 'string' && m !== 'gemini-flash-latest');

      await Promise.all(
        probeModels.map(async (modelName) => {
          const startedAt = Date.now();
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 10000);
          try {
            await Promise.race([
              ai!.models.generateContent({
                model: modelName,
                contents: 'Reply with OK',
                config: {
                  abortSignal: controller.signal,
                  ...(modelName === 'gemini-4-hydrogen' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {})
                }
              }),
              new Promise<never>((_, reject) => {
                controller.signal.addEventListener('abort', () => reject(new Error('Probe timeout')), { once: true });
              })
            ]);
            modelCooldownUntil.delete(modelName);
            recordModelStat(modelName, Date.now() - startedAt, true);
          } catch (probeErr: any) {
            recordModelStat(modelName, Date.now() - startedAt, false, probeErr?.message || 'Probe failed');
          } finally {
            clearTimeout(timer);
          }
        })
      );
    }
    return res.json(getAiHealthSnapshot());
  });

  // Admin Overview Snapshot
  app.get('/api/admin/overview', async (req, res) => {
    if (!(await requireAdminSessionAsync(req, res))) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const users = Object.values(authStore.users).map((u) => sanitizeUser(u));
    const ordersMap = new Map<string, any>();
    Object.values(authStore.ordersByUser || {}).forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((o) => {
          if (o?.id) ordersMap.set(o.id, o);
        });
      }
    });
    const orders = Array.from(ordersMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const pendingManualOrdersCount = orders.filter(
      (o) => o.status === 'pending' && ['pix', 'multicaixa', 'transfer'].includes(o.paymentMethod)
    ).length;
    const supportChatsUnreadCount = Object.values(authStore.supportChats || {}).reduce(
      (sum, th) => sum + (Number(th?.unreadByAdmin) || 0),
      0
    );
    return res.json({
      users,
      orders,
      coupons: authStore.coupons || [],
      config: authStore.adminConfig || {},
      errorLogs: authStore.errorLogs || [],
      gdprRequests: authStore.gdprRequests || [],
      impersonationLogs: authStore.impersonationLogs || [],
      auditLogs: authStore.auditLogs || [],
      telemetry: buildTelemetrySnapshotWithPresence(),
      aiHealth: getAiHealthSnapshot(),
      supportChatsUnreadCount,
      pendingManualOrdersCount
    });
  });

  // Admin User Management
  app.post('/api/admin/users', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    try {
      const { id, name, email, role, status, plan, phone, creditsRemaining, billingCycle, notes, password } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'E-mail válido obrigatório.' });
      }
      const cleanPassword = typeof password === 'string' ? password.trim() : '';
      if (cleanPassword && cleanPassword.length < 6) {
        return res.status(400).json({ error: 'Se definir uma palavra-passe inicial, deve ter pelo menos 6 caracteres.' });
      }
      const existing = findBackendUserByEmail(cleanEmail);
      const uid = id || existing?.id || `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
      const nowIso = new Date().toISOString();
      const targetPlan = ['free', 'pro', 'executive'].includes(plan) ? plan : 'pro';
      let passwordHash = existing?.passwordHash;
      let passwordSalt = existing?.passwordSalt;
      if (cleanPassword) {
        const hashed = hashPassword(cleanPassword);
        passwordHash = hashed.hash;
        passwordSalt = hashed.salt;
      }
      const record: BackendUserRecord = {
        ...(existing || {}),
        id: uid,
        name: String(name || existing?.name || 'Novo Cliente').trim(),
        email: cleanEmail,
        ...(passwordHash ? { passwordHash, passwordSalt } : {}),
        role: role === 'admin' || ADMIN_EMAILS_BACKEND.has(cleanEmail) ? 'admin' : 'user',
        status: status === 'suspended' ? 'suspended' : 'active',
        plan: targetPlan,
        phone: typeof phone === 'string' ? phone : existing?.phone || '',
        notes: typeof notes === 'string' && notes.trim() ? notes : existing?.notes || 'Cadastrado manualmente pelo admin',
        creditsRemaining:
          typeof creditsRemaining === 'number'
            ? creditsRemaining
            : targetPlan === 'free'
            ? getFreePlanDefaultCredits()
            : 9999,
        creditsUsed: existing?.creditsUsed ?? 0,
        totalCvGenerated: existing?.totalCvGenerated ?? 0,
        billingCycle: normalizeServerCycle(billingCycle),
        authProviders: existing?.authProviders || ['password'],
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso
      };
      authStore.users[uid] = record;
      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: adminPayload.uid,
        actorEmail: adminPayload.email,
        actorRole: 'admin',
        action: 'admin_user_modified',
        category: 'admin',
        severity: record.role === 'admin' ? 'warning' : 'info',
        status: 'success',
        targetResource: `users/${record.id}`,
        details: `Administrador criou/atualizou cliente manualmente: ${record.email} (plano=${record.plan}, papel=${record.role}).`
      });
      return res.status(201).json({ success: true, user: sanitizeUser(record) });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Erro ao criar utilizador.' });
    }
  });

  app.patch('/api/admin/users/:id', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    try {
      const userId = String(req.params.id || '');
      const updates = req.body || {};
      const cleanEmailFromUpdates = typeof updates.email === 'string' ? updates.email.trim().toLowerCase() : '';

      const directRecord =
        authStore.users[userId] ||
        Object.values(authStore.users).find((u) => u.id === userId || u.firebaseUid === userId) ||
        (cleanEmailFromUpdates ? findBackendUserByEmail(cleanEmailFromUpdates) : undefined);

      const resolvedEmail = String(cleanEmailFromUpdates || directRecord?.email || '').trim().toLowerCase();
      const matchedSet = new Set<BackendUserRecord>();
      if (directRecord) matchedSet.add(directRecord);
      for (const u of Object.values(authStore.users)) {
        if (!u) continue;
        if (
          u.id === userId ||
          u.firebaseUid === userId ||
          (resolvedEmail && u.email.toLowerCase() === resolvedEmail)
        ) {
          matchedSet.add(u);
        }
      }

      if (matchedSet.size === 0) {
        if (resolvedEmail || isVercelEnv) {
          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          const isRootAdmin = Boolean(resolvedEmail && ADMIN_EMAILS_BACKEND.has(resolvedEmail));
          const created: BackendUserRecord = {
            id: userId,
            name: String(updates.name || resolvedEmail.split('@')[0] || 'Cliente').trim().slice(0, 120),
            email: resolvedEmail,
            role: isRootAdmin || updates.role === 'admin' ? 'admin' : 'user',
            status: updates.status === 'suspended' ? 'suspended' : 'active',
            plan: ['free', 'pro', 'executive'].includes(updates.plan) ? updates.plan : 'free',
            phone: typeof updates.phone === 'string' ? updates.phone.trim() : '',
            creditsRemaining:
              typeof updates.creditsRemaining === 'number'
                ? updates.creditsRemaining
                : updates.plan === 'executive'
                ? 9999
                : updates.plan === 'pro'
                ? 100
                : getFreePlanDefaultCredits(),
            creditsUsed: 0,
            totalCvGenerated: 0,
            billingCycle: 'monthly',
            ...(typeof updates.subscriptionExpiresAt === 'string'
              ? { subscriptionExpiresAt: updates.subscriptionExpiresAt }
              : {}),
            ...(typeof updates.stripeStatus === 'string' &&
            ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(updates.stripeStatus)
              ? { stripeStatus: updates.stripeStatus as BackendUserRecord['stripeStatus'] }
              : {}),
            authProviders: ['google'],
            firebaseUid: userId,
            planUpdatedAt: nowMs,
            lastTokenIat: nowMs,
            createdAt: nowIso,
            updatedAt: nowIso,
            notes: typeof updates.notes === 'string' ? updates.notes : ''
          };
          authStore.users[userId] = created;
          matchedSet.add(created);
        } else {
          return res.status(404).json({ error: 'Utilizador não encontrado no servidor.' });
        }
      }

      const records = Array.from(matchedSet);
      const primaryRecord = records.find((r) => r.id === userId) || records[0];
      const prevPlan = primaryRecord.plan;
      const prevRole = primaryRecord.role;
      const prevStatus = primaryRecord.status;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const isRootEmail = Boolean(resolvedEmail && ADMIN_EMAILS_BACKEND.has(resolvedEmail));

      for (const rec of records) {
        const recPrevPlan = rec.plan;
        if (typeof updates.name === 'string') rec.name = updates.name.trim();
        if (typeof updates.phone === 'string') rec.phone = updates.phone.trim();
        if (typeof updates.notes === 'string') rec.notes = updates.notes;
        if (updates.plan && ['free', 'pro', 'executive'].includes(updates.plan)) {
          rec.plan = updates.plan;
          if (typeof updates.creditsRemaining !== 'number') {
            if (updates.plan === 'executive') rec.creditsRemaining = 9999;
            else if (updates.plan === 'pro') rec.creditsRemaining = Math.max(rec.creditsRemaining || 0, 100);
            else if (recPrevPlan !== 'free') rec.creditsRemaining = getFreePlanDefaultCredits();
          }
        }
        if (updates.role && ['admin', 'user'].includes(updates.role)) {
          rec.role = isRootEmail ? 'admin' : updates.role;
        } else if (isRootEmail) {
          rec.role = 'admin';
        }
        if (updates.status && ['active', 'suspended'].includes(updates.status)) rec.status = updates.status;
        if (typeof updates.creditsRemaining === 'number') rec.creditsRemaining = updates.creditsRemaining;
        if (typeof updates.creditsUsed === 'number') rec.creditsUsed = updates.creditsUsed;
        if (typeof updates.billingCycle === 'string') {
          rec.billingCycle = normalizeServerCycle(updates.billingCycle);
        }
        if (typeof updates.monthsPaid === 'number' && Number.isFinite(updates.monthsPaid) && updates.monthsPaid >= 0) {
          rec.monthsPaid = Math.round(updates.monthsPaid);
        }
        if (updates.subscriptionExpiresAt === null) {
          rec.subscriptionExpiresAt = undefined;
          rec.monthsPaid = 0;
        } else if (typeof updates.subscriptionExpiresAt === 'string') {
          rec.subscriptionExpiresAt = updates.subscriptionExpiresAt;
        }
        if (updates.stripeStatus === null) {
          rec.stripeStatus = undefined;
        } else if (
          typeof updates.stripeStatus === 'string' &&
          ['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(updates.stripeStatus)
        ) {
          rec.stripeStatus = updates.stripeStatus as BackendUserRecord['stripeStatus'];
        }
        rec.planUpdatedAt = nowMs;
        rec.lastTokenIat = nowMs;
        if (rec.status === 'suspended' || prevRole !== rec.role) {
          rec.revokedBefore = nowMs;
        }
        rec.updatedAt = nowIso;
      }

      persistAuthStore();
      if (prevPlan === 'free' && ['pro', 'executive'].includes(primaryRecord.plan)) {
        void sendPlanActivatedEmail(
          {
            id: `ord-adm-up-${nowMs}`,
            orderNumber: `ADM-${String(nowMs).slice(-6)}`,
            userId: primaryRecord.id,
            userName: primaryRecord.name,
            userEmail: primaryRecord.email,
            plan: primaryRecord.plan,
            billingCycle: primaryRecord.billingCycle || 'monthly',
            amount: 0,
            currency: 'USD',
            subscriptionExpiresAt: primaryRecord.subscriptionExpiresAt
          },
          primaryRecord,
          { req }
        );
      }
      appendServerAuditLog(req, {
        actorUserId: adminPayload.uid,
        actorEmail: adminPayload.email,
        actorRole: 'admin',
        action: 'admin_user_modified',
        category: 'admin',
        severity: prevRole !== primaryRecord.role || prevStatus !== primaryRecord.status ? 'warning' : 'info',
        status: 'success',
        targetResource: `users/${primaryRecord.id}`,
        details: `Administrador atualizou cliente ${primaryRecord.email} (plano ${prevPlan}→${primaryRecord.plan}, papel ${prevRole}→${primaryRecord.role}, estado ${prevStatus}→${primaryRecord.status}).`,
        metadata: {
          targetEmail: primaryRecord.email,
          plan: primaryRecord.plan,
          role: primaryRecord.role,
          status: primaryRecord.status
        }
      });
      return res.json({ success: true, user: sanitizeUser(primaryRecord) });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Erro ao atualizar utilizador.' });
    }
  });

  app.post('/api/admin/users/:id/anonymize', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    const userId = String(req.params.id || '');
    const record = authStore.users[userId];
    if (record) {
      const targetEmail = record.email;
      const nowMs = Date.now();
      record.name = 'Utilizador Anonimizado (RGPD)';
      record.email = `anon-${userId.slice(0, 8)}@eliminado.rgpd`;
      record.phone = '';
      record.status = 'suspended';
      record.plan = 'free';
      record.creditsRemaining = 0;
      record.revokedBefore = nowMs;
      record.notes = `Conta anonimizada conforme Art. 17 RGPD em ${new Date(nowMs).toISOString()}`;
      record.updatedAt = new Date(nowMs).toISOString();
      syncDuplicateBackendUsers(record);
      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: adminPayload.uid,
        actorEmail: adminPayload.email,
        actorRole: 'admin',
        action: 'admin_user_modified',
        category: 'admin',
        severity: 'warning',
        status: 'success',
        targetResource: `users/${userId}`,
        details: `Conta ${targetEmail} anonimizada pelo administrador conforme Art. 17 RGPD.`
      });
    }
    return res.json({ success: true });
  });

  app.delete('/api/admin/users/:id', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    const userId = String(req.params.id || '').trim();
    const queryEmail = String(req.query?.email || req.body?.email || '').trim().toLowerCase();
    const deletedKeys: string[] = [];
    let deletedEmail = authStore.users[userId]?.email || queryEmail || userId;

    for (const [key, rec] of Object.entries(authStore.users)) {
      const recEmail = String(rec?.email || '').trim().toLowerCase();
      const matchesId = key === userId || rec?.id === userId || rec?.firebaseUid === userId;
      const matchesEmail = Boolean(queryEmail && recEmail === queryEmail);
      if (matchesId || matchesEmail) {
        if (rec?.email) deletedEmail = rec.email;
        delete authStore.users[key];
        deletedKeys.push(key);
        if (authStore.resumesByUser) delete authStore.resumesByUser[key];
        if (authStore.ordersByUser) delete authStore.ordersByUser[key];
      }
    }
    if (authStore.resumesByUser && userId) delete authStore.resumesByUser[userId];
    if (authStore.ordersByUser && userId) delete authStore.ordersByUser[userId];
    persistAuthStore();
    appendServerAuditLog(req, {
      actorUserId: adminPayload.uid,
      actorEmail: adminPayload.email,
      actorRole: 'admin',
      action: 'admin_user_modified',
      category: 'admin',
      severity: 'warning',
      status: 'success',
      targetResource: `users/${userId}`,
      details: `Registo de utilizador ${deletedEmail} eliminado pelo administrador.`
    });
    return res.json({ success: true, deletedKeys });
  });

  // Admin Orders Management
  app.post('/api/admin/orders', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    const order = req.body || {};
    if (!order.id || !order.orderNumber) {
      return res.status(400).json({ error: 'Dados do pedido inválidos.' });
    }
    const targetUid = String(order.userId || 'manual');
    if (!authStore.ordersByUser) authStore.ordersByUser = {};
    const existing = authStore.ordersByUser[targetUid] || [];
    authStore.ordersByUser[targetUid] = [order, ...existing.filter((o) => o.id !== order.id)].slice(0, 100);

    // Sync target user's plan if present
    const targetUser = authStore.users[targetUid] || (order.userEmail ? findBackendUserByEmail(order.userEmail) : undefined);
    const normalizedCycle = normalizeServerCycle(order.billingCycle);
    const orderMonths = Math.max(
      1,
      Math.round(Number(order.monthsPaid) > 0 ? Number(order.monthsPaid) : getServerCycleSpec(normalizedCycle).months)
    );
    order.billingCycle = normalizedCycle;
    order.monthsPaid = orderMonths;
    if (order.status === 'paid' && ['pro', 'executive'].includes(order.plan)) {
      activateUserSubscriptionForCycle({
        user: targetUser || null,
        plan: order.plan,
        billingCycle: normalizedCycle,
        monthsPaid: orderMonths,
        order,
        stackRemaining: true
      });
    }
    persistAuthStore();
    if (order.status === 'paid' && ['pro', 'executive'].includes(order.plan)) {
      void sendPlanActivatedEmail(order, targetUser || null, { req });
    }
    appendServerAuditLog(req, {
      actorUserId: adminPayload.uid,
      actorEmail: adminPayload.email,
      actorRole: 'admin',
      action: 'payment_order_created',
      category: 'subscription',
      severity: 'info',
      status: 'success',
      targetResource: `orders/${String(order.id).slice(0, 64)}`,
      details: `Fatura manual ${order.orderNumber} criada pelo admin para ${order.userEmail || targetUid} (${order.plan}, ${orderMonths}m).`
    });
    return res.status(201).json({ success: true, order });
  });

  app.patch('/api/admin/orders/:id', async (req, res) => {
    const adminPayload = await requireAdminSessionAsync(req, res);
    if (!adminPayload) return;
    const orderId = String(req.params.id || '');
    const { status, notes } = req.body || {};
    let updated = false;
    let previousStatus = '';
    let matchedOrder: any = null;
    Object.values(authStore.ordersByUser || {}).forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((o) => {
          if (o.id === orderId) {
            if (!previousStatus) previousStatus = String(o.status || '');
            if (status) o.status = status;
            if (notes) o.notes = notes;
            o.updatedAt = new Date().toISOString();
            matchedOrder = o;
            updated = true;
          }
        });
      }
    });

    if (updated && status === 'paid' && matchedOrder && ['pro', 'executive'].includes(matchedOrder.plan)) {
      const targetUser =
        (matchedOrder.userId && !String(matchedOrder.userId).startsWith('pending_') && authStore.users[matchedOrder.userId]) ||
        (matchedOrder.userEmail ? findBackendUserByEmail(matchedOrder.userEmail) : undefined);
      if (targetUser) {
        matchedOrder.userId = targetUser.id;
        upsertUserOrder(targetUser.id, matchedOrder);
      }
      activateUserSubscriptionForCycle({
        user: targetUser || null,
        plan: matchedOrder.plan,
        billingCycle: matchedOrder.billingCycle,
        monthsPaid: matchedOrder.monthsPaid,
        order: matchedOrder,
        stackRemaining: true
      });
      if (previousStatus !== 'paid' && matchedOrder.couponCode) {
        const adminFbToken = extractFirebaseIdTokenFromRequest(req);
        await redeemCouponOnceOnServer(String(matchedOrder.couponCode), matchedOrder.id, adminFbToken);
      }
      if (previousStatus !== 'paid' && !matchedOrder.confirmationEmailSentAt) {
        void sendPlanActivatedEmail(matchedOrder, targetUser || null, { req });
      }
    } else if (updated && status === 'refunded' && previousStatus !== 'refunded' && matchedOrder) {
      const targetUser =
        (matchedOrder.userId && !String(matchedOrder.userId).startsWith('pending_') && authStore.users[matchedOrder.userId]) ||
        (matchedOrder.userEmail ? findBackendUserByEmail(matchedOrder.userEmail) : undefined);
      const amtNum = Number(matchedOrder.amount || 0);
      const currStr = String(matchedOrder.currency || 'USD').toUpperCase();
      const amountLabel =
        amtNum > 0
          ? currStr === 'BRL'
            ? `R$ ${amtNum.toFixed(2)} BRL`
            : `$${amtNum.toFixed(2)} ${currStr}`
          : undefined;
      void sendLifecycleEmail({
        user: targetUser || null,
        email: matchedOrder.userEmail,
        name: matchedOrder.userName,
        kind: 'order_refunded',
        orderNumber: matchedOrder.orderNumber,
        amountLabel,
        notifTitle: `Reembolso do pedido ${matchedOrder.orderNumber}`,
        notifMessage: 'O reembolso da sua subscrição foi confirmado pela administração.',
        targetResource: 'subscription/refunded',
        req
      });
    }

    if (updated) {
      persistAuthStore();
      appendServerAuditLog(req, {
        actorUserId: adminPayload.uid,
        actorEmail: adminPayload.email,
        actorRole: 'admin',
        action: 'payment_order_status_changed',
        category: 'subscription',
        severity: status === 'refunded' ? 'warning' : 'info',
        status: 'success',
        targetResource: `orders/${orderId.slice(0, 64)}`,
        details: `Estado da fatura ${matchedOrder?.orderNumber || orderId} alterado para '${status}' (${matchedOrder?.userEmail || 'cliente'}).`,
        metadata: { status: String(status || ''), plan: String(matchedOrder?.plan || '') }
      });
    }
    return res.json({ success: true, updated });
  });

  // Admin Coupons Management
  app.post('/api/admin/coupons', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const normalized = normalizeCouponRecord(req.body || {});
    if (!normalized) {
      return res.status(400).json({ error: 'Cupom inválido. Informe código e identificador.' });
    }
    if (normalized.discountPercent < 1 || normalized.discountPercent > 100) {
      return res.status(400).json({ error: 'O desconto do cupom deve estar entre 1% e 100%.' });
    }
    const dupActive = (authStore.coupons || []).find(
      (c) =>
        c.id !== normalized.id &&
        String(c.code || '').trim().toUpperCase() === normalized.code &&
        Boolean(c.active)
    );
    if (dupActive && normalized.active) {
      return res.status(409).json({
        error: `Já existe um cupom ativo com o código ${normalized.code}. Pause ou elimine o anterior primeiro.`
      });
    }
    authStore.coupons = [normalized, ...(authStore.coupons || []).filter((c) => c.id !== normalized.id)];
    lastCouponsSyncAt = Date.now();
    persistAuthStore();
    return res.status(201).json({ success: true, coupon: sanitizePublicCoupon(normalized) });
  });

  app.patch('/api/admin/coupons/:id', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const couponId = String(req.params.id || '');
    const { active, discountPercent, maxUses, expiresAt } = req.body || {};
    const idx = (authStore.coupons || []).findIndex((c) => c.id === couponId);
    if (idx >= 0 && authStore.coupons) {
      if (typeof active === 'boolean') authStore.coupons[idx].active = active;
      if (typeof discountPercent === 'number' && Number.isFinite(discountPercent)) {
        authStore.coupons[idx].discountPercent = Math.min(100, Math.max(1, discountPercent));
      }
      if (typeof maxUses === 'number' && Number.isFinite(maxUses) && maxUses >= 0) {
        authStore.coupons[idx].maxUses = Math.floor(maxUses);
      }
      if (typeof expiresAt === 'string') {
        authStore.coupons[idx].expiresAt =
          expiresAt.trim() && Number.isFinite(Date.parse(expiresAt.trim())) ? expiresAt.trim().slice(0, 50) : '';
      }
      authStore.coupons[idx].updatedAt = new Date().toISOString();
      lastCouponsSyncAt = Date.now();
      persistAuthStore();
      return res.json({ success: true, coupon: sanitizePublicCoupon(authStore.coupons[idx]) });
    }
    return res.json({ success: true });
  });

  app.delete('/api/admin/coupons/:id', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const couponId = String(req.params.id || '');
    authStore.coupons = (authStore.coupons || []).filter((c) => c.id !== couponId);
    lastCouponsSyncAt = Date.now();
    persistAuthStore();
    return res.json({ success: true });
  });

  // Admin Module Config Persistence
  app.post('/api/admin/config/:scope', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const scope = String(req.params.scope || '');
    const allowedScopes = new Set([
      'promptsConfig',
      'aiRouting',
      'planQuotas',
      'adminTemplates',
      'professionSnippets',
      'systemLocales',
      'systemBanners',
      'editablePlans',
      'platformGovernance'
    ]);
    if (!allowedScopes.has(scope)) {
      return res.status(400).json({ error: 'Escopo de configuração inválido.' });
    }
    if (!authStore.adminConfig) authStore.adminConfig = {};
    const rawScopePayload = req.body?.data ?? req.body;
    let scopePayload = rawScopePayload;
    if (scope === 'systemBanners' && Array.isArray(rawScopePayload)) {
      const seenBannerIds = new Set<string>();
      scopePayload = rawScopePayload.filter((b: any) => {
        const bid = String(b?.id || '').trim();
        if (!bid || seenBannerIds.has(bid)) return false;
        seenBannerIds.add(bid);
        return true;
      });
    }
    authStore.adminConfig[scope] = scopePayload;
    if (scope === 'planQuotas' || scope === 'platformGovernance' || scope === 'editablePlans') {
      lastPublicConfigSyncAt = Date.now();
    }
    persistAuthStore();

    let firestoreSynced = false;
    const fbToken = String(req.headers['x-firebase-id-token'] || '').trim();
    if (fbToken && (scope === 'platformGovernance' || scope === 'editablePlans')) {
      const targetDoc =
        scope === 'platformGovernance'
          ? 'systemSettings/platformGovernance'
          : 'systemSettings/editablePlans';
      const firestorePayload =
        scope === 'editablePlans'
          ? { plans: Array.isArray(scopePayload) ? scopePayload : [], updatedAt: new Date().toISOString() }
          : scopePayload;
      const syncResult = await patchFirestoreDoc(targetDoc, firestorePayload, fbToken);
      firestoreSynced = syncResult.ok;
    }

    return res.json({ success: true, scope, firestoreSynced });
  });

  // Admin Stripe Diagnostics & Payment Links Management
  app.get('/api/admin/stripe/diagnostics', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const diag = await computeStripeDiagnostics();
    return res.json(diag);
  });

  app.get('/api/admin/stripe/payment-links', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const configuredLinks = getConfiguredStripePaymentLinks();
    const gov = (authStore.adminConfig?.platformGovernance || {}) as Record<string, any>;
    const configuredLinkIds =
      gov?.stripePaymentLinkIds && typeof gov.stripePaymentLinkIds === 'object'
        ? gov.stripePaymentLinkIds
        : {};

    if (!stripeClient) {
      return res.json({
        configuredLinks,
        configuredLinkIds,
        stripeLinks: [],
        stripeConfigured: false
      });
    }

    try {
      const list = await stripeClient.paymentLinks.list({
        active: true,
        limit: 25
      });
      const stripeLinks = list.data.map((pl) => ({
        id: pl.id,
        url: pl.url,
        active: pl.active,
        livemode: pl.livemode,
        allowPromotionCodes: pl.allow_promotion_codes,
        metadata: pl.metadata || {}
      }));
      return res.json({
        configuredLinks,
        configuredLinkIds,
        stripeLinks,
        stripeConfigured: true
      });
    } catch (err: any) {
      return res.json({
        configuredLinks,
        configuredLinkIds,
        stripeLinks: [],
        stripeConfigured: true,
        warning: err?.message || 'Não foi possível listar Payment Links na Stripe.'
      });
    }
  });

  app.post('/api/admin/stripe/payment-links', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;

    try {
      const body = req.body || {};
      const mode = body.mode === 'save_manual' ? 'save_manual' : 'create_api';
      const plan: 'pro' | 'executive' = body.plan === 'executive' ? 'executive' : 'pro';
      const billingCycle = normalizeServerCycle(body.billingCycle);
      const mapKey = `${plan}_${billingCycle}`;

      if (!authStore.adminConfig) authStore.adminConfig = {};
      const currentGov = (authStore.adminConfig.platformGovernance || {}) as Record<string, any>;
      const nextLinks: Record<string, string> = { ...getConfiguredStripePaymentLinks() };
      const nextLinkIds: Record<string, string> = {
        ...(currentGov.stripePaymentLinkIds && typeof currentGov.stripePaymentLinkIds === 'object'
          ? currentGov.stripePaymentLinkIds
          : {})
      };

      if (mode === 'save_manual') {
        const rawUrl = String(body.url || '').trim();
        if (!rawUrl) {
          delete nextLinks[mapKey];
          delete nextLinkIds[mapKey];
        } else {
          const cleanUrl = sanitizeStripePaymentLinkUrl(rawUrl);
          if (!cleanUrl) {
            return res.status(400).json({
              error: 'URL inválida. Insira um link oficial criado no Dashboard da Stripe (https://buy.stripe.com/...).'
            });
          }
          nextLinks[mapKey] = cleanUrl;
        }
        authStore.adminConfig.platformGovernance = {
          ...currentGov,
          stripePaymentLinks: nextLinks,
          stripePaymentLinkIds: nextLinkIds,
          updatedAt: new Date().toISOString(),
          updatedBy: adminPayload.email
        };
        lastPublicConfigSyncAt = Date.now();
        persistAuthStore();
        const fbToken = String(req.headers['x-firebase-id-token'] || '').trim();
        let firestoreSynced = false;
        if (fbToken) {
          const syncRes = await patchFirestoreDoc(
            'systemSettings/platformGovernance',
            authStore.adminConfig.platformGovernance,
            fbToken
          );
          firestoreSynced = syncRes.ok;
        }
        appendServerAuditLog(req, {
          actorUserId: adminPayload.uid,
          actorEmail: adminPayload.email,
          actorRole: 'admin',
          action: 'admin_user_modified',
          category: 'admin',
          severity: 'info',
          status: 'success',
          targetResource: `stripe/payment-links/${mapKey}`,
          details: rawUrl
            ? `Payment Link (${mapKey}) atualizado manualmente pelo administrador.`
            : `Payment Link (${mapKey}) removido pelo administrador.`
        });
        return res.json({
          success: true,
          key: mapKey,
          url: nextLinks[mapKey] || '',
          configuredLinks: nextLinks,
          firestoreSynced
        });
      }

      if (!stripeClient) {
        return res.status(503).json({ error: 'Stripe não configurado no servidor.' });
      }

      const billingType = body.billingType === 'one_time' ? 'one_time' : 'recurring';
      const targetCurrency = String(body.currency || 'USD').toUpperCase() === 'BRL' ? 'brl' : 'usd';
      const pricing = resolveServerPlanPricing(plan, billingCycle);
      const chargeAmount =
        targetCurrency === 'brl'
          ? Math.round(pricing.finalPriceUSD * 5.4 * 100) / 100
          : pricing.finalPriceUSD;
      const unitAmountCents = Math.round(chargeAmount * 100);
      if (unitAmountCents < 50) {
        return res.status(400).json({ error: 'Valor mínimo do Payment Link é 0.50 na moeda selecionada.' });
      }

      const productId = await ensureGatewayProductId(plan);
      const price = await stripeClient.prices.create({
        currency: targetCurrency,
        product: productId,
        unit_amount: unitAmountCents,
        ...(billingType === 'recurring'
          ? {
              recurring: {
                interval: pricing.spec.recurringInterval,
                interval_count: pricing.spec.recurringIntervalCount
              }
            }
          : {}),
        metadata: {
          saasPlanId: plan,
          billingCycle,
          billingType
        }
      });

      const appBaseUrl = resolveSafeAppRedirectUrl(req, body.originUrl);
      const paymentLink = await stripeClient.paymentLinks.create({
        line_items: [{ price: price.id, quantity: 1 }],
        allow_promotion_codes: true,
        after_completion: {
          type: 'redirect',
          redirect: {
            url: `${appBaseUrl}?stripe_status=success&session_id={CHECKOUT_SESSION_ID}&plan=${plan}&cycle=${billingCycle}`
          }
        },
        metadata: {
          plan,
          billingCycle,
          billingType,
          currency: targetCurrency.toUpperCase()
        },
        ...(billingType === 'recurring'
          ? {
              subscription_data: {
                metadata: { plan, billingCycle }
              }
            }
          : {
              payment_intent_data: {
                metadata: { plan, billingCycle }
              },
              invoice_creation: { enabled: true }
            })
      });

      const cleanUrl = sanitizeStripePaymentLinkUrl(paymentLink.url) || paymentLink.url;
      nextLinks[mapKey] = cleanUrl;
      nextLinkIds[mapKey] = paymentLink.id;

      authStore.adminConfig.platformGovernance = {
        ...currentGov,
        stripePaymentLinks: nextLinks,
        stripePaymentLinkIds: nextLinkIds,
        updatedAt: new Date().toISOString(),
        updatedBy: adminPayload.email
      };
      lastPublicConfigSyncAt = Date.now();
      persistAuthStore();
      const fbTokenApi = String(req.headers['x-firebase-id-token'] || '').trim();
      let firestoreSyncedApi = false;
      if (fbTokenApi) {
        const syncRes = await patchFirestoreDoc(
          'systemSettings/platformGovernance',
          authStore.adminConfig.platformGovernance,
          fbTokenApi
        );
        firestoreSyncedApi = syncRes.ok;
      }

      appendServerAuditLog(req, {
        actorUserId: adminPayload.uid,
        actorEmail: adminPayload.email,
        actorRole: 'admin',
        action: 'admin_user_modified',
        category: 'admin',
        severity: 'info',
        status: 'success',
        targetResource: `stripe/payment-links/${paymentLink.id}`,
        details: `Payment Link criado via API (${mapKey}, ${billingType}, ${targetCurrency.toUpperCase()} ${chargeAmount}).`,
        metadata: { plan, billingCycle, billingType, currency: targetCurrency.toUpperCase(), amount: chargeAmount }
      });

      return res.json({
        success: true,
        key: mapKey,
        paymentLink: {
          id: paymentLink.id,
          url: cleanUrl,
          active: paymentLink.active,
          livemode: paymentLink.livemode
        },
        configuredLinks: nextLinks,
        configuredLinkIds: nextLinkIds,
        firestoreSynced: firestoreSyncedApi
      });
    } catch (err: any) {
      console.error('Erro ao gerir Payment Link Stripe:', err);
      return res.status(500).json({
        error: err?.message || 'Não foi possível criar/guardar o Payment Link na Stripe.'
      });
    }
  });

  // Admin Error Logs & GDPR & Impersonation Audit
  app.patch('/api/admin/error-logs/:id/resolve', (req, res) => {
    const payload = requireAdminSession(req, res);
    if (!payload) return;
    const logId = String(req.params.id || '');
    const idx = (authStore.errorLogs || []).findIndex((l) => l.id === logId);
    if (idx >= 0 && authStore.errorLogs) {
      authStore.errorLogs[idx].resolved = true;
      authStore.errorLogs[idx].resolvedAt = new Date().toISOString();
      authStore.errorLogs[idx].resolvedBy = payload.email;
      persistAuthStore();
    }
    return res.json({ success: true });
  });

  app.patch('/api/admin/gdpr/:id', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const requestId = String(req.params.id || '');
    const { status, notes } = req.body || {};
    const idx = (authStore.gdprRequests || []).findIndex((r) => r.id === requestId);
    if (idx >= 0 && authStore.gdprRequests) {
      if (status) authStore.gdprRequests[idx].status = status;
      if (status === 'completed') authStore.gdprRequests[idx].completedAt = new Date().toISOString();
      if (notes) authStore.gdprRequests[idx].notes = notes;
      persistAuthStore();
    }
    return res.json({ success: true });
  });

  app.post('/api/admin/impersonation-logs', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    const entry = req.body || {};
    authStore.impersonationLogs = [entry, ...(authStore.impersonationLogs || [])].slice(0, 100);
    appendServerAuditLog(req, {
      actorUserId: adminPayload.uid,
      actorEmail: adminPayload.email,
      actorRole: 'admin',
      action: 'impersonation_event',
      category: 'admin',
      severity: 'warning',
      status: 'success',
      targetResource: `users/${String(entry.targetUserId || entry.targetUserEmail || 'unknown')}`,
      details: String(entry.details || `Sessão de personificação (${entry.action || 'started'}).`),
      metadata: {
        impersonationAction: String(entry.action || 'started'),
        targetUserEmail: String(entry.targetUserEmail || '')
      }
    });
    persistAuthStore();
    return res.status(201).json({ success: true });
  });

  // =========================================================================
  // SUPPORT CHAT REAL-TIME HUB (REGISTERED USERS <-> ADMINS / MODERATORS)
  // =========================================================================
  interface SupportWsClient {
    ws: WebSocket;
    uid: string;
    email: string;
    isAdmin: boolean;
  }

  const WS_OPEN_STATE = 1;
  const supportWsClients = new Set<SupportWsClient>();

  function broadcastSupportChatEvent(
    targetUserId: string,
    payloadObj: Record<string, any>,
    targetEmail?: string
  ) {
    const serialized = JSON.stringify(payloadObj);
    const cleanTargetEmail = String(targetEmail || '').trim().toLowerCase();
    supportWsClients.forEach((client) => {
      try {
        if (client.ws.readyState !== WS_OPEN_STATE) return;
        const emailMatch = Boolean(cleanTargetEmail && client.email && client.email.toLowerCase() === cleanTargetEmail);
        if (client.isAdmin || client.uid === targetUserId || emailMatch) {
          client.ws.send(serialized);
        }
      } catch {
        // ignore closed/stale socket errors
      }
    });
  }

  (app as any).__attachSupportChatWs = async (httpServer: http.Server) => {
    const wsPkg = 'ws';
    const { WebSocketServer } = await import(/* @vite-ignore */ wsPkg);
    const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
    httpServer.on('upgrade', (request, socket, head) => {
      try {
        const parsedUrl = new URL(request.url || '/', 'http://localhost');
        if (parsedUrl.pathname !== '/ws/support-chat') {
          return;
        }
        // Validate Origin against expected host to mitigate Cross-Site WebSocket Hijacking
        const wsOrigin = String(request.headers.origin || '').trim();
        if (wsOrigin) {
          try {
            const origParsed = new URL(wsOrigin);
            const origHost = origParsed.host.toLowerCase();
            const origHostname = origParsed.hostname.toLowerCase();
            const allowedWsHosts = new Set<string>();
            const addWsHost = (raw?: string | string[]) => {
              const str = Array.isArray(raw) ? raw[0] : raw;
              if (!str) return;
              const clean = String(str).split(',')[0].trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
              if (!clean) return;
              allowedWsHosts.add(clean);
              allowedWsHosts.add(clean.replace(/:\d+$/, ''));
            };
            addWsHost(request.headers['x-forwarded-host']);
            addWsHost(request.headers.host);
            addWsHost(process.env.APP_URL);
            addWsHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
            if (!allowedWsHosts.has(origHost) && !allowedWsHosts.has(origHostname)) {
              socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
              socket.destroy();
              return;
            }
          } catch {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
            socket.destroy();
            return;
          }
        }
        const queryToken = parsedUrl.searchParams.get('token');
        const cookieToken = parseCookies(request.headers.cookie)['ce_session'];
        const token = (queryToken || cookieToken || '').trim();
        const payload = token ? verifySessionToken(token) : null;
        if (!payload?.uid) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }
        const userRec = authStore.users[payload.uid] || findBackendUserByEmail(payload.email);
        if (userRec?.status === 'suspended') {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
        const isAdminClient = Boolean(
          payload.role === 'admin' ||
            userRec?.role === 'admin' ||
            ADMIN_EMAILS_BACKEND.has(String(payload.email || '').toLowerCase())
        );
        const clientUid = userRec?.id || payload.uid;
        wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
          const clientObj: SupportWsClient = {
            ws,
            uid: clientUid,
            email: payload.email,
            isAdmin: isAdminClient
          };
          supportWsClients.add(clientObj);
          try {
            ws.send(JSON.stringify({ type: 'connected', uid: clientUid, isAdmin: isAdminClient }));
          } catch {
            // ignore
          }
          ws.on('message', (raw: unknown) => {
            try {
              const msg = JSON.parse(String(raw || ''));
              if (msg?.type === 'ping') {
                ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
              }
            } catch {
              // ignore malformed keepalive
            }
          });
          ws.on('close', () => {
            supportWsClients.delete(clientObj);
          });
          ws.on('error', () => {
            supportWsClients.delete(clientObj);
          });
        });
      } catch {
        try {
          socket.destroy();
        } catch {
          // ignore
        }
      }
    });
  };

  function getOrBuildThreadForUser(userRec: BackendUserRecord): SupportChatThreadRecord {
    if (!authStore.supportChats) authStore.supportChats = {};
    const existing =
      authStore.supportChats[userRec.id] ||
      (userRec.firebaseUid ? authStore.supportChats[userRec.firebaseUid] : undefined) ||
      Object.values(authStore.supportChats).find(
        (t) =>
          t.userId === userRec.id ||
          (userRec.firebaseUid && (t.id === userRec.firebaseUid || t.userId === userRec.firebaseUid || t.firebaseUid === userRec.firebaseUid)) ||
          (userRec.email && t.userEmail.toLowerCase() === userRec.email.toLowerCase())
      );
    if (existing) {
      // Keep user metadata fresh
      existing.userName = userRec.name || existing.userName;
      existing.userEmail = userRec.email || existing.userEmail;
      if (userRec.firebaseUid) existing.firebaseUid = userRec.firebaseUid;
      if (userRec.avatarUrl) existing.userAvatarUrl = userRec.avatarUrl;
      existing.userPlan = userRec.plan;
      return existing;
    }
    const nowIso = new Date().toISOString();
    const canonicalId =
      userRec.firebaseUid && /^[a-zA-Z0-9_\-]{1,128}$/.test(userRec.firebaseUid)
        ? userRec.firebaseUid
        : userRec.id;
    const starter: SupportChatThreadRecord = {
      id: canonicalId,
      userId: canonicalId,
      ...(userRec.firebaseUid ? { firebaseUid: userRec.firebaseUid } : {}),
      userName: userRec.name || userRec.email.split('@')[0] || 'Utilizador',
      userEmail: userRec.email,
      ...(userRec.avatarUrl ? { userAvatarUrl: userRec.avatarUrl } : {}),
      userPlan: userRec.plan,
      status: 'open',
      lastMessageText: '',
      lastMessageAt: nowIso,
      unreadByUser: 0,
      unreadByAdmin: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: []
    };
    return starter;
  }

  function sanitizeSupportThreadSummary(t: SupportChatThreadRecord, includeMessages = false) {
    const resolvedFbUid =
      t.firebaseUid ||
      authStore.users[t.userId]?.firebaseUid ||
      (t.userEmail ? findBackendUserByEmail(t.userEmail)?.firebaseUid : undefined);
    return {
      id: t.id,
      userId: t.userId,
      ...(resolvedFbUid ? { firebaseUid: resolvedFbUid } : {}),
      userName: t.userName,
      userEmail: t.userEmail,
      userAvatarUrl: t.userAvatarUrl,
      userPlan: t.userPlan || 'free',
      status: t.status,
      lastMessageText: t.lastMessageText || '',
      lastMessageSenderRole: t.lastMessageSenderRole,
      lastMessageAt: t.lastMessageAt,
      unreadByUser: Number(t.unreadByUser) || 0,
      unreadByAdmin: Number(t.unreadByAdmin) || 0,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      ...(includeMessages ? { messages: Array.isArray(t.messages) ? t.messages : [] } : {})
    };
  }

  async function resolveSupportUserFromRequest(
    req: express.Request,
    unauthMessage: string
  ): Promise<{ userRec?: BackendUserRecord; uid?: string; email?: string; status?: number; error?: string }> {
    const token = extractTokenFromRequest(req);
    const payload = token ? verifySessionToken(token) : null;
    const fbHeader = String(req.headers['x-firebase-id-token'] || '').trim();
    const candidateFbToken =
      fbHeader && fbHeader.split('.').length === 3
        ? fbHeader
        : token && token.split('.').length === 3
        ? token
        : '';

    const resolveFromFirebaseToken = async (fbTok: string) => {
      const verified = await verifyFirebaseIdToken(fbTok);
      if (!verified?.sub) return null;
      const existing =
        authStore.users[verified.sub] ||
        Object.values(authStore.users).find((u) => u?.firebaseUid === verified.sub) ||
        (verified.email_verified && verified.email ? findBackendUserByEmail(verified.email) : undefined);

      if (existing) {
        if (existing.status === 'suspended') {
          return { status: 403, error: 'Conta indisponível ou suspensa.' };
        }
        return { userRec: existing, uid: existing.id, email: existing.email || verified.email };
      }

      const isAdmin = Boolean(verified.email_verified && ADMIN_EMAILS_BACKEND.has(verified.email));
      const nowIso = new Date().toISOString();
      const ephemeralUser: BackendUserRecord = {
        id: verified.sub,
        firebaseUid: verified.sub,
        name: verified.name || verified.email.split('@')[0] || 'Utilizador',
        email: verified.email,
        avatarUrl: verified.picture,
        role: isAdmin ? 'admin' : 'user',
        status: 'active',
        plan: 'free',
        creditsRemaining: 0,
        creditsUsed: 0,
        totalCvGenerated: 0,
        billingCycle: 'monthly',
        authProviders: ['google'],
        createdAt: nowIso,
        updatedAt: nowIso
      };
      return { userRec: ephemeralUser, uid: ephemeralUser.id, email: ephemeralUser.email };
    };

    if (payload?.uid) {
      const userRec = resolveAuthenticatedUserRecord(payload);
      if (candidateFbToken) {
        const fbResolved = await resolveFromFirebaseToken(candidateFbToken);
        // If a stale session cookie/JWT from another account conflicts with the active verified Firebase user, honor the verified Firebase user
        if (
          fbResolved?.userRec &&
          userRec &&
          String(fbResolved.email || '').trim().toLowerCase() &&
          String(userRec.email || '').trim().toLowerCase() &&
          String(fbResolved.email || '').trim().toLowerCase() !== String(userRec.email || '').trim().toLowerCase()
        ) {
          return fbResolved;
        }
        if (fbResolved?.userRec && !userRec) {
          return fbResolved;
        }
      }
      if (!userRec || userRec.status === 'suspended') {
        return { status: 403, error: 'Conta indisponível ou suspensa.' };
      }
      return { userRec, uid: payload.uid, email: payload.email || userRec.email };
    }

    if (candidateFbToken) {
      const fbResolved = await resolveFromFirebaseToken(candidateFbToken);
      if (fbResolved) return fbResolved;
    }

    return { status: 401, error: unauthMessage };
  }

  // Registered User: Fetch own support chat thread & messages
  app.get('/api/support-chat/thread', async (req, res) => {
    try {
      const authRes = await resolveSupportUserFromRequest(
        req,
        'Apenas utilizadores registados podem aceder ao chat de suporte.'
      );
      if (!authRes.userRec) {
        return res.status(authRes.status || 401).json({ error: authRes.error });
      }
      const thread = getOrBuildThreadForUser(authRes.userRec);
      return res.json({ thread: sanitizeSupportThreadSummary(thread, true) });
    } catch {
      return res.status(500).json({ error: 'Erro ao carregar conversa de suporte.' });
    }
  });

  function appendSupportChatAttachmentMessage(params: {
    userRec: BackendUserRecord;
    text: string;
    req?: express.Request;
    existingAttachment?: {
      attachmentUrl: string;
      attachmentName?: string;
      attachmentMimeType?: string;
      attachmentSize?: number;
    } | null;
    attachment?: { name?: string; mimeType?: string; base64Data?: string } | null;
  }): {
    ok: boolean;
    error?: string;
    statusCode?: number;
    thread?: ReturnType<typeof sanitizeSupportThreadSummary>;
    message?: SupportChatMessageRecord;
  } {
    const rawText = String(params.text || '').trim();
    const hasExisting = Boolean(params.existingAttachment?.attachmentUrl);
    const hasAttachment = Boolean(
      params.attachment &&
        typeof params.attachment.base64Data === 'string' &&
        params.attachment.base64Data.trim()
    );
    if (!rawText && !hasExisting && !hasAttachment) {
      return { ok: false, statusCode: 400, error: 'Escreva uma mensagem ou anexe um comprovativo antes de enviar.' };
    }

    let attachmentMeta: {
      attachmentUrl?: string;
      attachmentName?: string;
      attachmentMimeType?: string;
      attachmentSize?: number;
    } = {};

    if (hasExisting && params.existingAttachment) {
      attachmentMeta = {
        attachmentUrl: params.existingAttachment.attachmentUrl,
        attachmentName: params.existingAttachment.attachmentName,
        attachmentMimeType: params.existingAttachment.attachmentMimeType,
        attachmentSize: params.existingAttachment.attachmentSize
      };
    } else if (hasAttachment && params.attachment) {
      const attachmentId = `att_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const stored = storeSupportAttachmentFile(
        attachmentId,
        params.attachment.mimeType,
        params.attachment.base64Data,
        params.attachment.name,
        params.req,
        {
          ownerId: params.userRec.firebaseUid || params.userRec.id,
          ownerEmail: params.userRec.email
        }
      );
      if (!stored.ok || !stored.attachmentUrl) {
        return {
          ok: false,
          statusCode: 400,
          error: stored.error || 'Comprovativo inválido. Apenas PDF ou foto com menos de 2 MB.'
        };
      }
      attachmentMeta = {
        attachmentUrl: stored.attachmentUrl,
        attachmentName: stored.attachmentName,
        attachmentMimeType: stored.attachmentMimeType,
        attachmentSize: stored.attachmentSize
      };
    }

    const cleanText = (rawText || `Comprovativo anexado: ${attachmentMeta.attachmentName || 'comprovativo'}`).slice(
      0,
      2000
    );
    const nowIso = new Date().toISOString();

    if (!authStore.supportChats) authStore.supportChats = {};
    const thread = getOrBuildThreadForUser(params.userRec);
    const msg: SupportChatMessageRecord = {
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      threadId: thread.id,
      senderId: params.userRec.id,
      senderName: params.userRec.name || params.userRec.email,
      senderRole: 'user',
      text: cleanText,
      ...attachmentMeta,
      createdAt: nowIso
    };

    thread.messages = [...(thread.messages || []), msg].slice(-250);
    thread.status = 'open';
    thread.lastMessageText = (
      attachmentMeta.attachmentName ? `📎 ${attachmentMeta.attachmentName} — ${cleanText}` : cleanText
    ).slice(0, 500);
    thread.lastMessageSenderRole = 'user';
    thread.lastMessageAt = nowIso;
    thread.updatedAt = nowIso;
    thread.unreadByAdmin = (Number(thread.unreadByAdmin) || 0) + 1;
    thread.unreadByUser = 0;

    authStore.supportChats[thread.id] = thread;
    persistAuthStore();

    const fullThread = sanitizeSupportThreadSummary(thread, true);
    broadcastSupportChatEvent(
      thread.userId,
      {
        type: 'support_chat_update',
        action: 'message_created',
        thread: fullThread,
        message: msg
      },
      thread.userEmail
    );

    return { ok: true, thread: fullThread, message: msg };
  }

  // Registered User: Send message (and optional PDF/photo comprovativo < 2MB) to Admin / Moderator
  app.post('/api/support-chat/messages', async (req, res) => {
    try {
      if (!checkTelemetryRateLimit(req)) {
        return res.status(429).json({ error: 'Muitas mensagens seguidas. Aguarde um momento.' });
      }
      const authRes = await resolveSupportUserFromRequest(
        req,
        'Apenas utilizadores registados podem enviar mensagens ao suporte.'
      );
      if (!authRes.userRec) {
        return res.status(authRes.status || 401).json({ error: authRes.error });
      }
      const userRec = authRes.userRec;
      const hasAttachment = Boolean(req.body?.attachment?.base64Data);
      if (hasAttachment && !checkUploadRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiados uploads de comprovativo. Aguarde um minuto.' });
      }

      const result = appendSupportChatAttachmentMessage({
        userRec,
        text: String(req.body?.text || ''),
        req,
        attachment: req.body?.attachment || null
      });
      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      return res.status(201).json({ success: true, thread: result.thread, message: result.message });
    } catch {
      return res.status(500).json({ error: 'Erro ao enviar mensagem de suporte.' });
    }
  });

  // Authenticated User (thread owner) OR Admin: Download or preview support chat comprovativo attachment
  app.get('/api/support-chat/attachments/:attachmentId', async (req, res) => {
    try {
      const authRes = await resolveSupportUserFromRequest(req, 'Sessão não autenticada.');
      if (!authRes.userRec || !authRes.uid) {
        return res.status(authRes.status || 401).json({ error: authRes.error });
      }
      const attachmentId = String(req.params.attachmentId || '').trim();
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(attachmentId)) {
        return res.status(400).json({ error: 'Identificador de anexo inválido.' });
      }

      const callerRec = authRes.userRec;
      const callerUid = authRes.uid;
      const callerEmail = String(callerRec.email || authRes.email || '').trim().toLowerCase();
      const isAdmin = callerRec.role === 'admin' || ADMIN_EMAILS_BACKEND.has(callerEmail);

      const targetPath = `/api/support-chat/attachments/${attachmentId}`;
      const ownsAttachment = Object.values(authStore.supportChats || {}).some((th) => {
        if (!th || !Array.isArray(th.messages)) return false;
        const belongsToCaller =
          th.userId === callerUid ||
          th.id === callerUid ||
          th.userId === callerRec.id ||
          th.id === callerRec.id ||
          (callerRec.firebaseUid &&
            (th.userId === callerRec.firebaseUid || th.firebaseUid === callerRec.firebaseUid || th.id === callerRec.firebaseUid)) ||
          (callerEmail && String(th.userEmail || '').trim().toLowerCase() === callerEmail);
        if (!belongsToCaller) return false;
        return th.messages.some((m) => m?.attachmentUrl === targetPath);
      });

      const wantsDownload = req.query.download === '1' || req.query.download === 'true';
      const mem = memorySupportAttachments.get(attachmentId);
      if (mem) {
        if (!isAdmin && !ownsAttachment && !matchesStoredProofOwner(mem, callerRec, callerUid, callerEmail)) {
          return res.status(403).json({ error: 'Acesso negado ao comprovativo.' });
        }
        applySafeReceiptHeaders(res, {
          mimeType: mem.mimeType,
          fileName: mem.originalName,
          wantsDownload,
          sha256: mem.sha256
        });
        return res.send(decompressBufferIfNeeded(mem.buffer, mem.compressed ? 'gzip' : 'none'));
      }

      const attachDir = path.resolve(AUTH_DATA_DIR, 'support-attachments');
      const metaPath = resolveReceiptPath(attachDir, `${attachmentId}.meta.json`);
      if (metaPath && fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (!isAdmin && !ownsAttachment && !matchesStoredProofOwner(meta, callerRec, callerUid, callerEmail)) {
          return res.status(403).json({ error: 'Acesso negado ao comprovativo.' });
        }
        const safeMime = CANONICAL_SAFE_MIME[String(meta.mimeType || '').toLowerCase()] || '';
        const safeExt = safeMime ? PIX_RECEIPT_MIME_EXT[safeMime] : '';
        const isGz = meta.compression === 'gzip';
        const filePath = safeExt
          ? resolveReceiptPath(attachDir, isGz ? `${attachmentId}.${safeExt}.gz` : `${attachmentId}.${safeExt}`)
          : null;
        if (filePath && fs.existsSync(filePath)) {
          applySafeReceiptHeaders(res, {
            mimeType: safeMime,
            fileName: meta.originalName || `comprovativo.${safeExt}`,
            wantsDownload,
            sha256: meta.sha256
          });
          return res.send(decompressBufferIfNeeded(fs.readFileSync(filePath), isGz ? 'gzip' : 'none'));
        }
      }

      return res.status(404).json({ error: 'Comprovativo não encontrado.' });
    } catch (err) {
      console.error('Erro em GET /api/support-chat/attachments:', err);
      return res.status(500).json({ error: 'Erro ao carregar comprovativo.' });
    }
  });

  // Registered User: Mark admin replies as read
  app.post('/api/support-chat/read', async (req, res) => {
    try {
      const authRes = await resolveSupportUserFromRequest(req, 'Sessão não autenticada.');
      if (!authRes.userRec) {
        return res.status(authRes.status || 401).json({ error: authRes.error });
      }
      const userRec = authRes.userRec;
      const thread = getOrBuildThreadForUser(userRec);
      if (authStore.supportChats?.[thread.id]) {
        authStore.supportChats[thread.id].unreadByUser = 0;
        authStore.supportChats[thread.id].updatedAt = new Date().toISOString();
        persistAuthStore();
        broadcastSupportChatEvent(
          thread.userId,
          {
            type: 'support_chat_update',
            action: 'read_by_user',
            thread: sanitizeSupportThreadSummary(authStore.supportChats[thread.id], true)
          },
          thread.userEmail
        );
      }
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ error: 'Erro ao marcar mensagens como lidas.' });
    }
  });

  // Admin / Moderator: List all support threads
  app.get('/api/admin/support-chat/threads', async (req, res) => {
    if (!(await requireAdminSessionAsync(req, res))) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const threads = Object.values(authStore.supportChats || {})
      .filter((t) => t && Array.isArray(t.messages) && t.messages.length > 0)
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
      .map((t) => sanitizeSupportThreadSummary(t, true));
    const unreadTotal = threads.reduce((acc, t) => acc + (t.unreadByAdmin || 0), 0);
    return res.json({ threads, unreadTotal });
  });

  // Admin / Moderator: Send reply to a user's support thread
  app.post('/api/admin/support-chat/:threadId/messages', async (req, res) => {
    const adminPayload = await requireAdminSessionAsync(req, res);
    if (!adminPayload) return;
    try {
      const threadId = String(req.params.threadId || '').trim();
      if (!authStore.supportChats) authStore.supportChats = {};
      const meta = req.body?.userMeta;
      const metaEmail = typeof meta?.userEmail === 'string' ? meta.userEmail.trim().toLowerCase() : '';
      let thread =
        authStore.supportChats[threadId] ||
        Object.values(authStore.supportChats).find(
          (t) =>
            t.id === threadId ||
            t.userId === threadId ||
            t.firebaseUid === threadId ||
            (metaEmail && t.userEmail.toLowerCase() === metaEmail)
        );

      // Allow admin to initiate or reply to a registered user even if threadId is user.id or cold container/Firestore thread
      if (!thread) {
        const targetUser =
          authStore.users[threadId] ||
          Object.values(authStore.users).find(
            (u) =>
              u.id === threadId ||
              u.firebaseUid === threadId ||
              (metaEmail && u.email.toLowerCase() === metaEmail)
          );
        if (targetUser) {
          thread = getOrBuildThreadForUser(targetUser);
          authStore.supportChats[thread.id] = thread;
        } else if (meta && (meta.userEmail || meta.userName || meta.userId)) {
          const nowInit = new Date().toISOString();
          thread = {
            id: threadId,
            userId: String(meta.userId || threadId).slice(0, 128),
            userName: String(meta.userName || meta.userEmail || 'Utilizador').slice(0, 120),
            userEmail: String(meta.userEmail || '').slice(0, 180),
            userAvatarUrl: typeof meta.userAvatarUrl === 'string' ? meta.userAvatarUrl.slice(0, 500) : undefined,
            userPlan: ['free', 'pro', 'executive'].includes(meta.userPlan) ? meta.userPlan : 'free',
            status: 'open',
            lastMessageText: '',
            lastMessageAt: nowInit,
            unreadByUser: 0,
            unreadByAdmin: 0,
            createdAt: nowInit,
            updatedAt: nowInit,
            messages: []
          };
          authStore.supportChats[thread.id] = thread;
        } else {
          return res.status(404).json({ error: 'Conversa ou utilizador não encontrado.' });
        }
      }

      const rawText = String(req.body?.text || '').trim();
      if (!rawText) {
        return res.status(400).json({ error: 'Escreva uma resposta antes de enviar.' });
      }
      const cleanText = rawText.slice(0, 2000);
      const adminUser = authStore.users[adminPayload.uid] || findBackendUserByEmail(adminPayload.email);
      const nowIso = new Date().toISOString();

      const msg: SupportChatMessageRecord = {
        id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        threadId: thread.id,
        senderId: adminPayload.uid,
        senderName: adminUser?.name ? `${adminUser.name} (Admin)` : 'Equipa de Suporte',
        senderRole: 'admin',
        text: cleanText,
        createdAt: nowIso
      };

      thread.messages = [...(thread.messages || []), msg].slice(-250);
      thread.status = 'open';
      thread.lastMessageText = cleanText.slice(0, 500);
      thread.lastMessageSenderRole = 'admin';
      thread.lastMessageAt = nowIso;
      thread.updatedAt = nowIso;
      thread.unreadByUser = (Number(thread.unreadByUser) || 0) + 1;
      thread.unreadByAdmin = 0;

      // Also push an in-app notification bell entry for the user
      if (!authStore.notificationsByUser) authStore.notificationsByUser = {};
      const existingNotifs = authStore.notificationsByUser[thread.userId] || [];
      authStore.notificationsByUser[thread.userId] = [
        {
          id: `ntf_chat_${Date.now()}`,
          userId: thread.userId,
          eventType: 'resume_update',
          title: 'Nova resposta do Suporte',
          message: cleanText.slice(0, 220),
          channelSystem: true,
          channelEmail: false,
          emailDeliveryStatus: 'not_requested',
          read: false,
          createdAt: nowIso,
          targetResource: 'support_chat'
        },
        ...existingNotifs
      ].slice(0, 40);

      persistAuthStore();
      void sendSupportReplyNotificationEmail(thread, msg);

      const fullThread = sanitizeSupportThreadSummary(thread, true);
      broadcastSupportChatEvent(
        thread.userId,
        {
          type: 'support_chat_update',
          action: 'admin_replied',
          thread: fullThread,
          message: msg
        },
        thread.userEmail
      );

      return res.status(201).json({ success: true, thread: fullThread, message: msg });
    } catch {
      return res.status(500).json({ error: 'Erro ao enviar resposta administrativa.' });
    }
  });

  // Admin: Inspect official support email configuration status (no secrets exposed)
  app.get('/api/admin/email/status', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const activeProvider = getActiveEmailProvider();
    return res.json({
      supportEmail: SUPPORT_EMAIL,
      fromEmail: DEFAULT_FROM_EMAIL,
      provider: activeProvider,
      smtpHost: activeProvider === 'smtp' ? String(process.env.SMTP_HOST || 'smtp.hostinger.com').trim() : undefined,
      smtpPort: activeProvider === 'smtp' ? Number(process.env.SMTP_PORT || 465) : undefined,
      smtpUser: activeProvider === 'smtp' ? String(process.env.SMTP_USER || SUPPORT_EMAIL).trim() : undefined,
      configured: activeProvider !== 'none',
      lastDelivery: lastEmailDelivery,
      automations: {
        welcomeEmail: true,
        planActivatedEmail: true,
        downloadEmail: true,
        lifecycleBillingEmail: true,
        passwordResetEmail: true,
        adminBroadcastEmail: true,
        supportReplyEmail: true,
        adminPaymentAlertEmail: true,
        weeklyJobDigestEmail: true
      }
    });
  });

  // Admin: Send a real test email from support@resumespec.com to verify SPF/DKIM & Resend key
  app.post('/api/admin/email/test', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    if (!checkAuthRateLimit(req, 5, 60_000)) {
      return res.status(429).json({ error: 'Aguarde um minuto antes de enviar outro e-mail de teste.' });
    }
    const targetEmail = String(req.body?.to || adminPayload.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({ error: 'Endereço de e-mail de destino inválido.' });
    }
    const appUrl = resolvePublicAppBaseUrl(req);
    const result = await sendResumespecEmail({
      to: targetEmail,
      subject: 'Teste oficial de envio — ResumeSpec',
      text: `Este é um e-mail de teste enviado a partir de ${DEFAULT_FROM_EMAIL}.\n\nSe o recebeu corretamente, as mensagens automáticas de boas-vindas, ativação de plano e suporte estão operacionais.\n\nPlataforma: ${appUrl}`,
      html: buildBrandedEmailHtml({
        lang: 'pt',
        preheader: 'Validação do envio oficial de e-mails do ResumeSpec.',
        heading: 'Configuração de e-mail confirmada!',
        bodyParagraphs: [
          `Este teste foi enviado a partir de ${DEFAULT_FROM_EMAIL}.`,
          'Os e-mails automáticos de boas-vindas no registo, confirmação de plano pago e notificações de resposta do suporte estão prontos a funcionar.'
        ],
        ctaLabel: 'Abrir o ResumeSpec',
        ctaUrl: appUrl,
        footerNote: 'Enviado pelo painel de administração via:'
      }),
      replyTo: SUPPORT_EMAIL
    });
    if (!result.ok) {
      return res.status(result.status === 'not_configured' ? 400 : 502).json({
        success: false,
        status: result.status,
        error: result.error || 'Falha ao enviar e-mail de teste.'
      });
    }
    return res.json({ success: true, to: targetEmail, from: DEFAULT_FROM_EMAIL, provider: result.provider });
  });

  // Admin: Preview rendered multilingual welcome email HTML/text (safe JSON response for sandboxed iframe)
  app.get('/api/admin/email/welcome-preview', (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const lang = resolveSharedEmailLang(req.query.lang, String(req.headers['accept-language'] || ''));
    const name = String(req.query.name || 'Maria Silva').slice(0, 80);
    const targetRole = String(req.query.role || '').slice(0, 90);
    const appUrl = resolvePublicAppBaseUrl(req);
    const rendered = buildWelcomeEmailTemplate({
      lang,
      name,
      email: adminPayload.email || SUPPORT_EMAIL,
      targetRole,
      plan: 'free',
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });
    return res.json({
      ...rendered,
      fromEmail: DEFAULT_FROM_EMAIL,
      supportEmail: SUPPORT_EMAIL
    });
  });

  // Admin: Send a real test of the multilingual welcome email template from support@resumespec.com
  app.post('/api/admin/email/test-welcome', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    if (!checkAuthRateLimit(req, 6, 60_000)) {
      return res.status(429).json({ error: 'Aguarde um minuto antes de enviar outro e-mail de teste.' });
    }
    const targetEmail = String(req.body?.to || adminPayload.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({ error: 'Endereço de e-mail de destino inválido.' });
    }
    const lang = resolveSharedEmailLang(req.body?.lang, String(req.headers['accept-language'] || ''));
    const name = String(req.body?.name || 'Maria Silva').slice(0, 80);
    const targetRole = String(req.body?.role || '').slice(0, 90);
    const appUrl = resolvePublicAppBaseUrl(req);
    const rendered = buildWelcomeEmailTemplate({
      lang,
      name,
      email: targetEmail,
      targetRole,
      plan: 'free',
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });
    const result = await sendResumespecEmail({
      to: targetEmail,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      replyTo: SUPPORT_EMAIL
    });
    if (!result.ok) {
      return res.status(result.status === 'not_configured' ? 400 : 502).json({
        success: false,
        status: result.status,
        error: result.error || 'Falha ao enviar e-mail de boas-vindas de teste.'
      });
    }
    return res.json({
      success: true,
      to: targetEmail,
      lang: rendered.lang,
      from: DEFAULT_FROM_EMAIL,
      provider: result.provider
    });
  });

  function sanitizeBroadcastActionUrl(rawUrl: unknown, fallbackCategory: string): string {
    const fallback = fallbackCategory === 'promo' ? '#pricing' : '#editor';
    const trimmed = String(rawUrl || '').trim().slice(0, 300);
    if (!trimmed) return fallback;
    if (trimmed.startsWith('#') && /^[#a-zA-Z0-9_\-]+$/.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
    return fallback;
  }

  function normalizeBroadcastAudience(
    raw: unknown
  ): 'all' | 'free' | 'paid' | 'pro' | 'executive' {
    const val = String(raw || 'all').trim().toLowerCase();
    if (val === 'free' || val === 'free_only') return 'free';
    if (val === 'paid' || val === 'paid_only') return 'paid';
    if (val === 'pro') return 'pro';
    if (val === 'executive') return 'executive';
    return 'all';
  }

  // Admin: List recent promo/announcement broadcasts
  app.get('/api/admin/notifications/broadcast-history', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const history = Array.isArray(authStore.adminConfig?.broadcastHistory)
      ? authStore.adminConfig.broadcastHistory
      : [];
    return res.json({ history });
  });

  const inFlightBroadcastFingerprints = new Set<string>();
  const recentBroadcastFingerprints = new Map<string, { sentAt: number; response: any }>();

  // Admin: Send promotion, coupon, banner or custom announcement via support@resumespec.com + in-app bell to registered users
  app.post('/api/admin/notifications/broadcast', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    if (!checkAuthRateLimit(req, 15, 60_000)) {
      return res.status(429).json({ error: 'Muitos envios em massa consecutivos. Aguarde um minuto.' });
    }

    const body = req.body || {};
    const categoryRaw = String(body.category || 'announcement').trim().toLowerCase();
    const category: 'promo' | 'announcement' | 'feature' | 'maintenance' =
      categoryRaw === 'promo' || categoryRaw === 'feature' || categoryRaw === 'maintenance'
        ? categoryRaw
        : 'announcement';
    const audience = normalizeBroadcastAudience(body.audience);
    const title = sanitizeTelemetryText(body.title || '', 140).trim();
    const rawMessage = String(body.message || '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 1200);

    if (!title || !rawMessage) {
      return res.status(400).json({ error: 'Informe um título e uma mensagem para notificar os utilizadores.' });
    }

    const couponCode = String(body.couponCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_\-]/g, '')
      .slice(0, 32);
    const discountPercentRaw = Number(body.discountPercent);
    const discountPercent =
      Number.isFinite(discountPercentRaw) && discountPercentRaw > 0
        ? Math.min(100, Math.round(discountPercentRaw))
        : undefined;
    const expiresAt =
      typeof body.expiresAt === 'string' && body.expiresAt.trim()
        ? body.expiresAt.trim().slice(0, 50)
        : undefined;
    const ctaLabel = sanitizeTelemetryText(body.ctaLabel || '', 48).trim() || undefined;
    const ctaUrl = sanitizeBroadcastActionUrl(body.ctaUrl, category);
    const sendEmail = body.sendEmail !== false;
    const sendBell = body.sendBell !== false;

    if (!sendEmail && !sendBell) {
      return res.status(400).json({ error: 'Selecione pelo menos um canal (E-mail ou Sininho do site).' });
    }

    // Server-side idempotency guard: block accidental duplicate broadcasts (double-click / retry) within 120s
    const broadcastFingerprint = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          category,
          audience,
          title: title.toLowerCase(),
          message: rawMessage.toLowerCase(),
          couponCode,
          sendEmail,
          sendBell
        })
      )
      .digest('hex');

    if (inFlightBroadcastFingerprints.has(broadcastFingerprint)) {
      return res.status(409).json({
        success: false,
        deduplicated: true,
        error: 'Este comunicado já está a ser enviado neste momento. Aguarde a conclusão.'
      });
    }

    const recentDup = recentBroadcastFingerprints.get(broadcastFingerprint);
    if (recentDup && Date.now() - recentDup.sentAt < 120_000) {
      return res.json({
        ...recentDup.response,
        deduplicated: true
      });
    }

    inFlightBroadcastFingerprints.add(broadcastFingerprint);
    try {

    interface BroadcastRecipientCandidate {
      id: string;
      firebaseUid?: string;
      email: string;
      name: string;
      plan: 'free' | 'pro' | 'executive';
      status: string;
      preferredLanguage?: string;
    }

    const candidatesByEmail = new Map<string, BroadcastRecipientCandidate>();
    for (const u of Object.values(authStore.users || {})) {
      const cleanEmail = String(u?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) continue;
      candidatesByEmail.set(cleanEmail, {
        id: u.id,
        firebaseUid: u.firebaseUid,
        email: cleanEmail,
        name: String(u.name || cleanEmail.split('@')[0]),
        plan: u.plan === 'pro' || u.plan === 'executive' ? u.plan : 'free',
        status: String(u.status || 'active'),
        preferredLanguage: u.preferredLanguage
      });
    }

    const extraList = Array.isArray(body.extraRecipients) ? body.extraRecipients.slice(0, 5000) : [];
    for (const ex of extraList) {
      const cleanEmail = String(ex?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) continue;
      if (candidatesByEmail.has(cleanEmail)) continue;
      const cleanId = String(ex?.id || '').trim().slice(0, 128);
      candidatesByEmail.set(cleanEmail, {
        id: cleanId || `ext_${crypto.createHash('sha1').update(cleanEmail).digest('hex').slice(0, 16)}`,
        firebaseUid: typeof ex?.firebaseUid === 'string' ? ex.firebaseUid.slice(0, 128) : cleanId || undefined,
        email: cleanEmail,
        name: String(ex?.name || cleanEmail.split('@')[0]).slice(0, 120),
        plan: ex?.plan === 'pro' || ex?.plan === 'executive' ? ex.plan : 'free',
        status: String(ex?.status || 'active'),
        preferredLanguage: typeof ex?.preferredLanguage === 'string' ? ex.preferredLanguage : undefined
      });
    }

    const targets = Array.from(candidatesByEmail.values()).filter((u) => {
      if (u.status === 'suspended') return false;
      if (u.email.endsWith('@eliminado.rgpd') || u.email.startsWith('anon-')) return false;
      if (audience === 'free') return u.plan === 'free';
      if (audience === 'paid') return u.plan === 'pro' || u.plan === 'executive';
      if (audience === 'pro') return u.plan === 'pro';
      if (audience === 'executive') return u.plan === 'executive';
      return true;
    });

    const broadcastId = `brd_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const notifId = broadcastId;
    const nowIso = new Date().toISOString();
    const appUrl = resolvePublicAppBaseUrl(req);
    const bellMessage = couponCode
      ? `${rawMessage} · Código: ${couponCode}${discountPercent ? ` (-${discountPercent}%)` : ''}`.slice(0, 480)
      : rawMessage.slice(0, 480);
    const targetResource = couponCode ? `promo/${couponCode}` : `announcement/${category}`;

    let emailsSent = 0;
    let emailsFailed = 0;
    let inAppDelivered = 0;
    const emailConfigured = isEmailSendingConfigured();
    const recipientsNotified: Array<{
      id: string;
      firebaseUid?: string;
      email: string;
      channelEmail: boolean;
      channelSystem: boolean;
      emailDeliveryStatus: 'not_requested' | 'sent' | 'queued';
    }> = [];

    const BATCH_SIZE = 4;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const chunk = targets.slice(i, i + BATCH_SIZE);
      await Promise.all(
        chunk.map(async (recipient) => {
          const prefsRaw =
            authStore.notificationPrefsByUser?.[recipient.id] ||
            (recipient.firebaseUid ? authStore.notificationPrefsByUser?.[recipient.firebaseUid] : undefined);
          const allowEmail = Boolean(sendEmail && (prefsRaw ? prefsRaw.emailEnabled !== false : true));
          const allowBell = Boolean(sendBell && (prefsRaw ? prefsRaw.systemEnabled !== false : true));

          let emailDeliveryStatus: 'not_requested' | 'sent' | 'queued' = allowEmail ? 'queued' : 'not_requested';
          if (allowEmail && emailConfigured) {
            try {
              const lang = resolveSharedEmailLang(
                recipient.preferredLanguage,
                String(req.headers['accept-language'] || '')
              );
              const rendered = buildAdminBroadcastEmailTemplate({
                lang,
                name: recipient.name,
                category,
                title,
                message: rawMessage,
                couponCode: couponCode || undefined,
                discountPercent,
                expiresAt,
                ctaLabel,
                ctaUrl,
                appUrl,
                supportEmail: SUPPORT_EMAIL
              });
              const emailRes = await sendResumespecEmail({
                to: recipient.email,
                subject: rendered.subject,
                text: rendered.text,
                html: rendered.html,
                replyTo: SUPPORT_EMAIL
              });
              if (emailRes.ok) {
                emailsSent += 1;
                emailDeliveryStatus = 'sent';
              } else {
                emailsFailed += 1;
              }
            } catch {
              emailsFailed += 1;
            }
          } else if (allowEmail && !emailConfigured) {
            emailDeliveryStatus = 'queued';
          }

          if (allowBell) {
            const pushed = pushInAppNotification(recipient.id, {
              id: notifId,
              eventType: 'resume_update',
              title,
              message: bellMessage,
              channelEmail: allowEmail,
              emailDeliveryStatus,
              targetResource,
              createdAt: nowIso
            });
            if (recipient.firebaseUid && recipient.firebaseUid !== recipient.id) {
              pushInAppNotification(recipient.firebaseUid, {
                id: notifId,
                eventType: 'resume_update',
                title,
                message: bellMessage,
                channelEmail: allowEmail,
                emailDeliveryStatus,
                targetResource,
                createdAt: nowIso
              });
            }
            if (pushed) {
              inAppDelivered += 1;
            }
          }

          recipientsNotified.push({
            id: recipient.id,
            firebaseUid: recipient.firebaseUid,
            email: recipient.email,
            channelEmail: allowEmail,
            channelSystem: allowBell,
            emailDeliveryStatus
          });
        })
      );
    }

    const historyItem = {
      id: broadcastId,
      title,
      message: rawMessage.slice(0, 300),
      category,
      audience,
      couponCode: couponCode || undefined,
      discountPercent,
      totalTargeted: targets.length,
      inAppDelivered,
      emailsSent,
      emailsFailed,
      sentBy: adminPayload.email,
      createdAt: nowIso
    };

    if (!authStore.adminConfig) authStore.adminConfig = {};
    const prevHistory = Array.isArray(authStore.adminConfig.broadcastHistory)
      ? authStore.adminConfig.broadcastHistory
      : [];
    authStore.adminConfig.broadcastHistory = [historyItem, ...prevHistory].slice(0, 30);
    persistAuthStore();

    appendServerAuditLog(req, {
      actorUserId: adminPayload.uid,
      actorEmail: adminPayload.email,
      actorRole: 'admin',
      action: 'admin_user_modified',
      category: 'admin',
      severity: 'info',
      status: 'success',
      targetResource: 'notifications/broadcast',
      details: `Campanha '${title}' (${category}, público=${audience}) enviada para ${targets.length} utilizadores (sininho=${inAppDelivered}, e-mails=${emailsSent}).`,
      metadata: {
        category,
        audience,
        totalTargeted: targets.length,
        inAppDelivered,
        emailsSent,
        emailsFailed
      }
    });

    const responsePayload = {
      success: true,
      broadcastId,
      notificationId: notifId,
      totalTargeted: targets.length,
      inAppDelivered,
      emailsSent,
      emailsFailed,
      emailConfigured,
      provider: getActiveEmailProvider(),
      historyItem,
      recipientsNotified
    };
    recentBroadcastFingerprints.set(broadcastFingerprint, { sentAt: Date.now(), response: responsePayload });
    if (recentBroadcastFingerprints.size > 100) {
      const oldestKey = recentBroadcastFingerprints.keys().next().value;
      if (oldestKey) recentBroadcastFingerprints.delete(oldestKey);
    }
    return res.json(responsePayload);
    } finally {
      inFlightBroadcastFingerprints.delete(broadcastFingerprint);
    }
  });

  // Admin / Moderator: Mark thread as read by admin
  app.post('/api/admin/support-chat/:threadId/read', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const threadId = String(req.params.threadId || '').trim();
    const thread =
      authStore.supportChats?.[threadId] ||
      Object.values(authStore.supportChats || {}).find(
        (t) => t.id === threadId || t.userId === threadId || t.firebaseUid === threadId
      );
    if (thread) {
      thread.unreadByAdmin = 0;
      thread.updatedAt = new Date().toISOString();
      persistAuthStore();
      broadcastSupportChatEvent(
        thread.userId,
        {
          type: 'support_chat_update',
          action: 'read_by_admin',
          thread: sanitizeSupportThreadSummary(thread, true)
        },
        thread.userEmail
      );
    }
    return res.json({ success: true });
  });

  // Admin / Moderator: Update thread status ('open' | 'resolved')
  app.patch('/api/admin/support-chat/:threadId', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const threadId = String(req.params.threadId || '').trim();
    if (!authStore.supportChats) authStore.supportChats = {};
    const meta = req.body?.userMeta;
    const metaEmail = typeof meta?.userEmail === 'string' ? meta.userEmail.trim().toLowerCase() : '';
    let thread =
      authStore.supportChats[threadId] ||
      Object.values(authStore.supportChats).find(
        (t) =>
          t.id === threadId ||
          t.userId === threadId ||
          t.firebaseUid === threadId ||
          (metaEmail && t.userEmail.toLowerCase() === metaEmail)
      );
    if (!thread && meta && (meta.userEmail || meta.userName || meta.userId)) {
      const nowInit = new Date().toISOString();
      thread = {
        id: threadId,
        userId: String(meta.userId || threadId).slice(0, 128),
        userName: String(meta.userName || meta.userEmail || 'Utilizador').slice(0, 120),
        userEmail: String(meta.userEmail || '').slice(0, 180),
        userAvatarUrl: typeof meta.userAvatarUrl === 'string' ? meta.userAvatarUrl.slice(0, 500) : undefined,
        userPlan: ['free', 'pro', 'executive'].includes(meta.userPlan) ? meta.userPlan : 'free',
        status: 'open',
        lastMessageText: '',
        lastMessageAt: nowInit,
        unreadByUser: 0,
        unreadByAdmin: 0,
        createdAt: nowInit,
        updatedAt: nowInit,
        messages: []
      };
      authStore.supportChats[thread.id] = thread;
    }
    if (!thread) {
      return res.status(404).json({ error: 'Conversa não encontrada.' });
    }
    const nextStatus = req.body?.status === 'resolved' ? 'resolved' : 'open';
    thread.status = nextStatus;
    thread.unreadByAdmin = 0;
    thread.updatedAt = new Date().toISOString();
    persistAuthStore();
    const fullThread = sanitizeSupportThreadSummary(thread, true);
    broadcastSupportChatEvent(
      thread.userId,
      {
        type: 'support_chat_update',
        action: 'status_changed',
        thread: fullThread
      },
      thread.userEmail
    );
    return res.json({ success: true, thread: fullThread });
  });

  // =========================================================================
  // MULTI-PORTAL LIVE JOB AGGREGATOR & CV PROFILE MATCHING
  // Sources: Radar de Vagas, LinkedIn Jobs, Remotive, Arbeitnow, Jobicy, RemoteOK
  // + Pre-filled tailored links for Indeed, Glassdoor, Gupy, InfoJobs, Wellfound
  // =========================================================================
  const RADAR_BASE_URL = 'https://radar-de-vagas.fly.dev';
  const radarCache = new Map<string, { expiresAt: number; payload: any }>();

  const ALLOWED_SHORT_TOKENS = new Set([
    'ai', 'ml', 'bi', 'qa', 'ux', 'ui', 'hr', 'rh', 'pr', 'it', 'ti', 'go', 'c#', 'c+',
    'vr', 'ar', 'fx', 'ap', 'grc', 'aml', 'kyc', 'cdd', 'sox', 'vat', 'erp', 'crm', 'sap',
    'sql', 'aws', 'gcp', 'api', 'seo', 'sem', 'kpi', 'okr', 'pm', 'po', 'vp', 'cfo', 'coo',
    'cto', 'ceo', 'cpa', 'cfa', 'esg', 'b2b', 'b2c', 'sre', 'rpa', 'llm', 'nlp', 'ios',
    'css', 'php', 'net', 'crs', 'irs', 'iva', 'ifrs'
  ]);

  const JOB_STOPWORDS = new Set([
    // Portuguese function words, pronouns, prepositions, filler & resume boilerplate
    'para', 'como', 'sobre', 'entre', 'com', 'sem', 'sob', 'tras', 'por', 'pela', 'pelo', 'pelos', 'pelas',
    'dos', 'das', 'nos', 'nas', 'uma', 'uns', 'umas', 'que', 'mais', 'menos', 'muito', 'muita', 'muitos',
    'muitas', 'alta', 'alto', 'altos', 'altas', 'nivel', 'niveis', 'area', 'areas', 'setor', 'sector',
    'experiencia', 'experiencias', 'profissional', 'profissionais', 'ano', 'anos', 'mes', 'meses', 'dia',
    'dias', 'diaria', 'diario', 'diarias', 'diarios', 'novo', 'nova', 'novos', 'novas', 'forte', 'fortes',
    'foco', 'resultado', 'resultados', 'empresa', 'empresas', 'organizacao', 'instituicao', 'grupo',
    'processo', 'processos', 'projeto', 'projetos', 'projecto', 'projectos', 'controle', 'controlo',
    'desenvolvimento', 'planejamento', 'planeamento', 'coordenacao', 'supervisao', 'gerencia', 'direcao',
    'direccao', 'chefia', 'estrategia', 'estrategico', 'estrategica', 'estrategicos', 'estrategicas',
    'crescimento', 'negocio', 'negocios', 'solucao', 'solucoes', 'sistema', 'sistemas', 'servico', 'servicos',
    'cliente', 'clientes', 'global', 'remoto', 'remota', 'hibrido', 'hibrida', 'presencial', 'plano', 'planos',
    'oportunidade', 'oportunidades', 'responsavel', 'responsaveis', 'responsabilidade', 'responsabilidades',
    'atuacao', 'atuação', 'gestao', 'equipa', 'equipas', 'equipe', 'equipes', 'trabalho', 'trabalhos',
    'atendimento', 'apoio', 'acompanhamento', 'personalizado', 'personalizada', 'eficiente', 'eficiencia',
    'segmento', 'segmentos', 'particulares', 'historico', 'comprovado', 'comprovada', 'solido', 'solida',
    'rigoroso', 'rigorosa', 'norma', 'normas', 'interno', 'interna', 'internos', 'internas', 'vigente',
    'vigentes', 'excelencia', 'capacidade', 'analise', 'analitico', 'analitica', 'consolidado', 'consolidada',
    'atualidade', 'actualidade', 'direto', 'direta', 'acao', 'acoes', 'corretivo', 'corretiva', 'corretivas',
    'alocacao', 'recurso', 'recursos', 'monitorizacao', 'monitoramento', 'desvio', 'desvios', 'implementacao',
    'definicao', 'prioridade', 'prioridades', 'otimizacao', 'optimizacao', 'rentabilidade', 'satisfacao',
    'reclamacao', 'reclamacoes', 'dinamizacao', 'elaboracao', 'captacao', 'fidelizacao', 'assegurando',
    'garantindo', 'resultaram', 'demonstrando', 'realizando', 'prestando', 'incluindo', 'atraves', 'pressao',
    'emocional', 'lideranca', 'relatorio', 'relatorios', 'desempenho', 'finalista', 'todo', 'toda', 'todos',
    'todas', 'outro', 'outra', 'outros', 'outras', 'cada', 'seu', 'sua', 'seus', 'suas', 'este', 'esta',
    'estes', 'estas', 'isso', 'isto', 'aquele', 'aquela', 'onde', 'quando', 'porque', 'tambem', 'ainda',
    'apenas', 'apos', 'antes', 'ate', 'contra', 'desde', 'durante', 'mediante', 'perante', 'segundo',
    'sendo', 'foi', 'sera', 'fazer', 'pode', 'podem', 'deve', 'devem', 'possui', 'tenho', 'geral', 'gerais',
    'express', 'simplifica', 'optica', 'utilizador', 'usuario', 'avancado', 'avancada', 'intermedio',
    'intermediario', 'basico', 'basica', 'nativo', 'nativa', 'fluente', 'iniciante', 'elementar', 'tecnica',
    'tecnicas', 'tecnico', 'tecnicos', 'soft', 'hard', 'skill', 'skills', 'valor', 'valores', 'mercado',
    'visao', 'missao', 'impacto', 'cargo', 'funcao', 'funcoes', 'perfil', 'resumo', 'objetivo', 'objectivo',
    'formacao', 'academica', 'academico', 'certificacao', 'certificacoes', 'competencia', 'competencias',
    'ferramenta', 'ferramentas', 'idioma', 'idiomas', 'lingua', 'linguas', 'contacto', 'contactos', 'rede',
    'redes', 'localizacao', 'telefone', 'whatsapp', 'email', 'linkedin', 'modelo', 'criativo', 'inovacao',
    'licenciatura', 'bacharelato', 'mestrado', 'doutorado', 'graduacao', 'pos', 'universidade', 'faculdade',
    'instituto', 'escola', 'curso', 'cursos', 'diploma', 'certificado', 'especializada', 'especializado',
    'qualidade', 'cultura', 'aumento', 'melhoria', 'meios', 'pagamento', 'pagamentos', 'abertura', 'contas',
    'conta', 'diario', 'diaria', 'venda', 'produto', 'produtos', 'novos', 'novo', 'nova', 'novas', 'operacao',
    'operacoes', 'operacional', 'gestor', 'gestora',
    // English stopwords & generic filler
    'with', 'from', 'that', 'this', 'have', 'will', 'your', 'about', 'into', 'over', 'their', 'they', 'them',
    'been', 'being', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'would', 'could',
    'should', 'also', 'more', 'most', 'some', 'such', 'than', 'then', 'only', 'other', 'very', 'well',
    'just', 'like', 'even', 'both', 'each', 'every', 'many', 'much', 'must', 'need', 'same', 'able',
    'across', 'after', 'before', 'during', 'through', 'under', 'within', 'without', 'between', 'against',
    'toward', 'towards', 'upon', 'above', 'below', 'including', 'related', 'responsible', 'ensure',
    'ensuring', 'manage', 'managing', 'leading', 'develop', 'developing', 'supporting', 'create', 'creating',
    'deliver', 'delivering', 'provide', 'providing', 'drive', 'driving', 'build', 'building', 'maintain',
    'maintaining', 'improve', 'improving', 'perform', 'performing', 'ability', 'knowledge', 'understanding',
    'excellent', 'strong', 'proven', 'hands', 'good', 'best', 'great', 'new', 'current', 'main', 'core',
    'key', 'own', 'self', 'emotional', 'intelligence', 'general', 'basic', 'intermediate', 'advanced',
    'native', 'fluent', 'beginner', 'plus', 'preferred', 'required', 'minimum', 'year', 'years', 'month',
    'months', 'work', 'working', 'team', 'experience', 'role', 'using', 'based', 'business', 'real', 'ops',
    'operations', 'operation', 'operational', 'remote', 'hybrid', 'onsite', 'full', 'time', 'part', 'contract',
    'worldwide', 'international', 'anywhere', 'company', 'corporate', 'strategy', 'strategic', 'growth',
    'process', 'processes', 'solution', 'solutions', 'system', 'systems', 'platform', 'service', 'services',
    'people', 'english', 'portuguese', 'spanish', 'french', 'german', 'italian', 'daily', 'weekly', 'monthly',
    'low', 'high', 'end', 'use', 'help', 'make', 'run', 'day', 'level', 'support', 'client', 'clients',
    'customer', 'customers', 'management', 'reporting', 'planning', 'leadership', 'communication',
    'negotiation', 'analysis', 'digital', 'estate', 'home', 'office', 'fast', 'paced', 'bachelor', 'master',
    'phd', 'bsc', 'msc', 'mba', 'bba', 'bachelor', 'master', 'degree', 'university', 'college', 'school', 'honors', 'gpa', 'institute', 'academy', 'training',
    'course', 'certificate', 'certification',
    // Generic seniority/rank nouns (kept out of domain scoring so unrelated titles don't collide)
    'senior', 'junior', 'pleno', 'lead', 'specialist', 'especialista', 'analista', 'analyst', 'assistente',
    'coordenador', 'coordinator', 'manager', 'gerente', 'director', 'diretor', 'diretora', 'executive',
    'associate', 'officer', 'staff', 'head', 'chief', 'assistant', 'member', 'principal', 'intern', 'trainee',
    'subgerente', 'auxiliar', 'estagio', 'estagiario', 'estagiaria', 'praktikant', 'werkstudent',
    // Short function words across PT/EN/ES/FR/DE
    'de', 'da', 'do', 'em', 'no', 'na', 'ao', 'ou', 'os', 'as', 'in', 'to', 'of', 'at', 'on', 'by', 'or',
    'is', 'an', 'be', 'el', 'la', 'en', 'un', 'et', 'du', 'au', 'and', 'the', 'for', 'are', 'los', 'las',
    'con', 'sin', 'del', 'una', 'uno', 'unos', 'unas', 'sus', 'esta', 'mas', 'muy', 'hacia', 'hasta', 'segun',
    'pour', 'avec', 'sans', 'dans', 'sur', 'sous', 'chez', 'par', 'des', 'les', 'une', 'aux', 'est', 'sont',
    'nous', 'vous', 'leur', 'leurs', 'tres', 'bien', 'faire', 'und', 'oder', 'aber', 'mit', 'von', 'bei',
    'aus', 'fur', 'fuer', 'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einen', 'einem', 'einer',
    'nicht', 'auch', 'als', 'noch', 'nur', 'wie', 'wir', 'sie', 'ihr', 'ihre', 'wmd', 'mwd'
  ]);

  const GENERIC_MATCH_DISPLAY_BLOCKLIST = new Set([
    ...JOB_STOPWORDS,
    'data', 'product', 'produto', 'sales', 'venda', 'vendas', 'commercial', 'comercial', 'marketing',
    'content', 'design', 'brand', 'software', 'tech', 'technology', 'it', 'ti', 'ai', 'ml'
  ]);

  const CORE_GENERIC_DISPLAY_ALLOWED = new Set([
    'banking', 'bank', 'banker', 'treasury', 'treasurer', 'compliance', 'audit', 'auditor',
    'accounting', 'accountant', 'finance', 'financial', 'fintech', 'credit', 'risk', 'aml', 'kyc',
    'fatca', 'tax', 'economics', 'economist', 'excel', 'sql', 'python', 'react', 'typescript',
    'javascript', 'java', 'node', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'sap', 'erp',
    'oracle', 'salesforce', 'figma', 'jira', 'scrum', 'agile', 'nursing', 'nurse', 'medical',
    'pharmacy', 'pharmacist', 'pharma', 'clinical', 'doctor', 'legal', 'lawyer', 'attorney',
    'counsel', 'hr', 'recruiting', 'payroll', 'logistics', 'supply chain', 'procurement',
    'civil', 'mechanical', 'electrical', 'architecture', 'teacher', 'education', 'ai', 'ml',
    'seo', 'marketing', 'sales', 'commercial', 'product', 'data', 'software'
  ]);

  // Strict single-token PT->EN synonym map (NO bare 'inteligencia'->AI, NO bare 'informatica'->software/IT,
  // NO bare 'produto'->pm, NO bare 'banco'->database!)
  const PT_EN_SYNONYM_MAP: Record<string, string[]> = {
    desenvolvedor: ['developer', 'software engineer'],
    programador: ['developer', 'programmer'],
    engenheiro: ['engineer', 'engineering'],
    engenharia: ['engineering', 'engineer'],
    software: ['software', 'developer'],
    frontend: ['frontend', 'front-end', 'react', 'typescript'],
    backend: ['backend', 'back-end', 'node', 'python', 'java'],
    fullstack: ['fullstack', 'full-stack', 'developer'],
    dados: ['data', 'analytics', 'bi', 'sql'],
    projetos: ['project', 'program', 'scrum', 'agile'],
    projeto: ['project', 'program'],
    financeiro: ['finance', 'financial', 'accounting'],
    financeira: ['finance', 'financial', 'accounting'],
    financas: ['finance', 'financial', 'treasury'],
    contabilidade: ['accounting', 'accountant', 'finance'],
    contabilista: ['accountant', 'accounting', 'controller'],
    contador: ['accountant', 'accounting', 'controller'],
    tesoureiro: ['treasury', 'treasurer', 'cash management'],
    tesouraria: ['treasury', 'treasurer', 'cash management'],
    bancario: ['banking', 'bank', 'banker'],
    bancaria: ['banking', 'bank', 'banker'],
    bancarios: ['banking', 'bank', 'banker'],
    bancarias: ['banking', 'bank', 'banker'],
    banca: ['banking', 'bank', 'financial services'],
    banco: ['banking', 'bank'],
    cambial: ['foreign exchange', 'fx', 'currency', 'compliance'],
    cambio: ['foreign exchange', 'fx', 'currency'],
    credito: ['credit', 'lending', 'loan', 'underwriting'],
    risco: ['risk', 'risk management'],
    riscos: ['risk', 'risk management'],
    aml: ['aml', 'anti-money laundering', 'kyc', 'compliance'],
    fatca: ['fatca', 'crs', 'regulatory compliance', 'tax compliance'],
    kyc: ['kyc', 'aml', 'cdd', 'compliance'],
    faturacao: ['billing', 'invoicing', 'accounts receivable'],
    seguranca: ['security', 'cybersecurity', 'infosec'],
    nuvem: ['cloud', 'aws', 'azure', 'gcp'],
    infraestrutura: ['infrastructure', 'devops', 'sre', 'cloud'],
    design: ['design', 'ux', 'product design'],
    marketing: ['marketing', 'digital marketing'],
    vendas: ['sales', 'account executive', 'business development'],
    comercial: ['commercial', 'sales', 'business development'],
    suporte: ['support', 'help desk', 'service desk'],
    logistica: ['logistics', 'supply chain'],
    humanos: ['hr', 'human resources', 'people'],
    recrutamento: ['recruiting', 'talent acquisition', 'hr'],
    juridico: ['legal', 'counsel'],
    conformidade: ['compliance', 'regulatory', 'governance'],
    compliance: ['compliance', 'regulatory', 'aml'],
    auditoria: ['audit', 'auditor', 'internal audit'],
    auditor: ['audit', 'auditor', 'internal audit'],
    testes: ['qa', 'testing', 'automation'],
    automacao: ['automation', 'rpa'],
    erp: ['erp', 'sap', 'oracle', 'netsuite'],
    sap: ['sap', 'erp'],
    redes: ['network', 'infrastructure'],
    saude: ['healthcare', 'medical', 'clinical'],
    educacao: ['education', 'learning', 'teacher'],
    direito: ['legal', 'attorney', 'counsel'],
    advogado: ['legal', 'attorney', 'lawyer', 'counsel'],
    enfermagem: ['nurse', 'nursing', 'healthcare'],
    enfermeiro: ['nurse', 'nursing', 'healthcare'],
    enfermeira: ['nurse', 'nursing', 'healthcare'],
    medico: ['medical', 'doctor', 'physician'],
    construcao: ['construction', 'civil', 'architecture'],
    turismo: ['hospitality', 'travel', 'hotel', 'tourism'],
    computacao: ['computer science', 'software engineering'],
    administracao: ['administration', 'administrative'],
    economia: ['economics', 'economist', 'finance', 'financial analyst'],
    economista: ['economist', 'economics', 'financial analyst'],
    psicologia: ['psychology', 'hr', 'people'],
    pedagogia: ['education', 'teacher', 'pedagogy'],
    arquitetura: ['architecture', 'architect'],
    comunicacao: ['communications', 'public relations', 'media'],
    farmacia: ['pharmacy', 'pharmacist', 'pharma'],
    farmaceutico: ['pharmacist', 'pharmacy', 'pharmaceutical', 'pharma'],
    farmaceutica: ['pharmacist', 'pharmacy', 'pharmaceutical', 'pharma'],
    nutricao: ['nutrition', 'nutritionist', 'dietitian'],
    fisioterapia: ['physiotherapy', 'physical therapist'],
    biologia: ['biology', 'biotech'],
    quimica: ['chemistry', 'chemical'],
    mecanica: ['mechanical', 'engineering'],
    civil: ['civil', 'construction', 'engineering'],
    eletrica: ['electrical', 'engineering'],
    eletronica: ['electronics', 'electrical', 'engineering'],
    excel: ['excel', 'spreadsheet', 'financial modeling'],
    tributario: ['tax', 'fiscal'],
    fiscal: ['tax', 'fiscal', 'accounting'],
    impostos: ['tax', 'fiscal'],
    orcamento: ['budget', 'budgeting', 'fp&a']
  };

  // Multi-word phrase synonyms (checked BEFORE individual tokens to avoid false ambiguity)
  const PT_EN_PHRASE_SYNONYMS: Array<{ pattern: RegExp; terms: Array<{ token: string; label: string; boost: number }> }> = [
    {
      pattern: /\binteligencia artificial\b|\bmachine learning\b|\bdeep learning\b/i,
      terms: [
        { token: 'ai', label: 'AI', boost: 1.0 },
        { token: 'artificial intelligence', label: 'Artificial Intelligence', boost: 1.0 },
        { token: 'machine learning', label: 'Machine Learning', boost: 0.95 }
      ]
    },
    {
      pattern: /\bbanco de dados\b|\bbase de dados\b|\bbases de dados\b/i,
      terms: [
        { token: 'database', label: 'database', boost: 1.0 },
        { token: 'sql', label: 'SQL', boost: 0.9 },
        { token: 'dba', label: 'DBA', boost: 0.85 }
      ]
    },
    {
      pattern: /\bengenharia informatica\b|\bciencia da computacao\b|\bciencias da computacao\b|\bsistemas de informacao\b|\bdesenvolvimento de software\b/i,
      terms: [
        { token: 'software engineer', label: 'Software Engineer', boost: 1.0 },
        { token: 'software', label: 'software', boost: 0.9 },
        { token: 'developer', label: 'developer', boost: 0.9 }
      ]
    },
    {
      pattern: /\boperacoes bancarias\b|\bbanking operations\b/i,
      terms: [
        { token: 'banking operations', label: 'Banking Operations', boost: 1.1 },
        { token: 'banking', label: 'banking', boost: 1.0 },
        { token: 'bank', label: 'bank', boost: 0.95 },
        { token: 'treasury', label: 'treasury', boost: 0.85 }
      ]
    },
    {
      pattern: /\banti money laundering\b|\banti-money laundering\b|\bprevencao ao branqueamento\b|\bbranqueamento de capitais\b/i,
      terms: [
        { token: 'aml', label: 'AML', boost: 1.1 },
        { token: 'anti-money laundering', label: 'Anti-Money Laundering', boost: 1.05 },
        { token: 'kyc', label: 'KYC', boost: 0.95 },
        { token: 'financial crime', label: 'Financial Crime', boost: 0.9 }
      ]
    },
    {
      pattern: /\blegislacao cambial\b|\bmercado cambial\b|\bforeign exchange\b/i,
      terms: [
        { token: 'foreign exchange', label: 'Foreign Exchange', boost: 1.0 },
        { token: 'fx', label: 'FX', boost: 0.9 },
        { token: 'regulatory compliance', label: 'Regulatory Compliance', boost: 0.9 }
      ]
    },
    {
      pattern: /\bcompliance officer\b|\bconformidade normativa\b|\bgestao de risco\b|\bmitigacao de riscos\b/i,
      terms: [
        { token: 'compliance', label: 'compliance', boost: 1.05 },
        { token: 'risk management', label: 'Risk Management', boost: 0.95 },
        { token: 'regulatory', label: 'regulatory', boost: 0.85 }
      ]
    },
    {
      pattern: /\brecuperacao de credito\b|\banalise de credito\b|\bcredit risk\b/i,
      terms: [
        { token: 'credit risk', label: 'Credit Risk', boost: 1.05 },
        { token: 'credit', label: 'credit', boost: 0.95 },
        { token: 'collections', label: 'collections', boost: 0.85 }
      ]
    },
    {
      pattern: /\banalise financeira\b|\bgestao financeira\b|\bfinancial analysis\b/i,
      terms: [
        { token: 'financial analysis', label: 'Financial Analysis', boost: 1.05 },
        { token: 'finance', label: 'finance', boost: 0.95 },
        { token: 'financial', label: 'financial', boost: 0.9 }
      ]
    },
    {
      pattern: /\bcontabilidade geral\b|\bcontabilidade analitica\b/i,
      terms: [
        { token: 'accounting', label: 'accounting', boost: 1.0 },
        { token: 'accountant', label: 'accountant', boost: 0.95 },
        { token: 'general ledger', label: 'General Ledger', boost: 0.85 }
      ]
    },
    {
      pattern: /\brecursos humanos\b|\bhuman resources\b/i,
      terms: [
        { token: 'human resources', label: 'Human Resources', boost: 1.05 },
        { token: 'hr', label: 'HR', boost: 0.95 },
        { token: 'recruiting', label: 'recruiting', boost: 0.85 }
      ]
    },
    {
      pattern: /\bproduct manager\b|\bgestor de produto\b|\bgestao de produto\b/i,
      terms: [
        { token: 'product manager', label: 'Product Manager', boost: 1.05 },
        { token: 'product management', label: 'Product Management', boost: 1.0 }
      ]
    },
    {
      pattern: /\bmarketing digital\b|\bdigital marketing\b/i,
      terms: [
        { token: 'digital marketing', label: 'Digital Marketing', boost: 1.0 }
      ]
    },
    {
      pattern: /\bcadeia de suprimentos\b|\bsupply chain\b/i,
      terms: [
        { token: 'supply chain', label: 'Supply Chain', boost: 1.05 },
        { token: 'logistics', label: 'logistics', boost: 0.9 }
      ]
    },
    {
      pattern: /\bgestao de projetos\b|\bproject management\b|\bgestor de projetos\b/i,
      terms: [
        { token: 'project manager', label: 'Project Manager', boost: 1.05 },
        { token: 'project management', label: 'Project Management', boost: 1.0 }
      ]
    },
    {
      pattern: /\bcarteira de clientes\b|\baccount management\b/i,
      terms: [
        { token: 'relationship manager', label: 'Relationship Manager', boost: 0.95 },
        { token: 'client portfolio', label: 'Client Portfolio', boost: 0.9 }
      ]
    },
    {
      pattern: /\bexcel avancado\b|\badvanced excel\b/i,
      terms: [
        { token: 'excel', label: 'Excel', boost: 0.85 }
      ]
    }
  ];

  // Phrases indicating generic non-domain literacy/soft-skills that must NEVER trigger tech/AI/marketing sectors
  function stripNonDomainNoisePhrases(rawNorm: string): string {
    return (rawNorm || '')
      .replace(/\binteligencia emocional\b/g, ' ')
      .replace(/\bemotional intelligence\b/g, ' ')
      .replace(/\binformatica na optica do utilizador\b/g, ' ')
      .replace(/\binformatica basica\b/g, ' ')
      .replace(/\boptica do utilizador\b/g, ' ')
      .replace(/\bsoft skills?\b/g, ' ')
      .replace(/\bproduto e servicos? bancarios?\b/g, ' banking ')
      .replace(/\bprodutos e servicos? bancarios?\b/g, ' banking ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  type JobSectorId =
    | 'tech'
    | 'finance'
    | 'health'
    | 'sales_marketing'
    | 'admin_hr'
    | 'engineering'
    | 'legal'
    | 'education'
    | 'operations'
    | 'support'
    | 'creative';

  const ALL_JOB_SECTORS: JobSectorId[] = [
    'finance',
    'health',
    'sales_marketing',
    'admin_hr',
    'engineering',
    'legal',
    'education',
    'operations',
    'support',
    'creative',
    'tech'
  ];

  const SECTOR_QUERY_KEYWORDS: Record<JobSectorId, string> = {
    tech: 'Software Engineer Data Cloud',
    finance: 'Banking Finance Financial Analyst Treasury Accountant',
    health: 'Healthcare Nurse Medical Pharmacist Clinical',
    sales_marketing: 'Sales Marketing Account Executive',
    admin_hr: 'Human Resources Recruiting Administration',
    engineering: 'Civil Mechanical Industrial Engineer',
    legal: 'Legal Counsel Compliance Attorney AML',
    education: 'Teacher Education Learning Training',
    operations: 'Operations Supply Chain Logistics',
    support: 'Customer Support Success Hospitality',
    creative: 'Designer Brand Content Communication'
  };

  function classifyJobSector(job: any): JobSectorId {
    const titleRaw = normalizeTextToken(String(job?.title || ''));
    const categoryRaw = normalizeTextToken(String(job?.category || ''));
    const tagsRaw = normalizeTextToken(Array.isArray(job?.tags) ? job.tags.join(' ') : '');
    const primaryText = `${titleRaw} ${categoryRaw} ${tagsRaw}`.trim();

    // 1. Check clearly technical/software/IT/cyber/AI engineering titles FIRST so "AI Finance Agent",
    //    "Legal AI Architect", "Manager IT Auditor", "IT & Security Lead", "AI-Native ERP Consultant",
    //    "Mobile Engineer" are never misclassified as Finance or Legal.
    const isTechTitle =
      /\b(software|developer|programmer|coder|frontend|front-end|backend|back-end|fullstack|full-stack|devops|sre|site reliability|cloud engineer|cloud architect|data engineer|data scientist|data analyst|data architect|data governance|chief data|machine learning|deep learning|ai engineer|ai research|ai architect|ai developer|ml engineer|mobile engineer|ios engineer|android engineer|platform engineer|systems engineer|network engineer|solutions architect|enterprise architect|security engineer|security lead|security architect|cybersecurity|infosec|information security|it auditor|it operational risk|it audit|it support|it lead|it manager|erp consultant|sysadmin|qa engineer|test engineer|automation engineer|azure|aws|kubernetes|react|python|typescript|golang|rust|web developer|engineering manager|software architect)\b/i.test(
        titleRaw
      );
    if (isTechTitle) {
      return 'tech';
    }

    const rules: Array<{ sector: JobSectorId; pattern: RegExp }> = [
      {
        sector: 'health',
        pattern: /\b(healthcare|medical|nurse|nursing|clinical|doctor|physician|pharma|pharmacist|pharmaceutical|farmacia|farmaceutic[oa]?|medicament[oa]?s?|drogaria|therapist|behavior analyst|bcba|patient care|hospital|dental|biotech|saude|medico|medica|enfermagem|enfermeir[oa]|clinico|clinica|nutritionist|dietitian|nutricao|fisioterapia)\b/i
      },
      {
        sector: 'legal',
        pattern: /\b(legal|lawyer|attorney|counsel|paralegal|claims compliance|compliance officer|compliance manager|compliance analyst|regulatory affairs|regulatory compliance|financial crime|aml|kyc|grc|juridico|juridica|direito|advogado|advogada|advocacia)\b/i
      },
      {
        sector: 'finance',
        pattern: /\b(finance|financial|accountant|accounting|cpa|cfa|controller|audit|auditor|bookkeeper|tax|treasury|treasurer|payroll|accounts payable|accounts receivable|fintech|banking|banker|bank|banca|bancari[oa]s?|investment|billing|fp&a|loan|loans|mortgage|lending|underwriter|underwriting|credit analyst|credit risk|credit manager|collections|economist|economia|financeir[oa]|financas|contabilidade|contabil|contabilista|contador|faturacao|auditoria|tesouraria|tesoureiro|credito|emprestimo|hipoteca|cambial)\b/i
      },
      {
        sector: 'admin_hr',
        pattern: /\b(human resources|hr|recruiter|recruiting|talent acquisition|people ops|people operations|executive assistant|office manager|administrative assistant|administration|recursos humanos|recrutamento|administrativo|administrativa|secretaria|secretariado)\b/i
      },
      {
        sector: 'education',
        pattern: /\b(teacher|tutor|instructor|professor|educator|education|curriculum|e-learning|learning & development|learning partner|instructional design|academic|school|university|educacao|docente|formador|formadora|ensino)\b/i
      },
      {
        sector: 'creative',
        pattern: /\b(ui\/ux|ux design|ui design|product design|graphic design|creative director|illustrator|video editor|multimedia|journalist|editor|copywriter|content writer|seo writer|communications|public relations|design grafico|comunicacao|jornalismo)\b/i
      },
      {
        sector: 'sales_marketing',
        pattern: /\b(sales|account executive|account manager|account director|account strategist|business development|sdr|bdr|partner manager|marketing|growth|seo|sem|paid media|social media|brand manager|e-commerce|retail|delegado comercial|vendedor|vendedora|vendas|comercial|publicidade|seller)\b/i
      },
      {
        sector: 'support',
        pattern: /\b(customer support|customer success|customer service|help desk|service desk|support specialist|client partner|hospitality|hotel|travel|tourism|atendimento|suporte ao cliente|turismo|hotelaria)\b/i
      },
      {
        sector: 'engineering',
        pattern: /\b(civil engineer|mechanical engineer|electrical engineer|industrial engineer|manufacturing|structural engineer|construction|hvac|solar|autocad|engenheiro civil|engenharia civil|engenheiro mecanico|engenheiro eletrico|arquitetura|arquitecto|construcao|petroleo|minas)\b/i
      },
      {
        sector: 'operations',
        pattern: /\b(operations|supply chain|logistics|procurement|warehouse|inventory|freight|fleet|project manager|program manager|programme lead|coo|chief operating|operacoes|logistica|compras|suprimentos|armazem|frota)\b/i
      },
      {
        sector: 'tech',
        pattern: /\b(software|developer|programmer|frontend|backend|fullstack|full-stack|devops|sre|cloud|data engineer|data scientist|machine learning|ai engineer|qa|tester|cybersecurity|sysadmin|it support|desenvolvedor|programador)\b/i
      }
    ];

    for (const rule of rules) {
      if (rule.pattern.test(titleRaw)) return rule.sector;
    }
    for (const rule of rules) {
      if (rule.pattern.test(primaryText)) return rule.sector;
    }
    return 'operations';
  }

  function inferCandidateSectors(input: {
    prefRoles: string[];
    personalTitle: string;
    experienceRoles: string;
    experienceHighlights?: string;
    educationDegrees?: string;
    trainingsText?: string;
    competenciesText: string;
    experienceCompanies?: string;
    competencyCategories?: string;
  }): { primary: Set<JobSectorId>; scores: Map<JobSectorId, number>; hasComplianceSignal: boolean } {
    const scores = new Map<JobSectorId, number>();
    let hasComplianceSignal = false;

    const addScore = (text: string, weight: number, allowNoiseStripped: boolean = true) => {
      const rawNorm = normalizeTextToken(text);
      if (!rawNorm) return;
      const clean = allowNoiseStripped ? stripNonDomainNoisePhrases(rawNorm) : rawNorm;
      if (!clean) return;

      if (/\b(compliance|aml|kyc|fatca|anti-money laundering|conformidade|legislacao cambial|regulatory|grc|auditoria interna|internal audit)\b/i.test(clean)) {
        hasComplianceSignal = true;
      }

      const sectorPatterns: Array<{ sector: JobSectorId; pattern: RegExp }> = [
        { sector: 'tech', pattern: /\b(software|developer|programmer|frontend|front-end|backend|back-end|fullstack|full-stack|devops|sre|cloud engineer|data engineer|data scientist|data analyst|machine learning|ai engineer|ai developer|inteligencia artificial|qa engineer|cybersecurity|sysadmin|react|typescript|javascript|python|node|java|golang|kubernetes|docker|aws|azure|gcp|desenvolvedor|programador|engenheiro de software|engenharia informatica|ciencia da computacao|ciencias da computacao|computer science|sistemas de informacao|engenharia de dados|it support|banco de dados|base de dados)\b/gi },
        { sector: 'health', pattern: /\b(healthcare|medical|nurse|nursing|clinical|doctor|physician|pharma|pharmacist|pharmaceutical|therapist|hospital|dental|biotech|saude|medico|medicina|enfermagem|enfermeir[oa]|clinico|farmacia|farmaceutic[oa]|psicolog|nutricion|nutricao|fisioterap|biologia|biomedic)\b/gi },
        { sector: 'legal', pattern: /\b(legal|lawyer|attorney|counsel|paralegal|compliance|regulatory|contract law|aml|kyc|fatca|juridico|direito|advogado|advogada|advocacia|solicitadoria|ciencias juridicas|conformidade normativa)\b/gi },
        { sector: 'finance', pattern: /\b(finance|financial|accountant|accounting|cpa|cfa|controller|audit|auditor|bookkeeper|tax|treasury|treasurer|payroll|fintech|banking|banker|bank|investment|billing|fp&a|loan|mortgage|lending|underwriting|credit risk|financeiro|financeira|financas|economia|economista|contabilidade|contabil|contabilista|faturacao|auditoria|tesouraria|tesoureiro|credito|orcamento|gestao financeira|banca|bancari[oa]s?|banco|cambial)\b/gi },
        { sector: 'admin_hr', pattern: /\b(human resources|recruiter|recruiting|talent acquisition|people ops|executive assistant|office manager|business administration|recursos humanos|recrutamento|administrativo|administracao|gestao de empresas|secretariado)\b/gi },
        { sector: 'education', pattern: /\b(teacher|tutor|instructor|professor|educator|education|curriculum|e-learning|instructional|academic|educacao|docente|formador|ensino|pedagog|pedagogia|letras|ensino basico)\b/gi },
        { sector: 'sales_marketing', pattern: /\b(sales manager|account executive|account manager|business development|sdr|bdr|marketing manager|seo|sem|paid media|social media|brand manager|copywriter|e-commerce|retail|vendas|delegado comercial|vendedor|publicidade|relacoes publicas|marketing digital)\b/gi },
        { sector: 'support', pattern: /\b(customer support|customer success|customer service|help desk|service desk|hospitality|hotel|travel|tourism|suporte ao cliente|turismo|hotelaria)\b/gi },
        { sector: 'creative', pattern: /\b(ui\/ux|ux design|ui design|product design|graphic design|creative director|illustrator|video editor|multimedia|journalist|writer|public relations|figma|design grafico|comunicacao social|jornalismo|audiovisual)\b/gi },
        { sector: 'engineering', pattern: /\b(civil engineer|mechanical engineer|electrical engineer|industrial engineer|manufacturing|structural|construction|hvac|solar|autocad|engenheiro civil|engenharia civil|engenheiro mecanico|engenharia mecanica|engenheiro eletrico|engenharia eletrica|engenharia industrial|eletrotecnica|arquitetura|construcao|agronomia|engenharia de petroleos)\b/gi },
        { sector: 'operations', pattern: /\b(supply chain|logistics|procurement|warehouse|inventory|freight|fleet|project manager|program manager|logistica|compras|suprimentos|armazem|frota|gestor de projetos|cadeia de suprimentos|comercio internacional)\b/gi }
      ];
      for (const sp of sectorPatterns) {
        const matches = clean.match(sp.pattern);
        if (matches && matches.length > 0) {
          scores.set(sp.sector, (scores.get(sp.sector) || 0) + matches.length * weight);
        }
      }
    };

    // Role identity and formal degree strongly dominate; supporting highlights/courses get low weight
    // so a single secondary certificate (e.g. "Marketing Digital", "Basic Computer") never hijacks the profile.
    addScore(input.prefRoles.join(' '), 5.0);
    addScore(input.experienceRoles, 4.5);
    addScore(input.personalTitle, 4.2);
    addScore(input.experienceCompanies || '', 2.8);
    addScore(input.educationDegrees || '', 3.6);
    addScore(input.competencyCategories || '', 1.8);
    addScore(input.experienceHighlights || '', 0.65);
    addScore(input.trainingsText || '', 0.35);

    const ranked = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
    const primary = new Set<JobSectorId>();
    if (ranked.length === 0) return { primary, scores, hasComplianceSignal };
    const topScore = ranked[0][1];
    primary.add(ranked[0][0]);
    for (let i = 1; i < ranked.length; i++) {
      if (ranked[i][1] >= Math.max(5.5, topScore * 0.42) && primary.size < 2) {
        primary.add(ranked[i][0]);
      }
    }
    return { primary, scores, hasComplianceSignal };
  }

  function interleaveJobsBySector(jobs: any[], limit: number = 80): any[] {
    const buckets = new Map<string, any[]>();
    for (const job of jobs) {
      const sec = String(job.sector || 'operations');
      if (!buckets.has(sec)) buckets.set(sec, []);
      buckets.get(sec)!.push(job);
    }

    const orderedSectors = [
      ...ALL_JOB_SECTORS.filter((s) => (buckets.get(s)?.length || 0) > 0),
      ...Array.from(buckets.keys()).filter((k) => !ALL_JOB_SECTORS.includes(k as JobSectorId))
    ];

    const result: any[] = [];
    const seenIds = new Set<string>();
    let round = 0;
    while (result.length < limit && orderedSectors.length > 0) {
      let addedInRound = false;
      for (const sec of orderedSectors) {
        const list = buckets.get(sec);
        if (list && round < list.length) {
          const candidate = list[round];
          if (!seenIds.has(candidate.id)) {
            seenIds.add(candidate.id);
            result.push(candidate);
            addedInRound = true;
            if (result.length >= limit) break;
          }
        }
      }
      if (!addedInRound) break;
      round += 1;
    }
    return result;
  }

  function normalizeTextToken(raw: string): string {
    return (raw || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9+#.\-\s/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function decodeHtmlEntities(str: string): string {
    return (str || '')
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = parseInt(dec, 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      })
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripHtmlTags(html: string): string {
    return decodeHtmlTagsAndWhitespace(decodeHtmlEntities(html || ''));
  }

  function decodeHtmlTagsAndWhitespace(text: string): string {
    return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function tokenizeMeaningful(raw: string): string[] {
    const norm = normalizeTextToken(raw);
    if (!norm) return [];
    return norm
      .split(/[\s,/|;:()[\]]+/)
      .map((t) => t.replace(/^\.+|\.+$/g, '').replace(/^-+|-+$/g, '').trim())
      .filter((t) => {
        if (!t) return false;
        if (/^\d+$/.test(t) || /^\d+[a-z]{0,2}$/i.test(t)) return false; // drop years, counts, ordinals (10, 2025, 4o)
        if (JOB_STOPWORDS.has(t)) return false;
        if (t.length < 3) return ALLOWED_SHORT_TOKENS.has(t);
        return true;
      });
  }

  // Generic worldwide candidate location resolver (handles "City, Country", "Province, Country", ISO code, etc.)
  function resolveCandidateLocationFromCv(rawLocation: string): {
    country: ReturnType<typeof resolveCountryEntry>;
    countryHints: string[];
    cityHints: string[];
  } {
    const clean = (rawLocation || '').trim();
    if (!clean) return { country: null, countryHints: [], cityHints: [] };
    const parts = clean
      .split(/[,;|/\n]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    let country: ReturnType<typeof resolveCountryEntry> = null;
    // Try right-to-left (country usually appears last: "City, State, Country")
    for (let i = parts.length - 1; i >= 0; i--) {
      const candidate = resolveCountryEntry(parts[i]);
      if (candidate && candidate.code !== 'remoto_global') {
        country = candidate;
        break;
      }
    }
    if (!country) {
      const whole = resolveCountryEntry(clean);
      if (whole && whole.code !== 'remoto_global') country = whole;
    }

    const countryHints = country ? buildCountryMatchHints(country).filter((h) => h.length >= 3) : [];
    const cityHints: string[] = [];
    for (const part of parts) {
      const normP = normalizeLocationToken(part);
      if (normP.length >= 3 && (!country || (normP !== normalizeLocationToken(country.nameEn) && normP !== normalizeLocationToken(country.namePt)))) {
        if (!cityHints.includes(normP)) cityHints.push(normP);
      }
    }
    return { country, countryHints, cityHints };
  }

  // Generic language & proficiency parser (works for all CV language labels in PT/EN/ES/FR/DE/IT)
  type LangIso = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'it';
  function normalizeLanguageIso(rawName: string): LangIso | null {
    const norm = normalizeTextToken(rawName);
    if (!norm) return null;
    if (/\b(portugues|portuguese|pt-br|pt-pt|\bpt\b)\b/.test(norm)) return 'pt';
    if (/\b(ingles|english|ingl|\ben\b)\b/.test(norm)) return 'en';
    if (/\b(espanhol|spanish|castellano|castelhano|espanol|\bes\b)\b/.test(norm)) return 'es';
    if (/\b(frances|french|francais|\bfr\b)\b/.test(norm)) return 'fr';
    if (/\b(alemao|german|deutsch|\bde\b)\b/.test(norm)) return 'de';
    if (/\b(italiano|italian|\bit\b)\b/.test(norm)) return 'it';
    return null;
  }

  function parseLanguageProficiency(rawLevel: string): 1 | 2 | 3 {
    const norm = normalizeTextToken(rawLevel);
    if (!norm) return 2;
    if (/\b(a1|a2|basic|basico|basica|beginner|elementary|elementar|iniciante|nocoes|rudimentar|pouco)\b/.test(norm)) {
      return 1;
    }
    if (/\b(c1|c2|native|nativo|nativa|materna|mother|fluent|fluente|bilingue|bilingual|advanced|avancado|avancada|proficient|proficiencia)\b/.test(norm)) {
      return 3;
    }
    return 2;
  }

  function parseCandidateLanguages(rawLanguages: any): Map<LangIso, 1 | 2 | 3> {
    const map = new Map<LangIso, 1 | 2 | 3>();
    if (!Array.isArray(rawLanguages)) return map;
    for (const item of rawLanguages) {
      let iso: LangIso | null = null;
      let level: 1 | 2 | 3 = 2;
      if (typeof item === 'string') {
        iso = normalizeLanguageIso(item);
        level = parseLanguageProficiency(item);
      } else if (item && typeof item === 'object') {
        iso = normalizeLanguageIso(String(item.name || item.language || ''));
        level = parseLanguageProficiency(String(item.level || item.proficiency || ''));
      }
      if (iso) {
        const prev = map.get(iso);
        if (!prev || level > prev) map.set(iso, level);
      }
    }
    return map;
  }

  function detectJobLanguage(job: any): LangIso {
    const titleRaw = String(job?.title || '');
    const titleLower = titleRaw.toLowerCase();
    const descSample = String(job?.descriptionSnippet || '').slice(0, 600).toLowerCase();
    const combined = `${titleLower} ${descSample}`;

    // Strong explicit German markers
    if (
      /\(\s*m\s*\/\s*w\s*\/\s*d\s*\)|\(\s*w\s*\/\s*m\s*\/\s*d\s*\)|\(\s*d\s*\/\s*m\s*\/\s*w\s*\)|\bm\/w\/d\b|\bw\/m\/d\b|\bgn\b/i.test(titleRaw) ||
      /\b(praktikant\*?in|werkstudent\*?in|mitarbeiter\*?in|sachbearbeiter|buchhalter|entwickler|berater\*?in|vertrieb|kundenservice|bereichsleiter|german speaking)\b/i.test(titleLower) ||
      /\b(wir suchen|deine aufgaben|was du mitbringst|unser angebot|fuer unsere|für unsere|und wir|sowie)\b/i.test(descSample)
    ) {
      return 'de';
    }

    // Strong explicit French markers
    if (
      /\(\s*h\s*\/\s*f\s*\)|\(\s*f\s*\/\s*h\s*\)|\bh\/f\b|\bf\/h\b|\bstage\b|\balternance\b|\bcdi\b|\bcdd\b/i.test(titleRaw) ||
      /\b(french speaking|france team|responsable|charge d|comptable|developpeur|développeur|ingenieur|ingénieur|conseiller|gestionnaire)\b/i.test(titleLower) ||
      /\b(nous recherchons|votre mission|votre profil|vous avez|notre equipe|notre équipe|au sein de)\b/i.test(descSample)
    ) {
      return 'fr';
    }

    // Portuguese markers (source portals or clear PT words)
    if (
      job?.sourcePortal === 'jobartis' ||
      job?.sourcePortal === 'angoemprego' ||
      /\b(portuguese speaking|fala portugues|lingua portuguesa)\b/i.test(combined) ||
      /\b(coordenador|tesoureiro|contabilista|contabilidade|gestao|operacoes|vendas|comercial|delegado|tecnico|assistente|analista|engenheiro|diretor|gerente|estagio|procura-se|vaga de|em angola|em portugal|no brasil|luanda|lisboa|porto|sao paulo)\b/i.test(
        normalizeTextToken(titleRaw)
      ) ||
      /\b(procuramos|buscamos|requisitos|funcoes|funções|experiência em|experiencia em|local de trabalho|candidatar|remuneração|remuneracao)\b/i.test(descSample)
    ) {
      return 'pt';
    }

    // Spanish markers
    if (
      /\b(spanish speaking|habla hispana|en espanol|en español)\b/i.test(combined) ||
      /\b(nosotros|buscamos|requisitos|nuestra empresa|puesto de|contrato indefinido|trabajo remoto)\b/i.test(descSample)
    ) {
      return 'es';
    }

    // Default to English for international feeds
    return 'en';
  }

  function hasWordBoundaryMatch(haystack: string, phrase: string): boolean {
    if (!haystack || !phrase) return false;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return regex.test(haystack);
  }

  const LANG_LABELS_PT: Record<LangIso, string> = {
    pt: 'Português',
    en: 'Inglês',
    es: 'Espanhol',
    fr: 'Francês',
    de: 'Alemão',
    it: 'Italiano'
  };

  function formatSalaryField(salary: any, fallbackCurrency?: string, fallbackPeriod?: string): string | null {
    if (salary == null) return null;
    if (typeof salary === 'string') return salary.trim() || null;
    if (typeof salary === 'number' && Number.isFinite(salary) && salary > 0) {
      const curPrefix = fallbackCurrency ? `${fallbackCurrency.toUpperCase()} ` : '';
      return `${curPrefix}${salary.toLocaleString('pt-PT')}${fallbackPeriod || ''}`;
    }
    if (typeof salary === 'object') {
      const { min, max, currency: cur, period } = salary as {
        min?: number | null;
        max?: number | null;
        currency?: string | null;
        period?: string | null;
      };
      const periodMap: Record<string, string> = {
        year: '/ano',
        annual: '/ano',
        yearly: '/ano',
        month: '/mês',
        monthly: '/mês',
        hour: '/hora',
        hourly: '/hora',
        day: '/dia',
        week: '/semana'
      };
      const effPeriod = period || fallbackPeriod;
      const pSuffix = effPeriod ? periodMap[String(effPeriod).toLowerCase()] || `/${effPeriod}` : '';
      const effCur = cur || fallbackCurrency;
      const curPrefix = effCur ? `${String(effCur).toUpperCase()} ` : '';
      const minNum = typeof min === 'number' && min > 0 ? min : null;
      const maxNum = typeof max === 'number' && max > 0 ? max : null;
      if (minNum && maxNum && minNum !== maxNum) {
        return `${curPrefix}${minNum.toLocaleString('pt-PT')} – ${maxNum.toLocaleString('pt-PT')}${pSuffix}`;
      }
      if (minNum || maxNum) {
        const val = (minNum || maxNum) as number;
        return `${curPrefix}${val.toLocaleString('pt-PT')}${pSuffix}`;
      }
    }
    return null;
  }

  async function fetchCachedExternal(
    cacheKey: string,
    url: string,
    mode: 'json' | 'text' = 'json',
    ttlMs: number = 10 * 60 * 1000,
    timeoutMs: number = 6500
  ): Promise<any> {
    const cached = radarCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: mode === 'json' ? 'application/json' : 'text/html,application/xhtml+xml',
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
        }
      });
      if (!resp.ok) {
        const err: any = new Error(`${url} respondeu HTTP ${resp.status}`);
        err.status = resp.status;
        err.retryAfter = Number(resp.headers.get('retry-after') || 0);
        throw err;
      }
      const payload = mode === 'json' ? await resp.json() : await resp.text();
      radarCache.set(cacheKey, {
        expiresAt: Date.now() + ttlMs,
        payload
      });
      if (radarCache.size > 450) {
        const oldestKey = radarCache.keys().next().value;
        if (oldestKey) radarCache.delete(oldestKey);
      }
      return payload;
    } catch (err) {
      if (cached) {
        return cached.payload;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function fetchRadarApiJson(pathWithQuery: string): Promise<any> {
    return fetchCachedExternal(`radar:${pathWithQuery}`, `${RADAR_BASE_URL}${pathWithQuery}`, 'json', 12 * 60 * 1000, 6500);
  }

  const radarCatalogJobs = new Map<string, any>();
  let radarCatalogNextPage = 1;
  let radarCatalogKnownTotal = 0;
  let radarRateLimitUntil = 0;
  let radarWarmupRunning = false;

  function normalizeRadarJobItem(job: any): any | null {
    if (!job?.id) return null;
    const applyUrl = job.applyUrl || job.url || `${RADAR_BASE_URL}/jobs/${encodeURIComponent(job.id)}`;
    return {
      id: String(job.id),
      title: String(job.title || ''),
      company: String(job.company || ''),
      workplace: String(job.workplace || 'remote'),
      locations: Array.isArray(job.locations) ? job.locations.map((l: any) => String(l)) : [],
      allowedCountries: Array.isArray(job.allowedCountries)
        ? job.allowedCountries.map((c: any) => String(c))
        : [],
      category: job.category ? String(job.category) : null,
      seniority: job.seniority ? String(job.seniority) : null,
      employmentType: detectNormalizedContractType([job.employmentType], job.title),
      salary: formatSalaryField(job.salary),
      skills: Array.isArray(job.skills) ? job.skills.map((s: any) => String(s)) : [],
      tags: Array.isArray(job.tags) ? job.tags.map((t: any) => String(t)) : [],
      descriptionSnippet: '',
      sourcePortal: 'radar',
      sourceName: 'Radar de Vagas',
      postedAt: job.postedAt || job.firstSeenAt || null,
      applyUrl: String(applyUrl),
      portalUrl: `${RADAR_BASE_URL}/jobs/${encodeURIComponent(job.id)}`
    };
  }

  function ingestRadarResponse(resp: any): number {
    if (!resp || typeof resp !== 'object') return 0;
    if (typeof resp.total === 'number' && resp.total > radarCatalogKnownTotal) {
      radarCatalogKnownTotal = resp.total;
    }
    let added = 0;
    if (Array.isArray(resp.jobs)) {
      for (const raw of resp.jobs) {
        const norm = normalizeRadarJobItem(raw);
        if (norm && !radarCatalogJobs.has(norm.id)) {
          radarCatalogJobs.set(norm.id, norm);
          added += 1;
        }
      }
    }
    return added;
  }

  async function fetchSingleRadarPageSafe(pathWithQuery: string): Promise<any | null> {
    const cacheKey = `radar:${pathWithQuery}`;
    const cached = radarCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      ingestRadarResponse(cached.payload);
      return cached.payload;
    }
    if (Date.now() < radarRateLimitUntil) {
      if (cached) ingestRadarResponse(cached.payload);
      return cached?.payload || null;
    }
    try {
      const data = await fetchRadarApiJson(pathWithQuery);
      ingestRadarResponse(data);
      return data;
    } catch (err: any) {
      if (err?.status === 429 || String(err?.message || '').includes('429')) {
        const waitSec = Number(err?.retryAfter || 25);
        radarRateLimitUntil = Date.now() + Math.max(15, Math.min(90, waitSec)) * 1000;
      }
      if (cached) {
        ingestRadarResponse(cached.payload);
        return cached.payload;
      }
      return null;
    }
  }

  const linkedInCatalogJobs = new Map<string, any>();
  const jobartisCatalogJobs = new Map<string, any>();
  const angoEmpregoCatalogJobs = new Map<string, any>();

  function getPublicSeoSampleJobs(limit = 15): SeoJobPostingItem[] {
    const pools = [
      radarCatalogJobs.values(),
      linkedInCatalogJobs.values(),
      jobartisCatalogJobs.values(),
      angoEmpregoCatalogJobs.values()
    ];
    const results: SeoJobPostingItem[] = [];
    const seenIds = new Set<string>();
    const iterators = pools.map((p) => p[Symbol.iterator]());
    while (results.length < limit) {
      let progressed = false;
      for (const it of iterators) {
        if (results.length >= limit) break;
        const next = it.next();
        if (next.done || !next.value) continue;
        progressed = true;
        const job = next.value;
        const id = String(job.id || '');
        const title = String(job.title || '').trim();
        if (!id || !title || seenIds.has(id)) continue;
        seenIds.add(id);
        results.push({
          id,
          title,
          company: job.company || null,
          workplace: job.workplace || null,
          locations: Array.isArray(job.locations) ? job.locations : [],
          employmentType: job.employmentType || null,
          postedAt: job.postedAt || null,
          skills: Array.isArray(job.skills) ? job.skills.slice(0, 8) : [],
          category: job.category || null,
          salary: job.salary || null,
          descriptionSnippet: job.descriptionSnippet || null
        });
      }
      if (!progressed) break;
    }
    return results;
  }

  function scheduleRadarBackgroundWarmup() {
    if (process.env.VERCEL || radarWarmupRunning) return;
    const totalPages = radarCatalogKnownTotal > 0 ? Math.ceil(radarCatalogKnownTotal / 50) : 250;
    if (radarCatalogNextPage > totalPages) return;
    radarWarmupRunning = true;
    const step = async () => {
      try {
        const maxPages = radarCatalogKnownTotal > 0 ? Math.ceil(radarCatalogKnownTotal / 50) : 250;
        if (radarCatalogNextPage > maxPages) {
          radarWarmupRunning = false;
          return;
        }
        if (Date.now() >= radarRateLimitUntil) {
          const batchSize = 8;
          const pagesToFetch: number[] = [];
          for (let i = 0; i < batchSize && radarCatalogNextPage + i <= maxPages; i++) {
            pagesToFetch.push(radarCatalogNextPage + i);
          }
          if (pagesToFetch.length === 0) {
            radarWarmupRunning = false;
            return;
          }
          const results = await Promise.all(
            pagesToFetch.map((p) => fetchSingleRadarPageSafe(`/api/jobs?page=${p}&pageSize=50`))
          );
          let advanced = 0;
          let hitEmpty = false;
          for (const res of results) {
            if (res && Array.isArray(res.jobs)) {
              if (res.jobs.length === 0) {
                hitEmpty = true;
                break;
              }
              advanced += 1;
            } else {
              break;
            }
          }
          if (advanced > 0) {
            radarCatalogNextPage += advanced;
          }
          if (hitEmpty) {
            radarWarmupRunning = false;
            return;
          }
        }
      } catch {
        // ignore transient background error
      }
      setTimeout(step, 450);
    };
    setTimeout(step, 250);
  }

  function warmAllPortalsOnBoot() {
    if (process.env.VERCEL) return;
    setTimeout(() => {
      scheduleRadarBackgroundWarmup();
      void fetchJobartisJobs(12).catch(() => []);
      void fetchAngoEmpregoJobs(8).catch(() => []);
      void fetchHimalayasJobs(18).catch(() => []);
      void fetchArbeitnowJobs(22).catch(() => []);
      void fetchLinkedInGuestJobsMulti('', 'Angola', [0, 10, 20, 30, 40]).catch(() => []);
    }, 1500);
  }

  async function fetchLinkedInGuestJobsPage(keywords: string, location?: string, start: number = 0): Promise<any[]> {
    const cleanKeywords = (keywords || '').trim();
    const cleanLocation = (location || '').trim();
    if (!cleanKeywords && !cleanLocation) return [];
    const params = new URLSearchParams({ start: String(Math.max(0, start)) });
    if (cleanKeywords) params.set('keywords', cleanKeywords);
    if (cleanLocation) params.set('location', cleanLocation);
    const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`;
    const html: string = await fetchCachedExternal(`linkedin:${params.toString()}`, url, 'text', 10 * 60 * 1000, 6000);
    const items: any[] = [];
    const liMatches = html.match(/<li>[\s\S]*?<\/li>/gi) || [];
    for (const block of liMatches) {
      const urnMatch = block.match(/data-entity-urn="urn:li:jobPosting:(\d+)"/i);
      const hrefMatch = block.match(/<a[^>]+class="[^"]*base-card__full-link[^"]*"[^>]+href="([^"]+)"/i);
      const titleMatch = block.match(/<h3[^>]+class="[^"]*base-search-card__title[^"]*"[^>]*>([\s\S]*?)<\/h3>/i);
      const companyMatch = block.match(/<h4[^>]+class="[^"]*base-search-card__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h4>/i);
      const locMatch = block.match(/<span[^>]+class="[^"]*job-search-card__location[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const timeMatch = block.match(/<time[^>]+datetime="([^"]+)"/i);

      const jobId = urnMatch?.[1];
      const title = stripHtmlTags(titleMatch?.[1] || '');
      const company = stripHtmlTags(companyMatch?.[1] || '');
      const applyHref = decodeHtmlEntities(hrefMatch?.[1] || '');
      if (!title || !company || !applyHref || !/^https?:\/\//i.test(applyHref)) continue;

      const locText = stripHtmlTags(locMatch?.[1] || '');
      const isRemote = /remote|remoto|teletrabalho|anywhere/i.test(`${title} ${locText}`);
      const isHybrid = /hybrid|hibrido|híbrido/i.test(`${title} ${locText}`);
      const locHintLower = cleanLocation.toLowerCase();
      const allowedCountries: string[] = [];
      if (locHintLower && /angola/i.test(`${locText} ${locHintLower}`)) {
        allowedCountries.push('angola', 'ao');
      }

      const item = {
        id: `linkedin:${jobId || encodeURIComponent(applyHref.slice(0, 80))}`,
        title,
        company,
        workplace: isRemote ? 'remote' : isHybrid ? 'hybrid' : 'onsite',
        locations: locText ? [locText] : cleanLocation ? [cleanLocation] : [],
        allowedCountries,
        category: null,
        seniority: null,
        employmentType: detectNormalizedContractType([], title),
        salary: null,
        skills: [],
        tags: [],
        descriptionSnippet: '',
        sourcePortal: 'linkedin',
        sourceName: 'LinkedIn',
        postedAt: timeMatch?.[1] ? `${timeMatch[1]}T12:00:00.000Z` : new Date().toISOString(),
        applyUrl: applyHref,
        portalUrl: applyHref
      };
      items.push(item);
      if (linkedInCatalogJobs.size > 4000) {
        const firstKey = linkedInCatalogJobs.keys().next().value;
        if (firstKey) linkedInCatalogJobs.delete(firstKey);
      }
      linkedInCatalogJobs.set(item.id, item);
    }
    return items;
  }

  async function fetchLinkedInGuestJobsMulti(
    keywords: string,
    location?: string,
    starts: number[] = [0, 10, 20]
  ): Promise<any[]> {
    const out: any[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < starts.length; i += 2) {
      const pair = starts.slice(i, i + 2);
      const batchRes = await Promise.all(
        pair.map((s) => fetchLinkedInGuestJobsPage(keywords, location, s).catch(() => []))
      );
      let anyAdded = false;
      for (const arr of batchRes) {
        for (const item of arr) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            out.push(item);
            anyAdded = true;
          }
        }
      }
      if (!anyAdded && i > 0) break;
      if (i + 2 < starts.length) {
        await new Promise((r) => setTimeout(r, 180));
      }
    }
    return out;
  }

  async function fetchLinkedInGuestJobs(keywords: string, location?: string): Promise<any[]> {
    return fetchLinkedInGuestJobsMulti(keywords, location, [0, 10]);
  }

  function detectNormalizedContractType(rawList: any[], title?: string, snippet?: string): string | null {
    const combinedRaw = [
      ...(Array.isArray(rawList) ? rawList.map((x) => String(x || '')) : []),
      String(title || ''),
      String(snippet || '').slice(0, 350)
    ]
      .join(' ')
      .toLowerCase();

    if (/\b(intern|internship|estagio|estágio|trainee|apprentice)\b/i.test(combinedRaw)) {
      return 'internship';
    }
    if (/\b(part[\s_-]?time|meio[\s_-]?periodo|meio[\s_-]?período)\b/i.test(combinedRaw)) {
      return 'part_time';
    }
    if (/\b(contract|contractor|freelance|freelancer|pj|b2b|temporar[yi]|consultant)\b/i.test(combinedRaw)) {
      return 'contract';
    }
    if (/\b(full[\s_-]?time|permanent|tempo[\s_-]?integral|clt|efetivo|indefinite)\b/i.test(combinedRaw)) {
      return 'full_time';
    }
    return null;
  }

  async function fetchRemotiveJobs(searchTerm?: string, categorySlug?: string): Promise<{ jobs: any[]; total: number }> {
    const queryParams: string[] = [];
    if (categorySlug) queryParams.push(`category=${encodeURIComponent(categorySlug)}`);
    if (searchTerm) queryParams.push(`search=${encodeURIComponent(searchTerm)}`);
    queryParams.push('limit=40');
    const q = `?${queryParams.join('&')}`;
    const data = await fetchCachedExternal(`remotive:${q}`, `https://remotive.com/api/remote-jobs${q}`, 'json', 8 * 60 * 1000, 6000);
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    const normalized = list.map((j: any) => {
      const desc = stripHtmlTags(String(j.description || '')).slice(0, 2600);
      return {
        id: `remotive:${j.id}`,
        title: String(j.title || ''),
        company: String(j.company_name || ''),
        workplace: 'remote',
        locations: j.candidate_required_location ? [String(j.candidate_required_location)] : ['Worldwide'],
        allowedCountries: [],
        category: j.category ? String(j.category) : null,
        seniority: null,
        employmentType: detectNormalizedContractType([j.job_type], j.title, desc),
        salary: formatSalaryField(j.salary),
        skills: Array.isArray(j.tags) ? j.tags.map((t: any) => String(t)) : [],
        tags: Array.isArray(j.tags) ? j.tags.map((t: any) => String(t)) : [],
        descriptionSnippet: desc,
        sourcePortal: 'remotive',
        sourceName: 'Remotive',
        postedAt: j.publication_date || null,
        applyUrl: String(j.url || ''),
        portalUrl: String(j.url || '')
      };
    });
    return { jobs: normalized, total: Number(data?.['total-job-count'] || data?.['job-count'] || normalized.length) };
  }

  async function fetchRemotiveMultiSector(requestedArea?: string): Promise<{ jobs: any[]; total: number }> {
    const areaMap: Record<string, string[]> = {
      finance: ['finance'],
      health: ['medical'],
      admin_hr: ['human-resources'],
      sales_marketing: ['sales', 'marketing'],
      legal: ['legal', 'compliance'],
      education: ['education'],
      operations: ['operations', 'supply-chain', 'project-management'],
      support: ['customer-service', 'travel-and-hospitality'],
      creative: ['design', 'writing'],
      engineering: ['engineering'],
      tech: ['software-development']
    };
    const slugs =
      requestedArea && requestedArea !== 'all' && areaMap[requestedArea]
        ? areaMap[requestedArea]
        : ['finance', 'medical', 'human-resources', 'sales', 'marketing', 'legal', 'education', 'operations', 'customer-service', 'design'];

    const batches = await Promise.all(
      slugs.map((slug) => fetchRemotiveJobs(undefined, slug).catch(() => ({ jobs: [], total: 0 })))
    );
    const jobs = batches.flatMap((b) => b.jobs);
    const total = batches.reduce((acc, b) => acc + Number(b.total || 0), 0);
    return { jobs, total };
  }

  async function fetchArbeitnowJobs(maxPages: number = 22): Promise<any[]> {
    const pageNums = Array.from({ length: Math.max(1, Math.min(28, maxPages)) }, (_, i) => i + 1);
    const pages = await Promise.all(
      pageNums.map((p) =>
        fetchCachedExternal(
          `arbeitnow:p${p}`,
          `https://www.arbeitnow.com/api/job-board-api?page=${p}`,
          'json',
          15 * 60 * 1000,
          7000
        ).catch(() => null)
      )
    );
    const list = pages.flatMap((p) => (Array.isArray(p?.data) ? p.data : []));
    const seenSlugs = new Set<string>();
    const uniqueList = list.filter((j: any) => {
      const slug = String(j?.slug || '').trim();
      if (!slug || seenSlugs.has(slug)) return false;
      seenSlugs.add(slug);
      return true;
    });
    return uniqueList.map((j: any) => {
      const desc = stripHtmlTags(String(j.description || '')).slice(0, 2600);
      const types = Array.isArray(j.job_types) ? j.job_types.map((t: any) => String(t)) : [];
      return {
        id: `arbeitnow:${j.slug}`,
        title: String(j.title || ''),
        company: String(j.company_name || ''),
        workplace: j.remote ? 'remote' : 'onsite',
        locations: j.location ? [String(j.location)] : [],
        allowedCountries: [],
        category: null,
        seniority: null,
        employmentType: detectNormalizedContractType(types, j.title, desc),
        salary: null,
        skills: Array.isArray(j.tags) ? j.tags.map((t: any) => String(t)) : [],
        tags: types,
        descriptionSnippet: desc,
        sourcePortal: 'arbeitnow',
        sourceName: 'Arbeitnow',
        postedAt: typeof j.created_at === 'number' ? new Date(j.created_at * 1000).toISOString() : null,
        applyUrl: String(j.url || ''),
        portalUrl: String(j.url || '')
      };
    });
  }

  function mapJobicyItem(j: any): any {
    const desc = stripHtmlTags(String(j.jobDescription || j.jobExcerpt || '')).slice(0, 2600);
    const types = Array.isArray(j.jobType) ? j.jobType.map((t: any) => String(t)) : [];
    const titleStr = decodeHtmlEntities(String(j.jobTitle || ''));
    return {
      id: `jobicy:${j.id}`,
      title: titleStr,
      company: decodeHtmlEntities(String(j.companyName || '')),
      workplace: 'remote',
      locations: j.jobGeo ? [String(j.jobGeo)] : ['Worldwide'],
      allowedCountries: [],
      category: Array.isArray(j.jobIndustry) ? j.jobIndustry.map((x: any) => decodeHtmlEntities(String(x))).join(', ') : null,
      seniority: j.jobLevel && j.jobLevel !== 'Any' ? String(j.jobLevel).toLowerCase() : null,
      employmentType: detectNormalizedContractType(types, titleStr, desc),
      salary: formatSalaryField(
        { min: j.salaryMin, max: j.salaryMax, currency: j.salaryCurrency, period: j.salaryPeriod }
      ),
      skills: [],
      tags: types,
      descriptionSnippet: desc,
      sourcePortal: 'jobicy',
      sourceName: 'Jobicy',
      postedAt: j.pubDate || null,
      applyUrl: String(j.url || ''),
      portalUrl: String(j.url || '')
    };
  }

  async function fetchJobicyJobs(tag?: string, requestedArea?: string): Promise<any[]> {
    const industryMap: Record<string, string[]> = {
      finance: ['accounting-finance'],
      health: ['healthcare'],
      admin_hr: ['hr'],
      sales_marketing: ['sales', 'marketing'],
      legal: ['legal'],
      education: ['education'],
      support: ['supporting'],
      creative: ['design'],
      operations: ['admin', 'supporting'],
      engineering: ['admin'],
      tech: ['dev']
    };

    const industriesToFetch =
      requestedArea && requestedArea !== 'all' && industryMap[requestedArea]
        ? industryMap[requestedArea]
        : ['healthcare', 'accounting-finance', 'hr', 'marketing', 'sales', 'legal', 'education', 'supporting', 'design'];

    const q = tag ? `?count=100&tag=${encodeURIComponent(tag)}` : '?count=100';
    const requests: Promise<any>[] = [
      fetchCachedExternal(`jobicy:${q}`, `https://jobicy.com/api/v2/remote-jobs${q}`, 'json', 10 * 60 * 1000, 6000).catch(() => null),
      ...industriesToFetch.map((ind) =>
        fetchCachedExternal(
          `jobicy:ind:${ind}`,
          `https://jobicy.com/api/v2/remote-jobs?count=50&industry=${encodeURIComponent(ind)}`,
          'json',
          12 * 60 * 1000,
          6000
        ).catch(() => null)
      )
    ];

    const responses = await Promise.all(requests);
    const seenIds = new Set<string>();
    const results: any[] = [];
    for (const data of responses) {
      const list = Array.isArray(data?.jobs) ? data.jobs : [];
      for (const j of list) {
        const mapped = mapJobicyItem(j);
        if (!mapped.id || seenIds.has(mapped.id)) continue;
        seenIds.add(mapped.id);
        results.push(mapped);
      }
    }
    return results;
  }

  async function fetchRemoteOkJobs(): Promise<any[]> {
    const data = await fetchCachedExternal('remoteok:all', 'https://remoteok.com/api', 'json', 8 * 60 * 1000, 6000);
    const list = Array.isArray(data) ? data.slice(1) : [];
    return list
      .filter((j: any) => j && j.position && j.company)
      .map((j: any) => {
        const desc = stripHtmlTags(String(j.description || '')).slice(0, 2600);
        const tags = Array.isArray(j.tags) ? j.tags.map((t: any) => String(t)) : [];
        return {
          id: `remoteok:${j.id || j.slug}`,
          title: String(j.position || ''),
          company: String(j.company || ''),
          workplace: 'remote',
          locations: j.location ? [String(j.location)] : ['Worldwide'],
          allowedCountries: [],
          category: null,
          seniority: null,
          employmentType: detectNormalizedContractType(tags, j.position, desc),
          salary: formatSalaryField({ min: j.salary_min, max: j.salary_max, currency: 'USD', period: 'year' }),
          skills: tags,
          tags,
          descriptionSnippet: desc,
          sourcePortal: 'remoteok',
          sourceName: 'RemoteOK',
          postedAt: j.date || (typeof j.epoch === 'number' ? new Date(j.epoch * 1000).toISOString() : null),
          applyUrl: String(j.apply_url || j.url || ''),
          portalUrl: String(j.url || '')
        };
      });
  }

  async function fetchReliefWebJobs(searchTerm?: string, countryNameEn?: string): Promise<any[]> {
    const queryParts = [searchTerm, countryNameEn].filter((v) => v && v.trim()).join(' ').trim();
    const qParam = queryParts ? `&query[value]=${encodeURIComponent(queryParts)}` : '';
    const url = `https://api.reliefweb.int/v2/jobs?appname=cv-studio&limit=100&preset=latest${qParam}`;
    const data = await fetchCachedExternal(`reliefweb:${queryParts}`, url, 'json', 10 * 60 * 1000, 4500);
    const list = Array.isArray(data?.data) ? data.data : [];
    return list.map((item: any) => {
      const f = item?.fields || {};
      const countries = Array.isArray(f.country) ? f.country.map((c: any) => String(c?.name || '')).filter(Boolean) : [];
      const cities = Array.isArray(f.city) ? f.city.map((c: any) => String(c?.name || '')).filter(Boolean) : [];
      const sources = Array.isArray(f.source) ? f.source.map((s: any) => String(s?.shortname || s?.name || '')).filter(Boolean) : [];
      const types = Array.isArray(f.type) ? f.type.map((t: any) => String(t?.name || '')).filter(Boolean) : [];
      const themes = Array.isArray(f.theme) ? f.theme.map((t: any) => String(t?.name || '')).filter(Boolean) : [];
      const titleStr = String(f.title || '');
      const desc = stripHtmlTags(String(f.body || f['body-html'] || '')).slice(0, 2400);
      const isRem = /remote|home[- ]based|telecommuting/i.test(`${titleStr} ${desc.slice(0, 400)}`);
      const locs = [...cities, ...countries];
      return {
        id: `reliefweb:${item.id}`,
        title: titleStr,
        company: sources[0] || 'ReliefWeb / UN & NGO',
        workplace: isRem ? 'remote' : 'onsite',
        locations: locs.length > 0 ? locs : ['International'],
        allowedCountries: countries.map((c: string) => c.toLowerCase()),
        category: themes.join(', ') || null,
        seniority: null,
        employmentType: detectNormalizedContractType(types, titleStr, desc),
        salary: null,
        skills: themes,
        tags: types,
        descriptionSnippet: desc,
        sourcePortal: 'reliefweb',
        sourceName: 'ReliefWeb',
        postedAt: f.date?.created || null,
        applyUrl: String(f.url || `https://reliefweb.int/job/${item.id}`),
        portalUrl: String(f.url || `https://reliefweb.int/job/${item.id}`)
      };
    });
  }

  async function fetchHimalayasJobs(batches: number = 18): Promise<any[]> {
    const offsets = Array.from({ length: Math.max(1, Math.min(22, batches)) }, (_, i) => i * 100);
    const pages = await Promise.all(
      offsets.map((offset) =>
        fetchCachedExternal(
          `himalayas:off:${offset}`,
          `https://himalayas.app/jobs/api?limit=100&offset=${offset}`,
          'json',
          15 * 60 * 1000,
          6500
        ).catch(() => null)
      )
    );
    const list = pages.flatMap((p) => (Array.isArray(p?.jobs) ? p.jobs : []));
    return list.map((j: any) => {
      const desc = stripHtmlTags(String(j.description || j.excerpt || '')).slice(0, 2400);
      const cats = Array.isArray(j.categories) ? j.categories.map((c: any) => String(c)) : [];
      const locs = Array.isArray(j.locationRestrictions) ? j.locationRestrictions.map((l: any) => String(l)).filter(Boolean) : [];
      const titleStr = String(j.title || '');
      return {
        id: `himalayas:${j.guid || j.id || encodeURIComponent(titleStr.slice(0, 40))}`,
        title: titleStr,
        company: String(j.companyName || ''),
        workplace: 'remote',
        locations: locs.length > 0 ? locs : ['Worldwide'],
        allowedCountries: locs.map((l: string) => l.toLowerCase()),
        category: cats.join(', ') || null,
        seniority: Array.isArray(j.seniority) && j.seniority[0] ? String(j.seniority[0]).toLowerCase() : null,
        employmentType: detectNormalizedContractType([j.employmentType], titleStr, desc),
        salary: formatSalaryField({ min: j.minSalary, max: j.maxSalary, currency: j.currency, period: 'year' }),
        skills: cats,
        tags: cats,
        descriptionSnippet: desc,
        sourcePortal: 'himalayas',
        sourceName: 'Himalayas',
        postedAt: typeof j.pubDate === 'number' ? new Date(j.pubDate * 1000).toISOString() : j.pubDate || null,
        applyUrl: String(j.applicationLink || j.guid || 'https://himalayas.app/jobs'),
        portalUrl: String(j.guid || j.applicationLink || 'https://himalayas.app/jobs')
      };
    });
  }

  async function fetchTheMuseJobs(): Promise<any[]> {
    const data = await fetchCachedExternal('themuse:p1', 'https://www.themuse.com/api/public/jobs?page=1', 'json', 5 * 60 * 1000, 6000);
    const list = Array.isArray(data?.results) ? data.results.slice(0, 50) : [];
    return list.map((j: any) => {
      const locs = Array.isArray(j.locations) ? j.locations.map((l: any) => String(l?.name || '')).filter(Boolean) : [];
      const cats = Array.isArray(j.categories) ? j.categories.map((c: any) => String(c?.name || '')).filter(Boolean) : [];
      const levels = Array.isArray(j.levels) ? j.levels.map((l: any) => String(l?.name || '')).filter(Boolean) : [];
      const desc = stripHtmlTags(String(j.contents || '')).slice(0, 2400);
      const isRem = locs.some((l: string) => /remote|flexible|anywhere/i.test(l));
      const titleStr = String(j.name || '');
      return {
        id: `themuse:${j.id}`,
        title: titleStr,
        company: String(j.company?.name || ''),
        workplace: isRem ? 'remote' : 'onsite',
        locations: locs.length > 0 ? locs : ['International'],
        allowedCountries: [],
        category: cats.join(', ') || null,
        seniority: levels[0] ? levels[0].toLowerCase() : null,
        employmentType: detectNormalizedContractType([], titleStr, desc),
        salary: null,
        skills: cats,
        tags: levels,
        descriptionSnippet: desc,
        sourcePortal: 'themuse',
        sourceName: 'The Muse',
        postedAt: j.publication_date || null,
        applyUrl: String(j.refs?.landing_page || 'https://www.themuse.com/jobs'),
        portalUrl: String(j.refs?.landing_page || 'https://www.themuse.com/jobs')
      };
    });
  }

  async function fetchWorkingNomadsJobs(): Promise<any[]> {
    const data = await fetchCachedExternal('workingnomads:all', 'https://www.workingnomads.com/api/exposed_jobs/', 'json', 8 * 60 * 1000, 6000);
    const list = Array.isArray(data) ? data : [];
    return list.map((j: any) => {
      const desc = stripHtmlTags(String(j.description || '')).slice(0, 2400);
      const tags = String(j.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const titleStr = String(j.title || '');
      const locStr = String(j.location || 'Worldwide').trim();
      return {
        id: `workingnomads:${encodeURIComponent(String(j.url || titleStr).slice(0, 90))}`,
        title: titleStr,
        company: String(j.company_name || ''),
        workplace: 'remote',
        locations: locStr ? [locStr] : ['Worldwide'],
        allowedCountries: [],
        category: j.category_name ? String(j.category_name) : null,
        seniority: null,
        employmentType: detectNormalizedContractType(tags, titleStr, desc),
        salary: null,
        skills: tags,
        tags,
        descriptionSnippet: desc,
        sourcePortal: 'workingnomads',
        sourceName: 'Working Nomads',
        postedAt: j.pub_date || null,
        applyUrl: String(j.url || 'https://www.workingnomads.com/jobs'),
        portalUrl: String(j.url || 'https://www.workingnomads.com/jobs')
      };
    });
  }

  async function fetchJobartisJobs(maxPages: number = 12): Promise<any[]> {
    const results: any[] = [];
    const seen = new Set<string>();
    const pages = Array.from({ length: Math.max(1, Math.min(18, maxPages)) }, (_, i) => i + 1);
    for (let i = 0; i < pages.length; i += 4) {
      const chunk = pages.slice(i, i + 4);
      const htmlPages = await Promise.all(
        chunk.map((p) =>
          fetchCachedExternal(
            `jobartis:p${p}`,
            `https://www.jobartis.com/vagas-emprego?page=${p}`,
            'text',
            15 * 60 * 1000,
            7500
          ).catch(() => '')
        )
      );
      let chunkFoundAny = false;
      for (const html of htmlPages) {
        if (!html || typeof html !== 'string') continue;
        const blocks = html.split(/<div class="job">/g).slice(1);
        if (blocks.length > 0) chunkFoundAny = true;
        for (const block of blocks) {
          const hrefMatch = block.match(/<a[^>]+class="job-link"[^>]+href="([^"]+)"/i);
          const titleMatch = block.match(/<h2[^>]+class="job__title"[^>]*>([\s\S]*?)<\/h2>/i);
          const companyMatch = block.match(/<h5[^>]+class="job__company[^"]*"[^>]*>([\s\S]*?)<\/h5>/i);
          const detailsMatches = [...block.matchAll(/<li>([\s\S]*?)<\/li>/gi)].map((m) => stripHtmlTags(m[1]));
          const descMatch = block.match(/<div[^>]+class="job__description"[^>]*>([\s\S]*?)<\/div>/i);
          const catMatch = block.match(/<div class="panel-footer">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
          const daysMatch = block.match(/<strong>(\d+)<\/strong>\s*dias/i);

          const rawHref = decodeHtmlEntities(hrefMatch?.[1] || '');
          const applyHref = rawHref.startsWith('http')
            ? rawHref
            : rawHref.startsWith('/')
            ? `https://www.jobartis.com${rawHref}`
            : '';
          const title = stripHtmlTags(titleMatch?.[1] || '');
          const company = stripHtmlTags(companyMatch?.[1] || '') || 'Empresa em Angola';
          if (!title || !applyHref || !/^https?:\/\//i.test(applyHref)) continue;

          const locRaw = detailsMatches[0] || 'Luanda, Angola';
          const locClean = /angola/i.test(locRaw) ? locRaw : `${locRaw}, Angola`;
          const contractRaw = detailsMatches[1] || '';
          const desc = stripHtmlTags(descMatch?.[1] || '').slice(0, 2200);
          const cat = stripHtmlTags(catMatch?.[1] || '');
          const isRem = /remoto|remote|teletrabalho/i.test(`${title} ${locRaw} ${desc.slice(0, 250)}`);
          const isHybrid = /hibrido|híbrido|hybrid/i.test(`${title} ${locRaw}`);
          const slugId = applyHref.split('/').pop() || encodeURIComponent(title.slice(0, 50));
          const daysLeft = daysMatch ? Number(daysMatch[1]) : 30;
          const approxPostedMs = Date.now() - Math.max(0, 32 - Math.min(32, daysLeft)) * 24 * 60 * 60 * 1000;

          const item = {
            id: `jobartis:${slugId}`,
            title,
            company,
            workplace: isRem ? 'remote' : isHybrid ? 'hybrid' : 'onsite',
            locations: [locClean],
            allowedCountries: ['angola', 'ao'],
            category: cat || null,
            seniority: null,
            employmentType: detectNormalizedContractType([contractRaw], title, desc),
            salary: null,
            skills: cat ? [cat] : [],
            tags: [contractRaw, cat].filter(Boolean),
            descriptionSnippet: desc,
            sourcePortal: 'jobartis',
            sourceName: 'Jobartis',
            postedAt: new Date(approxPostedMs).toISOString(),
            applyUrl: applyHref,
            portalUrl: applyHref
          };
          if (!seen.has(item.id)) {
            seen.add(item.id);
            results.push(item);
            jobartisCatalogJobs.set(item.id, item);
          }
        }
      }
      if (!chunkFoundAny) break;
    }
    return results;
  }

  function inferAngolaLocationFromText(text: string): string {
    const provinces = [
      'Luanda', 'Benguela', 'Cabinda', 'Huambo', 'Huíla', 'Lubango', 'Namibe',
      'Moçâmedes', 'Lobito', 'Soyo', 'Malanje', 'Uíge', 'Cuanza Sul', 'Cuanza Norte',
      'Lunda Sul', 'Lunda Norte', 'Moxico', 'Bié', 'Bengo', 'Cunene', 'Zaire'
    ];
    const lower = (text || '').toLowerCase();
    for (const p of provinces) {
      if (lower.includes(p.toLowerCase())) {
        return `${p}, Angola`;
      }
    }
    return 'Angola';
  }

  async function fetchAngoEmpregoJobs(maxPages: number = 8): Promise<any[]> {
    const results: any[] = [];
    const seen = new Set<string>();
    const pages = Array.from({ length: Math.max(1, Math.min(12, maxPages)) }, (_, i) => i + 1);
    for (let i = 0; i < pages.length; i += 4) {
      const chunk = pages.slice(i, i + 4);
      const responses = await Promise.all(
        chunk.map((p) =>
          fetchCachedExternal(
            `angoemprego:p${p}`,
            `https://www.angoemprego.com/wp-json/wp/v2/posts?per_page=100&page=${p}&_fields=id,date,link,title,excerpt`,
            'json',
            15 * 60 * 1000,
            8000
          ).catch(() => null)
        )
      );
      let chunkAdded = false;
      for (const list of responses) {
        if (!Array.isArray(list) || list.length === 0) continue;
        chunkAdded = true;
        for (const post of list) {
          let title = stripHtmlTags(decodeHtmlEntities(String(post?.title?.rendered || '')));
          title = title.replace(/\)\s*0$/, ')').replace(/\s+0$/, '').trim();
          const link = String(post?.link || '').trim();
          if (!title || !link || !/^https?:\/\//i.test(link)) continue;
          if (/vagas de emprego em angola hoje|radar de oportunidades|vagas do dia|vagas da semana|\d+\s+vagas\s+de\s+emprego|\d+\s+oportunidades\s+de\s+emprego|concurso para fornecedores|fornecedores de\b|abertura de contas|bolsa interna|bolsas? de estudo|aposta na economia|empregos e oportunidades|confira aqui|saiba como/i.test(title)) {
            continue;
          }
          const excerpt = stripHtmlTags(decodeHtmlEntities(String(post?.excerpt?.rendered || ''))).slice(0, 1800);
          const companyMatch =
            excerpt.match(/(?:A empresa|O Grupo|Grupo|A organização|A instituição|Empresa)\s+([A-ZÀ-Ú][A-Za-zÀ-ÿ0-9&.,\- ]{2,45})(?=\s+(?:procura|está|recruta|abre|anuncia|pretende|,|\.))/i) ||
            title.match(/:\s*([^:]{3,55})\s+anuncia/i);
          const company = companyMatch?.[1]?.trim() || 'Recrutamento Angola (AngoEmprego)';
          const loc = inferAngolaLocationFromText(`${title} ${excerpt}`);
          const isRem = /remoto|remote|teletrabalho/i.test(`${title} ${excerpt.slice(0, 300)}`);

          const item = {
            id: `angoemprego:${post.id}`,
            title,
            company,
            workplace: isRem ? 'remote' : 'onsite',
            locations: [loc],
            allowedCountries: ['angola', 'ao'],
            category: null,
            seniority: null,
            employmentType: detectNormalizedContractType([], title, excerpt),
            salary: null,
            skills: [],
            tags: ['Angola'],
            descriptionSnippet: excerpt,
            sourcePortal: 'angoemprego',
            sourceName: 'AngoEmprego',
            postedAt: post.date ? new Date(post.date).toISOString() : null,
            applyUrl: link,
            portalUrl: link
          };
          if (!seen.has(item.id)) {
            seen.add(item.id);
            results.push(item);
            angoEmpregoCatalogJobs.set(item.id, item);
          }
        }
      }
      if (!chunkAdded) break;
    }
    return results;
  }

  app.post('/api/jobs/match', async (req, res) => {
    try {
      if (!checkJobsRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas pesquisas em sequência. Aguarde um minuto.' });
      }
      const {
        cv,
        search = '',
        workplace = 'all',
        source = 'all',
        area = 'all',
        diversifyAreas = false,
        viewAllJobs = false,
        ignorePreferences = false,
        page = 1,
        pageSize = 200,
        radarBatch = 1,
        preferences
      } = (req.body || {}) as {
        cv?: any;
        search?: string;
        workplace?: string;
        source?: string;
        area?: string;
        diversifyAreas?: boolean;
        viewAllJobs?: boolean;
        ignorePreferences?: boolean;
        page?: number;
        pageSize?: number;
        radarBatch?: number;
        preferences?: {
          countries?: string[];
          provinces?: string[];
          targetRoles?: string[];
          contractTypes?: string[];
        };
      };

      const safePage = Math.max(1, Math.min(500, Number(page) || 1));
      const safePageSize = Math.max(20, Math.min(500, Number(pageSize) || 200));
      const isExploreAllRequested = Boolean(viewAllJobs || diversifyAreas);
      const safeRadarBatch = Math.max(1, Math.min(500, Number(radarBatch) || 1));
      const bypassPrefFilters = Boolean(ignorePreferences);

      const normalizedArea = String(area || 'all').trim().toLowerCase();
      const areaKey = ALL_JOB_SECTORS.includes(normalizedArea as JobSectorId)
        ? (normalizedArea as JobSectorId)
        : 'all';

      const prefCountries =
        !bypassPrefFilters && Array.isArray(preferences?.countries)
          ? preferences!.countries.map((c) => String(c).trim()).filter(Boolean)
          : [];
      const prefProvinces =
        !bypassPrefFilters && Array.isArray(preferences?.provinces)
          ? preferences!.provinces.map((p) => String(p).trim()).filter(Boolean)
          : [];
      const prefRoles = Array.isArray(preferences?.targetRoles)
        ? preferences!.targetRoles.map((r) => String(r).trim()).filter(Boolean)
        : [];
      const prefContracts =
        !bypassPrefFilters && Array.isArray(preferences?.contractTypes)
          ? preferences!.contractTypes.map((t) => String(t).trim()).filter(Boolean)
          : [];

      const personalTitle = String(cv?.personalDetails?.title || '');
      const personalLocation = String(cv?.personalDetails?.location || '');
      const candidateLanguages = parseCandidateLanguages(cv?.languages);
      const summary = String(cv?.summary || '');
      const competencyCategories = Array.isArray(cv?.competencies)
        ? cv.competencies.map((c: any) => String(c?.category || '')).join(' ')
        : '';
      const competenciesText = Array.isArray(cv?.competencies)
        ? cv.competencies.map((c: any) => `${c?.category || ''} ${c?.description || ''}`).join(' ')
        : '';
      const recentExperiences = Array.isArray(cv?.experiences) ? cv.experiences.slice(0, 10) : [];
      const experienceRoles = recentExperiences.map((e: any) => String(e?.role || '')).join(' ');
      const experienceCompanies = recentExperiences
        .slice(0, 6)
        .map((e: any) => String(e?.company || ''))
        .join(' ');
      const recentRolesOnly = recentExperiences
        .slice(0, 2)
        .map((e: any) => String(e?.role || ''))
        .join(' ');
      const experienceHighlights = recentExperiences
        .slice(0, 8)
        .flatMap((e: any) => (Array.isArray(e?.highlights) ? e.highlights.slice(0, 6) : []))
        .join(' ');
      const educationDegrees = Array.isArray(cv?.educations)
        ? cv.educations
            .slice(0, 8)
            .map((ed: any) => `${ed?.degree || ''} ${ed?.gpaOrHonors || ''}`)
            .join(' ')
        : '';
      const trainingsText = Array.isArray(cv?.trainings)
        ? cv.trainings.slice(0, 20).map((t: any) => String(t || '')).join(' ')
        : '';

      // Strip generic non-domain noise phrases (e.g. "Inteligência Emocional", "Informática na óptica do utilizador")
      const cleanPersonalTitle = stripNonDomainNoisePhrases(normalizeTextToken(personalTitle));
      const cleanExperienceRoles = stripNonDomainNoisePhrases(normalizeTextToken(experienceRoles));
      const cleanRecentRoles = stripNonDomainNoisePhrases(normalizeTextToken(recentRolesOnly));
      const cleanEducation = stripNonDomainNoisePhrases(normalizeTextToken(educationDegrees));
      const cleanCompCategories = stripNonDomainNoisePhrases(normalizeTextToken(competencyCategories));
      const cleanCompDesc = stripNonDomainNoisePhrases(normalizeTextToken(competenciesText));
      const cleanHighlights = stripNonDomainNoisePhrases(normalizeTextToken(experienceHighlights));
      const cleanSummary = stripNonDomainNoisePhrases(normalizeTextToken(summary));

      const prefRoleTokens = tokenizeMeaningful(prefRoles.join(' '));
      const recentRoleTokens = tokenizeMeaningful(cleanRecentRoles);
      const experienceRoleTokens = tokenizeMeaningful(cleanExperienceRoles);
      const personalTitleTokens = tokenizeMeaningful(cleanPersonalTitle);
      const educationTokens = tokenizeMeaningful(cleanEducation);
      const skillTokensRaw = tokenizeMeaningful(`${cleanCompCategories} ${cleanCompDesc}`);
      // Supporting prose tokens (highlights/summary/courses) get strictly lower weight & NEVER dominate title/domain
      const supportingTokensRaw = tokenizeMeaningful(`${cleanSummary} ${cleanHighlights}`);

      // Track term source tier so scoring can separate core identity vs secondary keywords
      type TermMeta = { label: string; weight: number; tier: 'role' | 'edu' | 'skill' | 'support'; isPhrase: boolean };
      const weightedTerms = new Map<string, TermMeta>();
      const TIER_PRIORITY: Record<TermMeta['tier'], number> = { role: 4, edu: 3, skill: 2, support: 1 };

      const upsertTerm = (
        rawKey: string,
        weight: number,
        tier: TermMeta['tier'],
        label?: string,
        isPhrase: boolean = false
      ) => {
        const clean = normalizeTextToken(rawKey);
        if (!clean) return;
        if (!isPhrase && (clean.length < 3 ? !ALLOWED_SHORT_TOKENS.has(clean) : false)) return;
        if (/^\d+$/.test(clean) || JOB_STOPWORDS.has(clean)) return;
        if (GENERIC_MATCH_DISPLAY_BLOCKLIST.has(clean) && !CORE_GENERIC_DISPLAY_ALLOWED.has(clean)) return;
        const existing = weightedTerms.get(clean);
        if (
          !existing ||
          existing.weight < weight ||
          (existing.weight === weight && TIER_PRIORITY[tier] > TIER_PRIORITY[existing.tier])
        ) {
          weightedTerms.set(clean, {
            label: label || (clean.length <= 3 && ALLOWED_SHORT_TOKENS.has(clean) ? clean.toUpperCase() : clean),
            weight,
            tier,
            isPhrase
          });
        }
      };

      const addTerm = (token: string, weight: number, tier: TermMeta['tier'], label?: string) => {
        const clean = normalizeTextToken(token);
        if (!clean || JOB_STOPWORDS.has(clean)) return;
        if (clean.length < 3 && !ALLOWED_SHORT_TOKENS.has(clean)) return;
        upsertTerm(clean, weight, tier, label, false);
        const synonyms = PT_EN_SYNONYM_MAP[clean];
        if (synonyms) {
          for (const syn of synonyms) {
            const synClean = normalizeTextToken(syn);
            upsertTerm(synClean, weight * 0.92, tier, syn, synClean.includes(' '));
          }
        }
      };

      const applyPhraseSynonyms = (normalizedText: string, baseWeight: number, tier: TermMeta['tier']) => {
        if (!normalizedText) return;
        for (const entry of PT_EN_PHRASE_SYNONYMS) {
          if (entry.pattern.test(normalizedText)) {
            for (const t of entry.terms) {
              upsertTerm(t.token, baseWeight * t.boost, tier, t.label, t.token.includes(' '));
            }
          }
        }
      };

      // 1. User-configured target roles carry highest priority
      prefRoleTokens.forEach((tok) => addTerm(tok, 4.0, 'role'));
      prefRoles.forEach((rolePhrase) => {
        const normPhrase = normalizeTextToken(rolePhrase);
        if (normPhrase.length >= 3) {
          applyPhraseSynonyms(normPhrase, 4.2, 'role');
          upsertTerm(normPhrase, 4.5, 'role', rolePhrase, normPhrase.includes(' '));
        }
      });

      // 2. Core role identity (personal title + work experience roles + banking/employer context phrases)
      const coreRoleText = `${cleanPersonalTitle} ${cleanExperienceRoles} ${normalizeTextToken(experienceCompanies)}`;
      applyPhraseSynonyms(coreRoleText, 3.8, 'role');
      personalTitleTokens.slice(0, 6).forEach((tok) => addTerm(tok, 3.8, 'role'));
      recentRoleTokens.slice(0, 8).forEach((tok) => addTerm(tok, 3.6, 'role'));
      experienceRoleTokens.slice(0, 12).forEach((tok) => addTerm(tok, 3.0, 'role'));

      // 3. Formal education field
      applyPhraseSynonyms(cleanEducation, 3.1, 'edu');
      educationTokens.slice(0, 10).forEach((tok) => addTerm(tok, 2.8, 'edu'));

      // 4. Core competencies (structured skills & specialized phrases)
      applyPhraseSynonyms(cleanCompDesc, 2.4, 'skill');
      skillTokensRaw.slice(0, 26).forEach((tok, idx) => addTerm(tok, idx < 12 ? 2.2 : 1.7, 'skill'));

      // 5. Supporting highlights / summary (low weight — cannot override domain or role identity!)
      applyPhraseSynonyms(`${cleanSummary} ${cleanHighlights}`, 1.3, 'support');
      supportingTokensRaw.slice(0, 22).forEach((tok) => addTerm(tok, 1.0, 'support'));

      // Note: Do NOT dump minor courses/trainingsText into weightedTerms as top terms (avoids a single
      // "Marketing Digital" or "Informática básica" certificate flooding unrelated jobs!).

      const searchQueries: string[] = [];
      const pushQuery = (q: string) => {
        const clean = q.trim();
        if (clean.length >= 2 && !JOB_STOPWORDS.has(normalizeTextToken(clean)) && !searchQueries.includes(clean)) {
          searchQueries.push(clean);
        }
      };

      if (typeof search === 'string' && search.trim()) {
        pushQuery(search.trim());
      }

      for (const r of prefRoles) {
        pushQuery(r);
        if (searchQueries.length >= 4) break;
      }

      for (const tok of [...prefRoleTokens, ...personalTitleTokens, ...recentRoleTokens, ...educationTokens]) {
        const syns = PT_EN_SYNONYM_MAP[tok];
        if (syns && syns[0]) pushQuery(syns[0]);
        else pushQuery(tok);
        if (searchQueries.length >= 6) break;
      }

      for (const comp of Array.isArray(cv?.competencies) ? cv.competencies : []) {
        const catTokens = tokenizeMeaningful(stripNonDomainNoisePhrases(String(comp?.category || '')));
        for (const t of catTokens) {
          const syns = PT_EN_SYNONYM_MAP[t];
          pushQuery(syns?.[0] || t);
          if (searchQueries.length >= 7) break;
        }
        if (searchQueries.length >= 7) break;
      }

      const wpParam =
        workplace && workplace !== 'all' ? `&workplace=${encodeURIComponent(workplace)}` : '';

      // Global Country & Province Resolution (all ~195 countries + provinces/states)
      const cvLocResolved = resolveCandidateLocationFromCv(personalLocation);
      const userCountryHints: string[] = [];
      const userProvinceHints: string[] = [];
      const normalizedCountryEntries = prefCountries
        .map((c) => resolveCountryEntry(c))
        .filter((e): e is NonNullable<typeof e> => Boolean(e));

      const selectedSpecificEntries = normalizedCountryEntries.filter((e) => e.code !== 'remoto_global');
      const allowGlobalRemote =
        prefCountries.length === 0 || normalizedCountryEntries.some((e) => e.code === 'remoto_global');

      let linkedInLocation = '';
      let secondaryLinkedInLocation = '';
      let primaryCountryCode = selectedSpecificEntries[0]?.code || (allowGlobalRemote ? 'remoto_global' : '');
      const cleanProvinces = prefProvinces.map((p) => extractProvinceSearchTerm(p)).filter(Boolean);

      for (const p of prefProvinces) {
        const normFull = normalizeLocationToken(p);
        if (normFull.length >= 2) userProvinceHints.push(normFull);
        const mainOnly = normalizeLocationToken(p.replace(/\([^)]*\)/g, '').trim());
        if (mainOnly.length >= 2 && !userProvinceHints.includes(mainOnly)) userProvinceHints.push(mainOnly);
        const inParen = p.match(/\(([^)]+)\)/);
        if (inParen?.[1]) {
          inParen[1].split('/').forEach((city) => {
            const nc = normalizeLocationToken(city);
            if (nc.length >= 2 && !userProvinceHints.includes(nc)) userProvinceHints.push(nc);
          });
        }
      }

      if (normalizedCountryEntries.length > 0) {
        const linkedInLocList: string[] = [];
        for (const entry of normalizedCountryEntries) {
          userCountryHints.push(...buildCountryMatchHints(entry).filter((h) => h.length >= 3));
          if (entry.code !== 'remoto_global') {
            const locLabel =
              entry.code === 'europa'
                ? 'European Union'
                : cleanProvinces[0] && entry.code === primaryCountryCode
                ? `${cleanProvinces[0]}, ${entry.nameEn}`
                : entry.nameEn;
            if (!linkedInLocList.includes(locLabel)) {
              linkedInLocList.push(locLabel);
            }
          }
        }
        linkedInLocation = linkedInLocList[0] || '';
        secondaryLinkedInLocation = linkedInLocList[1] || (selectedSpecificEntries[0] && cleanProvinces[0] ? selectedSpecificEntries[0].nameEn : '');
      } else if (cvLocResolved.country) {
        userCountryHints.push(...cvLocResolved.countryHints);
        linkedInLocation = cvLocResolved.country.nameEn;
        primaryCountryCode = cvLocResolved.country.code;
        if (cvLocResolved.cityHints.length > 0) {
          secondaryLinkedInLocation = `${cvLocResolved.cityHints[0]}, ${cvLocResolved.country.nameEn}`;
        }
      }
      const candidateCityHints =
        userProvinceHints.length > 0 ? userProvinceHints : cvLocResolved.cityHints;

      const sectorFallbackKeyword =
        areaKey !== 'all'
          ? SECTOR_QUERY_KEYWORDS[areaKey]
          : 'Management Finance Healthcare Sales Operations';

      const linkedInKeywordPrimary =
        (typeof search === 'string' && search.trim()) ||
        (areaKey !== 'all' ? SECTOR_QUERY_KEYWORDS[areaKey] : '') ||
        prefRoles[0] ||
        personalTitle.trim() ||
        searchQueries.slice(0, 2).join(' ') ||
        sectorFallbackKeyword;
      const linkedInKeywordEn =
        (areaKey !== 'all' ? SECTOR_QUERY_KEYWORDS[areaKey] : '') ||
        searchQueries.slice(0, 2).join(' ') ||
        linkedInKeywordPrimary;
      const primaryCountryNameEn =
        selectedSpecificEntries[0] && selectedSpecificEntries[0].code !== 'europa'
          ? selectedSpecificEntries[0].nameEn
          : undefined;

      // Fetch missing Radar pages in fast parallel batches so the full 9,000+ catalog is available immediately
      const maxRadarPagesTotal = radarCatalogKnownTotal > 0 ? Math.ceil(radarCatalogKnownTotal / 50) : 250;
      const targetRadarPagesWanted = isExploreAllRequested
        ? maxRadarPagesTotal
        : Math.max(10, radarCatalogNextPage);
      const radarFetchTask = async () => {
        const fetched: any[] = [];
        let liveFetchedNow = 0;
        const isServerlessRuntime = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
        const maxLivePagesThisReq = isServerlessRuntime
          ? isExploreAllRequested
            ? 8
            : 4
          : isExploreAllRequested
            ? 16
            : 8;
        while (radarCatalogNextPage <= targetRadarPagesWanted && liveFetchedNow < maxLivePagesThisReq) {
          if (Date.now() < radarRateLimitUntil) break;
          const batchPages: number[] = [];
          for (
            let i = 0;
            i < 8 &&
            radarCatalogNextPage + i <= targetRadarPagesWanted &&
            liveFetchedNow + batchPages.length < maxLivePagesThisReq;
            i++
          ) {
            batchPages.push(radarCatalogNextPage + i);
          }
          if (batchPages.length === 0) break;
          const batchResponses = await Promise.all(
            batchPages.map((p) => fetchSingleRadarPageSafe(`/api/jobs?page=${p}&pageSize=50`))
          );
          let advanced = 0;
          let hitEnd = false;
          for (const resp of batchResponses) {
            if (resp && Array.isArray(resp.jobs)) {
              fetched.push(resp);
              advanced += 1;
              liveFetchedNow += 1;
              if (resp.jobs.length === 0) {
                hitEnd = true;
                break;
              }
            } else {
              break;
            }
          }
          if (advanced === 0) break;
          radarCatalogNextPage += advanced;
          if (hitEnd) break;
        }
        if (!isExploreAllRequested && Date.now() >= radarRateLimitUntil) {
          for (const q of searchQueries.slice(0, 2)) {
            const path = `/api/jobs?q=${encodeURIComponent(q)}&pageSize=50${wpParam}`;
            const resp = await fetchSingleRadarPageSafe(path);
            if (resp) fetched.push(resp);
          }
        }
        scheduleRadarBackgroundWarmup();
        return fetched;
      };

      const shouldIncludeAngolaSources =
        primaryCountryCode === 'ao' ||
        isExploreAllRequested ||
        userCountryHints.includes('angola') ||
        normalizeTextToken(personalLocation).includes('angola') ||
        normalizeTextToken(personalLocation).includes('luanda');

      const linkedInAngolaBroadTask = async (): Promise<any[]> => {
        if (!shouldIncludeAngolaSources) return [];
        const batches = await Promise.all([
          fetchLinkedInGuestJobsMulti('', 'Angola', [0, 10, 20, 30, 40]).catch(() => []),
          fetchLinkedInGuestJobsMulti('Engenheiro Financeiro Comercial', 'Angola', [0, 10, 20]).catch(() => []),
          fetchLinkedInGuestJobsMulti('Gestão Operações TI Recursos Humanos', 'Angola', [0, 10, 20]).catch(() => [])
        ]);
        return batches.flat();
      };

      const [
        radarResponses,
        liLocal,
        liSecondary,
        liGlobal,
        liAngolaBroad,
        jobartisJobs,
        angoEmpregoJobs,
        remotiveMain,
        remotiveFiltered,
        remotiveMulti,
        arbeitnowJobs,
        jobicyJobs,
        remoteOkJobs,
        reliefWebJobs,
        himalayasJobs,
        theMuseJobs,
        workingNomadsJobs
      ] = await Promise.all([
        radarFetchTask().catch(() => []),
        fetchLinkedInGuestJobsMulti(linkedInKeywordPrimary, linkedInLocation, [0, 10, 20]).catch(() => []),
        secondaryLinkedInLocation
          ? fetchLinkedInGuestJobsMulti(linkedInKeywordEn, secondaryLinkedInLocation, [0, 10]).catch(() => [])
          : Promise.resolve([]),
        linkedInKeywordEn !== linkedInKeywordPrimary || linkedInLocation
          ? fetchLinkedInGuestJobsMulti(linkedInKeywordEn, '', [0, 10]).catch(() => [])
          : Promise.resolve([]),
        linkedInAngolaBroadTask().catch(() => []),
        shouldIncludeAngolaSources ? fetchJobartisJobs(isExploreAllRequested ? 14 : 10).catch(() => []) : Promise.resolve([]),
        shouldIncludeAngolaSources ? fetchAngoEmpregoJobs(isExploreAllRequested ? 10 : 6).catch(() => []) : Promise.resolve([]),
        fetchRemotiveJobs().catch(() => ({ jobs: [], total: 0 })),
        searchQueries[0]
          ? fetchRemotiveJobs(searchQueries[0]).catch(() => ({ jobs: [], total: 0 }))
          : Promise.resolve({ jobs: [], total: 0 }),
        fetchRemotiveMultiSector(areaKey).catch(() => ({ jobs: [], total: 0 })),
        fetchArbeitnowJobs(isExploreAllRequested ? 22 : 10).catch(() => []),
        fetchJobicyJobs(searchQueries[0], areaKey).catch(() => []),
        fetchRemoteOkJobs().catch(() => []),
        fetchReliefWebJobs(areaKey === 'all' ? '' : SECTOR_QUERY_KEYWORDS[areaKey], primaryCountryNameEn).catch(() => []),
        fetchHimalayasJobs(isExploreAllRequested ? 18 : 6).catch(() => []),
        fetchTheMuseJobs().catch(() => []),
        fetchWorkingNomadsJobs().catch(() => [])
      ]);

      const radarTotal = Math.max(
        radarCatalogKnownTotal,
        Number(radarResponses.find((r: any) => r && typeof r.total === 'number')?.total || 0)
      );

      const unifiedPool: any[] = [];
      for (const job of radarCatalogJobs.values()) {
        if (!workplace || workplace === 'all' || !job.workplace || job.workplace === workplace) {
          unifiedPool.push(job);
        }
      }
      if (shouldIncludeAngolaSources) {
        for (const job of jobartisCatalogJobs.values()) unifiedPool.push(job);
        for (const job of angoEmpregoCatalogJobs.values()) unifiedPool.push(job);
      }
      for (const job of linkedInCatalogJobs.values()) {
        unifiedPool.push(job);
      }

      // Normalize LinkedIn employmentType from title too
      const liCombined = [...liLocal, ...liSecondary, ...liGlobal, ...liAngolaBroad].map((j) => ({
        ...j,
        employmentType: j.employmentType || detectNormalizedContractType([], j.title)
      }));

      unifiedPool.push(
        ...liCombined,
        ...jobartisJobs,
        ...angoEmpregoJobs,
        ...remotiveMulti.jobs,
        ...remotiveMain.jobs,
        ...remotiveFiltered.jobs,
        ...arbeitnowJobs,
        ...jobicyJobs,
        ...remoteOkJobs,
        ...reliefWebJobs,
        ...himalayasJobs,
        ...theMuseJobs,
        ...workingNomadsJobs
      );

      const deduped = new Map<string, any>();
      const seenJobIds = new Set<string>();
      for (const job of unifiedPool) {
        if (!job?.title || !job?.company) continue;
        const jobId = String(job.id || '').trim();
        if (jobId && seenJobIds.has(jobId)) continue;
        const key = `${normalizeTextToken(job.title)}::${normalizeTextToken(job.company)}::${String(job.sourcePortal || '')}`;
        if (!deduped.has(key)) {
          deduped.set(key, job);
          if (jobId) seenJobIds.add(jobId);
        }
      }

      const titleNormForSeniority = normalizeTextToken(`${prefRoles.join(' ')} ${personalTitle} ${experienceRoles}`);
      const candidateSeniority =
        /diretor|director|vp|head|chief|c-level/.test(titleNormForSeniority)
          ? 'director'
          : /gerente|manager|lead|principal|staff|senior|sênior|sr\b/.test(titleNormForSeniority)
          ? 'senior'
          : /junior|jr\b|estagio|intern|trainee/.test(titleNormForSeniority)
          ? 'junior'
          : 'mid';

      const userSearchNorm = normalizeTextToken(String(search || ''));
      const sourceCountsAll: Record<string, number> = {
        radar: 0,
        jobartis: 0,
        angoemprego: 0,
        linkedin: 0,
        remotive: 0,
        arbeitnow: 0,
        jobicy: 0,
        remoteok: 0,
        reliefweb: 0,
        himalayas: 0,
        themuse: 0,
        workingnomads: 0
      };
      const sectorCountsAll: Record<string, number> = Object.fromEntries(
        ALL_JOB_SECTORS.map((s) => [s, 0])
      );
      const allCompatibleJobs: any[] = [];
      const candidateSectorInfo = inferCandidateSectors({
        prefRoles,
        personalTitle,
        experienceRoles,
        experienceHighlights,
        educationDegrees,
        trainingsText,
        competenciesText,
        experienceCompanies,
        competencyCategories
      });
      const candidateSectors = candidateSectorInfo.primary;
      const primaryTopSector = Array.from(candidateSectors)[0] || null;
      const candidateHasCompliance = candidateSectorInfo.hasComplianceSignal;
      const hasKnownCandidateCountry = userCountryHints.length > 0;
      const isGenericBrowseMode = Boolean(viewAllJobs || diversifyAreas);
      let adaptedCount = 0;

      for (const job of deduped.values()) {
        const jobSector = classifyJobSector(job);
        const jobTitleNorm = normalizeTextToken(job.title);
        const jobTagsNorm = normalizeTextToken(job.tags.join(' '));
        const jobSkillsNorm = normalizeTextToken(job.skills.join(' '));
        const jobCategoryNorm = normalizeTextToken(String(job.category || ''));
        const jobCompanyNorm = normalizeTextToken(job.company);
        const jobDescNorm = normalizeTextToken(String(job.descriptionSnippet || '').slice(0, 900));
        const jobFullNorm = `${jobTitleNorm} ${jobSkillsNorm} ${jobTagsNorm} ${jobCategoryNorm} ${jobCompanyNorm} ${jobDescNorm}`;

        if (userSearchNorm) {
          const queryTokens = tokenizeMeaningful(userSearchNorm);
          const allQueryMatch =
            queryTokens.length > 0
              ? queryTokens.every((qt) => hasWordBoundaryMatch(jobFullNorm, qt))
              : jobFullNorm.includes(userSearchNorm);
          if (!allQueryMatch && !jobFullNorm.includes(userSearchNorm)) {
            continue;
          }
        }

        if (workplace && workplace !== 'all' && job.workplace && job.workplace !== workplace) {
          continue;
        }

        // Contract type preference filter
        if (prefContracts.length > 0) {
          const detectedType = job.employmentType as string | null;
          if (detectedType) {
            if (!prefContracts.includes(detectedType)) {
              continue;
            }
          } else {
            if (!prefContracts.includes('full_time')) {
              continue;
            }
          }
        }

        // Generic worldwide location compatibility classification
        const allowedList: string[] = Array.isArray(job.allowedCountries)
          ? job.allowedCountries.map((c: string) => normalizeLocationToken(c)).filter(Boolean)
          : [];
        const locationsList = Array.isArray(job.locations)
          ? job.locations.map((l: string) => normalizeLocationToken(l)).join(' ').trim()
          : '';
        const hasGlobalKeyword = /\b(anywhere|worldwide|global|international|everywhere|all countries|no restrictions)\b/i.test(
          `${locationsList} ${allowedList.join(' ')}`
        );
        const hasExplicitLocationName =
          locationsList.length >= 2 &&
          !/^(anywhere|worldwide|global|remote|international|flexible|unknown|n a)$/i.test(locationsList);
        const isGlobalRemoteJob =
          job.workplace === 'remote' &&
          (allowedList.length === 0 || hasGlobalKeyword) &&
          (!hasExplicitLocationName || hasGlobalKeyword);

        const matchesConfiguredCountry =
          userCountryHints.length > 0 &&
          userCountryHints.some(
            (hint) =>
              allowedList.some((a: string) => a === hint || (hint.length >= 3 && hasWordBoundaryMatch(a, hint))) ||
              (hint.length >= 3 && hasWordBoundaryMatch(locationsList, hint))
          );

        const matchesCandidateCity =
          candidateCityHints.length > 0 &&
          candidateCityHints.some((cHint) => hasWordBoundaryMatch(locationsList, cHint));

        const matchesConfiguredProvince =
          userProvinceHints.length === 0 ||
          userProvinceHints.some((pHint) => hasWordBoundaryMatch(locationsList, pHint));

        let locationCompat: 'local_city' | 'local_country' | 'global_remote' | 'regional_remote' | 'foreign_onsite' | 'neutral' =
          'neutral';
        if (matchesCandidateCity && (matchesConfiguredCountry || !hasKnownCandidateCountry)) {
          locationCompat = 'local_city';
        } else if (matchesConfiguredCountry) {
          locationCompat = 'local_country';
        } else if (isGlobalRemoteJob) {
          locationCompat = 'global_remote';
        } else if (job.workplace === 'remote') {
          locationCompat = hasKnownCandidateCountry ? 'regional_remote' : 'global_remote';
        } else if (hasKnownCandidateCountry) {
          locationCompat = 'foreign_onsite';
        }

        // Strict country/province enforcement when user explicitly selected filters
        if (prefCountries.length > 0) {
          if (selectedSpecificEntries.length > 0 && !allowGlobalRemote) {
            if (!matchesConfiguredCountry && !isGlobalRemoteJob) {
              continue;
            }
            if (allowedList.length > 0 && !matchesConfiguredCountry && !hasGlobalKeyword) {
              continue;
            }
          } else if (selectedSpecificEntries.length === 0 && allowGlobalRemote) {
            if (job.workplace !== 'remote') {
              continue;
            }
          } else if (selectedSpecificEntries.length > 0 && allowGlobalRemote) {
            if (!matchesConfiguredCountry && !isGlobalRemoteJob) {
              continue;
            }
          }
        }

        if (userProvinceHints.length > 0 && !isGlobalRemoteJob && !matchesConfiguredProvince && !matchesConfiguredCountry) {
          continue;
        }

        // Language detection (purely informative — never hides or penalizes jobs automatically)
        const jobLang = detectJobLanguage(job);
        const candidateLangLevel = candidateLanguages.get(jobLang) || 0;
        const langAdj = 0;
        let languageNote: string | null = null;
        if (candidateLanguages.size > 0) {
          if (candidateLangLevel === 1) {
            languageNote = `Idioma da vaga: ${LANG_LABELS_PT[jobLang]} (perfil indica nível básico)`;
          } else if (candidateLangLevel === 0) {
            languageNote = `Idioma da vaga: ${LANG_LABELS_PT[jobLang]}`;
          }
        }

        // Score matched domain terms cleanly by tier (Role > Edu > Skill > Support) with strict word boundaries
        let titleDomainScore = 0;
        let skillStructScore = 0;
        let descBodyScore = 0;
        let roleTitleHits = 0;
        let skillHits = 0;
        const matchedDisplayCandidates: Array<{ kw: string; priority: number }> = [];
        const seenNormDisplay = new Set<string>();

        for (const [term, meta] of weightedTerms.entries()) {
          if (term.length < 2) continue;
          if (!meta.isPhrase && !ALLOWED_SHORT_TOKENS.has(term) && term.length < 3) continue;
          if (JOB_STOPWORDS.has(term)) continue;

          const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          // Strict word boundaries; allow simple English plural/suffix only for longer non-acronym words
          const regex =
            term.length <= 4 || meta.isPhrase
              ? new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i')
              : new RegExp(`(?:^|[^a-z0-9])${escaped}(?:s|es|ed|ing)?(?:$|[^a-z0-9])`, 'i');

          const inTitle = regex.test(jobTitleNorm);
          const inSkillsOrTags = !inTitle && regex.test(`${jobSkillsNorm} ${jobTagsNorm}`);
          const inDesc = !inTitle && !inSkillsOrTags && regex.test(`${jobCategoryNorm} ${jobDescNorm}`);

          if (inTitle || inSkillsOrTags || inDesc) {
            const tierMult =
              meta.tier === 'role' ? 1.0 : meta.tier === 'edu' ? 0.85 : meta.tier === 'skill' ? 0.72 : 0.3;
            const phraseBonus = meta.isPhrase ? 1.35 : 1.0;

            if (inTitle) {
              const titleWeight = Math.min(20, meta.weight * 5.2 * tierMult * phraseBonus);
              titleDomainScore += titleWeight;
              if (meta.tier === 'role' || meta.tier === 'edu') roleTitleHits += 1;
              else skillHits += 1;
            } else if (inSkillsOrTags) {
              skillStructScore += Math.min(11, meta.weight * 2.8 * tierMult * phraseBonus);
              skillHits += 1;
            } else {
              descBodyScore += Math.min(4.0, meta.weight * 1.15 * tierMult * phraseBonus);
              if (meta.tier !== 'support') skillHits += 1;
            }

            const rawLabel = meta.label;
            const displayKw =
              rawLabel.length <= 3 && ALLOWED_SHORT_TOKENS.has(normalizeTextToken(rawLabel))
                ? rawLabel.toUpperCase()
                : rawLabel;
            const normDisplay = normalizeTextToken(displayKw);
            // Collapse simple PT/EN gender/plural duplicates (e.g. financeiro/financeira, bancario/bancaria)
            const dedupStem = normDisplay.length >= 6 ? normDisplay.replace(/(?:[ao]s?)$/i, '') : normDisplay;
            if (
              !seenNormDisplay.has(normDisplay) &&
              !seenNormDisplay.has(dedupStem) &&
              !(GENERIC_MATCH_DISPLAY_BLOCKLIST.has(normDisplay) && !CORE_GENERIC_DISPLAY_ALLOWED.has(normDisplay)) &&
              !/^\d+$/.test(normDisplay)
            ) {
              seenNormDisplay.add(normDisplay);
              seenNormDisplay.add(dedupStem);
              const displayPriority = (inTitle ? 100 : inSkillsOrTags ? 50 : 10) + meta.weight * 4 + (meta.isPhrase ? 12 : 0);
              matchedDisplayCandidates.push({ kw: displayKw, priority: displayPriority });
            }
          }
        }

        // Check cross-domain banking/finance <-> compliance adjacency when candidate has explicit compliance/AML/risk roles
        const jobIsComplianceRole =
          /\b(compliance|aml|kyc|fatca|financial crime|anti-money laundering|regulatory|grc|internal audit|auditoria interna|risco|risk officer|risk manager|risk analyst)\b/i.test(
            `${jobTitleNorm} ${jobTagsNorm}`
          );
        const inPrimarySector = primaryTopSector !== null && jobSector === primaryTopSector;
        const inSecondarySector =
          candidateSectors.has(jobSector) ||
          (candidateHasCompliance && (jobSector === 'legal' || jobSector === 'finance') && jobIsComplianceRole);
        const inCandidateSector = candidateSectors.size === 0 || inSecondarySector;

        // Capped component scores (prevents saturation at 98%!)
        const titleScore = Math.min(38, titleDomainScore);
        const sectorScore = inPrimarySector ? 24 : inSecondarySector ? 16 : 0;
        const skillScore = Math.min(24, skillStructScore + Math.min(8, descBodyScore));

        // Location scoring: only boost when the user explicitly selects a country/province filter.
        // Never auto-penalize or hide international jobs when the dropdown is set to "Todos os Países".
        let locAdj = 0;
        let locationNote: string | null = null;
        if (prefCountries.length > 0 || userProvinceHints.length > 0) {
          if (locationCompat === 'local_city') {
            locAdj = 10;
          } else if (locationCompat === 'local_country') {
            locAdj = 7;
          } else if (locationCompat === 'global_remote') {
            locAdj = 4;
          }
        } else if (locationCompat === 'global_remote') {
          locAdj = 2;
        }
        if (locationCompat === 'regional_remote' && job.locations?.[0]) {
          locationNote = `Remoto restrito (${String(job.locations[0])})`;
        }

        // Seniority alignment / mismatch penalty (e.g. don't serve Intern/Praktikant to a 10yr manager!)
        const jobSen = String(job.seniority || '').toLowerCase();
        const isJobInternOrEntry =
          /\b(intern|internship|estagio|estagiario|estagiaria|praktikant|werkstudent|apprentice|trainee)\b/i.test(
            jobTitleNorm
          ) || jobSen === 'intern';
        let seniorityAdj = 0;
        if (isJobInternOrEntry && (candidateSeniority === 'senior' || candidateSeniority === 'director' || candidateSeniority === 'mid')) {
          seniorityAdj = -18;
        } else if (
          jobSen &&
          ((candidateSeniority === 'senior' && (jobSen === 'senior' || jobSen === 'lead')) ||
            (candidateSeniority === 'director' &&
              (jobSen === 'director' || jobSen === 'senior' || jobSen === 'lead')) ||
            (candidateSeniority === 'mid' && jobSen === 'mid') ||
            (candidateSeniority === 'junior' && (jobSen === 'junior' || jobSen === 'entry')))
        ) {
          seniorityAdj = 4;
        }

        const sectorPenalty = !inCandidateSector && candidateSectors.size > 0 ? -12 : 0;
        const rawScore = titleScore + sectorScore + skillScore + locAdj + langAdj + seniorityAdj + sectorPenalty;
        const matchScore = Math.max(12, Math.min(96, Math.round(rawScore)));

        const isAdaptedToProfile =
          inCandidateSector && (roleTitleHits > 0 || skillScore >= 5 || titleScore >= 8) && matchScore >= 38;

        if (isAdaptedToProfile) {
          adaptedCount += 1;
        }

        // Enforce strict profile compatibility in "Para o meu perfil" (area/role/skills only — never auto-filter by country or language!)
        const isProfileBrowse = !userSearchNorm && areaKey === 'all' && !isGenericBrowseMode;
        if (isProfileBrowse) {
          // 1. Must be in candidate's sector (or compliance-adjacent) OR have strong core title match
          if (!inCandidateSector && titleScore < 14) {
            continue;
          }
          // 2. Drop weak/irrelevant noise (e.g. generic course keywords or 1 weak body mention)
          if (titleScore === 0 && skillScore < 4 && !inPrimarySector) {
            continue;
          }
          // 3. Drop interns when candidate is experienced
          if (seniorityAdj <= -18) {
            continue;
          }
          // 4. Require minimum calibrated match score
          if (matchScore < 32) {
            continue;
          }
        }

        const topKeywords = matchedDisplayCandidates
          .sort((a, b) => b.priority - a.priority)
          .slice(0, 6)
          .map((x) => x.kw);

        const fitParts: string[] = [];
        if (roleTitleHits > 0) fitParts.push('Cargo compatível');
        else if (inCandidateSector && candidateSectors.size > 0) fitParts.push('Área compatível');
        if (skillHits > 0) fitParts.push(`${skillHits} competência(s)`);
        if (locationCompat === 'local_city') fitParts.push('Mesma cidade/província');
        else if (locationCompat === 'local_country') fitParts.push('Mesmo país');
        else if (locationCompat === 'global_remote') fitParts.push('Remoto global');
        if (locationNote) fitParts.push(locationNote);
        if (languageNote) fitParts.push(languageNote);

        const resultItem = {
          id: job.id,
          title: job.title,
          company: job.company,
          workplace: job.workplace,
          employmentType: job.employmentType || null,
          locations: job.locations,
          allowedCountries: job.allowedCountries,
          category: job.category,
          sector: jobSector,
          seniority: job.seniority,
          salary: job.salary,
          skills: job.skills.slice(0, 8),
          tags: job.tags.slice(0, 8),
          descriptionSnippet: job.descriptionSnippet || '',
          sourcePortal: job.sourcePortal,
          sourceName: job.sourceName,
          postedAt: job.postedAt,
          applyUrl: job.applyUrl,
          radarUrl: job.portalUrl,
          matchScore,
          isAdaptedToProfile,
          locationCompat,
          jobLanguage: jobLang,
          languageNote,
          locationNote,
          matchedKeywords: topKeywords,
          fitReason:
            fitParts.join(' · ') ||
            (isGenericBrowseMode ? 'Vaga aberta noutra área profissional' : 'Vaga aberta nesta área profissional')
        };

        sectorCountsAll[jobSector] = (sectorCountsAll[jobSector] || 0) + 1;
        if (areaKey !== 'all' && jobSector !== areaKey) {
          continue;
        }
        if (typeof sourceCountsAll[job.sourcePortal] === 'number') {
          sourceCountsAll[job.sourcePortal] += 1;
        }

        allCompatibleJobs.push(resultItem);
      }

      allCompatibleJobs.sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        const tA = a.postedAt ? new Date(a.postedAt).getTime() : 0;
        const tB = b.postedAt ? new Date(b.postedAt).getTime() : 0;
        return tB - tA;
      });

      const filteredBySource =
        source && source !== 'all'
          ? allCompatibleJobs.filter((j) => j.sourcePortal === source)
          : allCompatibleJobs;

      const orderedJobs =
        isGenericBrowseMode && areaKey === 'all'
          ? interleaveJobsBySector(filteredBySource, filteredBySource.length)
          : filteredBySource;

      const startIndex = (safePage - 1) * safePageSize;
      const pagedJobs = orderedJobs.slice(startIndex, startIndex + safePageSize);
      const hasMoreInCurrentPool = startIndex + pagedJobs.length < orderedJobs.length;
      const canFetchMoreRadarPages =
        isExploreAllRequested &&
        radarTotal > radarCatalogJobs.size &&
        radarCatalogNextPage <= Math.ceil(radarTotal / 50) &&
        (source === 'all' || source === 'radar');
      const hasMore = hasMoreInCurrentPool || canFetchMoreRadarPages;

      const roleQueryForExternal =
        (typeof search === 'string' && search.trim()) ||
        (areaKey !== 'all' ? SECTOR_QUERY_KEYWORDS[areaKey] : '') ||
        prefRoles[0] ||
        personalTitle.trim() ||
        searchQueries[0] ||
        'Jobs';

      const externalPortals = getCountrySpecificPortals({
        countryCode: primaryCountryCode || undefined,
        province: cleanProvinces[0] || undefined,
        roleQuery: roleQueryForExternal,
        radarBaseUrl: RADAR_BASE_URL,
        sourceCounts: sourceCountsAll
      });

      const access = hasRequestActivePaidPlan(req);
      const canSeeJobLinks = access.paid;

      const sanitizedJobs = pagedJobs.map((job) =>
        canSeeJobLinks
          ? job
          : {
              ...job,
              applyUrl: '',
              radarUrl: ''
            }
      );

      const sanitizedPortals = externalPortals.map((portal: any) =>
        canSeeJobLinks
          ? portal
          : {
              ...portal,
              url: ''
            }
      );

      return res.json({
        sourceUrl: RADAR_BASE_URL,
        totalPlatformJobs: deduped.size + Math.max(0, radarTotal - radarCatalogJobs.size),
        scannedPoolCount: deduped.size,
        radarCatalogCount: radarCatalogJobs.size,
        radarKnownTotal: radarTotal,
        isWarmingUpCatalog: radarWarmupRunning && radarTotal > radarCatalogJobs.size,
        compatibleCount: filteredBySource.length,
        adaptedCount,
        viewAllJobs: isGenericBrowseMode,
        page: safePage,
        pageSize: safePageSize,
        radarBatch: safeRadarBatch,
        hasMore,
        needsNextRadarBatch: !hasMoreInCurrentPool && canFetchMoreRadarPages,
        totalCompatibleAllSources: allCompatibleJobs.length,
        sourceCounts: sourceCountsAll,
        sectorCounts: sectorCountsAll,
        matchedJobs: sanitizedJobs,
        externalPortals: sanitizedPortals,
        linksLocked: !canSeeJobLinks,
        profileQueriesUsed: searchQueries.slice(0, 6),
        syncedAt: new Date().toISOString()
      });
    } catch (error: any) {
      console.error('Erro ao consultar portais de vagas:', error?.message || error);
      return res.status(502).json({
        error: 'Não foi possível sincronizar vagas ao vivo neste momento.'
      });
    }
  });

  // -------------------------------------------------------------
  // WEEKLY JOB-ALERT DIGEST (MONDAY & FRIDAY FROM support@resumespec.com)
  // -------------------------------------------------------------
  interface JobDigestHistoryEntry {
    id: string;
    runAt: string;
    dateKey: string;
    trigger: 'schedule' | 'admin' | 'cron';
    dryRun: boolean;
    eligibleUsers: number;
    matchedUsers: number;
    emailsSent: number;
    emailsFailed: number;
    inAppSent: number;
    skippedPrefs: number;
    skippedNoMatches: number;
    jobPoolSize: number;
    note?: string;
  }

  interface JobDigestConfigState {
    enabled: boolean;
    daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 5=Fri
    sendHourUtc: number;
    lastRunDateKey?: string;
    lastRunAt?: string;
    history: JobDigestHistoryEntry[];
  }

  const getJobDigestConfig = (): JobDigestConfigState => {
    if (!authStore.adminConfig || typeof authStore.adminConfig !== 'object') {
      authStore.adminConfig = {};
    }
    const raw = authStore.adminConfig.jobDigest;
    const days =
      Array.isArray(raw?.daysOfWeek) && raw.daysOfWeek.length > 0
        ? Array.from(
            new Set<number>(
              raw.daysOfWeek
                .map((d: any) => Number(d))
                .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
            )
          ).sort((a, b) => a - b)
        : [1, 5];
    const hourRaw = Number(raw?.sendHourUtc);
    const sendHourUtc =
      Number.isFinite(hourRaw) && hourRaw >= 0 && hourRaw <= 23 ? Math.floor(hourRaw) : 9;
    return {
      enabled: raw?.enabled !== false,
      daysOfWeek: days.length > 0 ? days : [1, 5],
      sendHourUtc,
      lastRunDateKey: typeof raw?.lastRunDateKey === 'string' ? raw.lastRunDateKey : undefined,
      lastRunAt: typeof raw?.lastRunAt === 'string' ? raw.lastRunAt : undefined,
      history: Array.isArray(raw?.history) ? raw.history.slice(0, 30) : []
    };
  };

  const saveJobDigestConfig = (next: JobDigestConfigState) => {
    if (!authStore.adminConfig || typeof authStore.adminConfig !== 'object') {
      authStore.adminConfig = {};
    }
    authStore.adminConfig.jobDigest = {
      ...next,
      history: Array.isArray(next.history) ? next.history.slice(0, 30) : []
    };
    persistAuthStore();
  };

  const isSubstantiveSavedCv = (resume: any): boolean => {
    if (!resume || typeof resume !== 'object') return false;
    if (!resume.id || resume.id === 'resume-default') return false;
    const data = resume.data && typeof resume.data === 'object' ? resume.data : resume;
    const hasTitle = Boolean(String(data?.personalDetails?.title || resume.targetJob || '').trim());
    const hasExp = Array.isArray(data?.experiences) && data.experiences.some((e: any) => String(e?.role || e?.company || '').trim());
    const hasEdu = Array.isArray(data?.educations) && data.educations.some((e: any) => String(e?.degree || e?.institution || '').trim());
    const hasComp = Array.isArray(data?.competencies) && data.competencies.some((c: any) => String(c?.category || c?.description || '').trim());
    const hasSummary = Boolean(String(data?.summary || '').trim().length >= 20);
    return hasTitle || hasExp || hasEdu || hasComp || hasSummary;
  };

  const getUserLatestSavedCv = (user: BackendUserRecord): { resume: any; data: any } | null => {
    const keys = [user.id, user.firebaseUid].filter((k): k is string => Boolean(k && String(k).trim()));
    const candidates: any[] = [];
    for (const k of keys) {
      const list = authStore.resumesByUser?.[k];
      if (Array.isArray(list)) {
        for (const item of list) {
          if (isSubstantiveSavedCv(item)) candidates.push(item);
        }
      }
    }
    if (candidates.length === 0) return null;
    const picked = candidates[0];
    return { resume: picked, data: picked.data && typeof picked.data === 'object' ? picked.data : picked };
  };

  const getEligibleDigestUsers = (): Array<{ user: BackendUserRecord; resume: any; cv: any }> => {
    const seenEmails = new Set<string>();
    const results: Array<{ user: BackendUserRecord; resume: any; cv: any }> = [];
    const users = Object.values(authStore.users || {});
    for (const u of users) {
      if (!u || typeof u !== 'object') continue;
      if (u.status === 'suspended') continue;
      const email = String(u.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      if (email.endsWith('@eliminado.rgpd') || email.startsWith('anon-') || String(u.id || '').startsWith('anon-')) {
        continue;
      }
      if (seenEmails.has(email)) continue;
      const saved = getUserLatestSavedCv(u);
      if (!saved) continue;
      seenEmails.add(email);
      results.push({ user: u, resume: saved.resume, cv: saved.data });
    }
    return results;
  };

  const getUserNotifPrefsServer = (user: BackendUserRecord) => {
    const keys = [user.id, user.firebaseUid].filter((k): k is string => Boolean(k && String(k).trim()));
    for (const k of keys) {
      const prefs = authStore.notificationPrefsByUser?.[k];
      if (prefs && typeof prefs === 'object') {
        return {
          emailEnabled: typeof prefs.emailEnabled === 'boolean' ? prefs.emailEnabled : true,
          systemEnabled: typeof prefs.systemEnabled === 'boolean' ? prefs.systemEnabled : true
        };
      }
    }
    return { emailEnabled: true, systemEnabled: true };
  };

  const collectDedupedDigestJobPool = async (forceRefresh = false): Promise<any[]> => {
    const unified: any[] = [];
    for (const job of radarCatalogJobs.values()) unified.push(job);
    for (const job of linkedInCatalogJobs.values()) unified.push(job);
    for (const job of jobartisCatalogJobs.values()) unified.push(job);
    for (const job of angoEmpregoCatalogJobs.values()) unified.push(job);

    if (forceRefresh || unified.length < 80) {
      const [remotiveMain, arbeitnowJobs, jobicyJobs, remoteOkJobs, himalayasJobs, workingNomadsJobs] =
        await Promise.all([
          fetchRemotiveJobs().catch(() => ({ jobs: [], total: 0 })),
          fetchArbeitnowJobs(6).catch(() => []),
          fetchJobicyJobs('', 'all').catch(() => []),
          fetchRemoteOkJobs().catch(() => []),
          fetchHimalayasJobs(6).catch(() => []),
          fetchWorkingNomadsJobs().catch(() => [])
        ]);
      unified.push(
        ...(Array.isArray(remotiveMain?.jobs) ? remotiveMain.jobs : []),
        ...arbeitnowJobs,
        ...jobicyJobs,
        ...remoteOkJobs,
        ...himalayasJobs,
        ...workingNomadsJobs
      );
    }

    const deduped = new Map<string, any>();
    const seenIds = new Set<string>();
    for (const job of unified) {
      if (!job?.title || !job?.company) continue;
      const jobId = String(job.id || '').trim();
      if (jobId && seenIds.has(jobId)) continue;
      const key = `${normalizeTextToken(job.title)}::${normalizeTextToken(job.company)}::${String(job.sourcePortal || '')}`;
      if (!deduped.has(key)) {
        deduped.set(key, job);
        if (jobId) seenIds.add(jobId);
      }
    }
    return Array.from(deduped.values());
  };

  // Reuses the exact same matching philosophy as /api/jobs/match (no auto country/language exclusions)
  const computeJobMatchesForDigest = (
    cv: any,
    pool: any[],
    maxPreview = 5
  ): { totalMatches: number; topJobs: JobDigestPreviewItem[] } => {
    const personalTitle = String(cv?.personalDetails?.title || '');
    const summary = String(cv?.summary || '');
    const competencyCategories = Array.isArray(cv?.competencies)
      ? cv.competencies.map((c: any) => String(c?.category || '')).join(' ')
      : '';
    const competenciesText = Array.isArray(cv?.competencies)
      ? cv.competencies.map((c: any) => `${c?.category || ''} ${c?.description || ''}`).join(' ')
      : '';
    const recentExperiences = Array.isArray(cv?.experiences) ? cv.experiences.slice(0, 10) : [];
    const experienceRoles = recentExperiences.map((e: any) => String(e?.role || '')).join(' ');
    const experienceCompanies = recentExperiences.slice(0, 6).map((e: any) => String(e?.company || '')).join(' ');
    const recentRolesOnly = recentExperiences.slice(0, 2).map((e: any) => String(e?.role || '')).join(' ');
    const experienceHighlights = recentExperiences
      .slice(0, 8)
      .flatMap((e: any) => (Array.isArray(e?.highlights) ? e.highlights.slice(0, 6) : []))
      .join(' ');
    const educationDegrees = Array.isArray(cv?.educations)
      ? cv.educations.slice(0, 8).map((ed: any) => `${ed?.degree || ''} ${ed?.gpaOrHonors || ''}`).join(' ')
      : '';
    const trainingsText = Array.isArray(cv?.trainings)
      ? cv.trainings.slice(0, 20).map((t: any) => String(t || '')).join(' ')
      : '';

    const cleanPersonalTitle = stripNonDomainNoisePhrases(normalizeTextToken(personalTitle));
    const cleanExperienceRoles = stripNonDomainNoisePhrases(normalizeTextToken(experienceRoles));
    const cleanRecentRoles = stripNonDomainNoisePhrases(normalizeTextToken(recentRolesOnly));
    const cleanEducation = stripNonDomainNoisePhrases(normalizeTextToken(educationDegrees));
    const cleanCompCategories = stripNonDomainNoisePhrases(normalizeTextToken(competencyCategories));
    const cleanCompDesc = stripNonDomainNoisePhrases(normalizeTextToken(competenciesText));
    const cleanHighlights = stripNonDomainNoisePhrases(normalizeTextToken(experienceHighlights));
    const cleanSummary = stripNonDomainNoisePhrases(normalizeTextToken(summary));

    const recentRoleTokens = tokenizeMeaningful(cleanRecentRoles);
    const experienceRoleTokens = tokenizeMeaningful(cleanExperienceRoles);
    const personalTitleTokens = tokenizeMeaningful(cleanPersonalTitle);
    const educationTokens = tokenizeMeaningful(cleanEducation);
    const skillTokensRaw = tokenizeMeaningful(`${cleanCompCategories} ${cleanCompDesc}`);
    const supportingTokensRaw = tokenizeMeaningful(`${cleanSummary} ${cleanHighlights}`);

    type TermMeta = { label: string; weight: number; tier: 'role' | 'edu' | 'skill' | 'support'; isPhrase: boolean };
    const weightedTerms = new Map<string, TermMeta>();
    const TIER_PRIORITY: Record<TermMeta['tier'], number> = { role: 4, edu: 3, skill: 2, support: 1 };

    const upsertTerm = (rawKey: string, weight: number, tier: TermMeta['tier'], label?: string, isPhrase = false) => {
      const clean = normalizeTextToken(rawKey);
      if (!clean) return;
      if (!isPhrase && (clean.length < 3 ? !ALLOWED_SHORT_TOKENS.has(clean) : false)) return;
      if (/^\d+$/.test(clean) || JOB_STOPWORDS.has(clean)) return;
      if (GENERIC_MATCH_DISPLAY_BLOCKLIST.has(clean) && !CORE_GENERIC_DISPLAY_ALLOWED.has(clean)) return;
      const existing = weightedTerms.get(clean);
      if (!existing || existing.weight < weight || (existing.weight === weight && TIER_PRIORITY[tier] > TIER_PRIORITY[existing.tier])) {
        weightedTerms.set(clean, {
          label: label || (clean.length <= 3 && ALLOWED_SHORT_TOKENS.has(clean) ? clean.toUpperCase() : clean),
          weight,
          tier,
          isPhrase
        });
      }
    };

    const addTerm = (token: string, weight: number, tier: TermMeta['tier']) => {
      const clean = normalizeTextToken(token);
      if (!clean || JOB_STOPWORDS.has(clean)) return;
      if (clean.length < 3 && !ALLOWED_SHORT_TOKENS.has(clean)) return;
      upsertTerm(clean, weight, tier, undefined, false);
      const synonyms = PT_EN_SYNONYM_MAP[clean];
      if (synonyms) {
        for (const syn of synonyms) {
          const synClean = normalizeTextToken(syn);
          upsertTerm(synClean, weight * 0.92, tier, syn, synClean.includes(' '));
        }
      }
    };

    const applyPhraseSynonyms = (normalizedText: string, baseWeight: number, tier: TermMeta['tier']) => {
      if (!normalizedText) return;
      for (const entry of PT_EN_PHRASE_SYNONYMS) {
        if (entry.pattern.test(normalizedText)) {
          for (const t of entry.terms) {
            upsertTerm(t.token, baseWeight * t.boost, tier, t.label, t.token.includes(' '));
          }
        }
      }
    };

    const coreRoleText = `${cleanPersonalTitle} ${cleanExperienceRoles} ${normalizeTextToken(experienceCompanies)}`;
    applyPhraseSynonyms(coreRoleText, 3.8, 'role');
    personalTitleTokens.slice(0, 6).forEach((tok) => addTerm(tok, 3.8, 'role'));
    recentRoleTokens.slice(0, 8).forEach((tok) => addTerm(tok, 3.6, 'role'));
    experienceRoleTokens.slice(0, 12).forEach((tok) => addTerm(tok, 3.0, 'role'));
    applyPhraseSynonyms(cleanEducation, 3.1, 'edu');
    educationTokens.slice(0, 10).forEach((tok) => addTerm(tok, 2.8, 'edu'));
    applyPhraseSynonyms(cleanCompDesc, 2.4, 'skill');
    skillTokensRaw.slice(0, 26).forEach((tok, idx) => addTerm(tok, idx < 12 ? 2.2 : 1.7, 'skill'));
    applyPhraseSynonyms(`${cleanSummary} ${cleanHighlights}`, 1.3, 'support');
    supportingTokensRaw.slice(0, 22).forEach((tok) => addTerm(tok, 1.0, 'support'));

    if (weightedTerms.size === 0) {
      return { totalMatches: 0, topJobs: [] };
    }

    const titleNormForSeniority = normalizeTextToken(`${personalTitle} ${experienceRoles}`);
    const candidateSeniority = /diretor|director|vp|head|chief|c-level/.test(titleNormForSeniority)
      ? 'director'
      : /gerente|manager|lead|principal|staff|senior|sênior|sr\b/.test(titleNormForSeniority)
      ? 'senior'
      : /junior|jr\b|estagio|intern|trainee/.test(titleNormForSeniority)
      ? 'junior'
      : 'mid';

    const candidateSectorInfo = inferCandidateSectors({
      prefRoles: [],
      personalTitle,
      experienceRoles,
      experienceHighlights,
      educationDegrees,
      trainingsText,
      competenciesText,
      experienceCompanies,
      competencyCategories
    });
    const candidateSectors = candidateSectorInfo.primary;
    const primaryTopSector = Array.from(candidateSectors)[0] || null;
    const candidateHasCompliance = candidateSectorInfo.hasComplianceSignal;

    const compiledTerms = Array.from(weightedTerms.entries())
      .filter(([term, meta]) => term.length >= 2 && (meta.isPhrase || ALLOWED_SHORT_TOKENS.has(term) || term.length >= 3))
      .map(([term, meta]) => {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex =
          term.length <= 4 || meta.isPhrase
            ? new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i')
            : new RegExp(`(?:^|[^a-z0-9])${escaped}(?:s|es|ed|ing)?(?:$|[^a-z0-9])`, 'i');
        return { meta, regex };
      });

    const matches: Array<{ job: any; score: number }> = [];
    for (const job of pool) {
      const jobSector = classifyJobSector(job);
      const jobTitleNorm = normalizeTextToken(job.title);
      const jobTagsNorm = normalizeTextToken((Array.isArray(job.tags) ? job.tags : []).join(' '));
      const jobSkillsNorm = normalizeTextToken((Array.isArray(job.skills) ? job.skills : []).join(' '));
      const jobCategoryNorm = normalizeTextToken(String(job.category || ''));
      const jobDescNorm = normalizeTextToken(String(job.descriptionSnippet || '').slice(0, 900));

      let titleDomainScore = 0;
      let skillStructScore = 0;
      let descBodyScore = 0;
      let roleTitleHits = 0;
      for (const { meta, regex } of compiledTerms) {
        const inTitle = regex.test(jobTitleNorm);
        const inSkillsOrTags = !inTitle && regex.test(`${jobSkillsNorm} ${jobTagsNorm}`);
        const inDesc = !inTitle && !inSkillsOrTags && regex.test(`${jobCategoryNorm} ${jobDescNorm}`);
        if (inTitle || inSkillsOrTags || inDesc) {
          const tierMult = meta.tier === 'role' ? 1.0 : meta.tier === 'edu' ? 0.85 : meta.tier === 'skill' ? 0.72 : 0.3;
          const phraseBonus = meta.isPhrase ? 1.35 : 1.0;
          if (inTitle) {
            titleDomainScore += Math.min(20, meta.weight * 5.2 * tierMult * phraseBonus);
            if (meta.tier === 'role' || meta.tier === 'edu') roleTitleHits += 1;
          } else if (inSkillsOrTags) {
            skillStructScore += Math.min(11, meta.weight * 2.8 * tierMult * phraseBonus);
          } else {
            descBodyScore += Math.min(4.0, meta.weight * 1.15 * tierMult * phraseBonus);
          }
        }
      }

      const jobIsComplianceRole =
        /\b(compliance|aml|kyc|fatca|financial crime|anti-money laundering|regulatory|grc|internal audit|auditoria interna|risco|risk officer|risk manager|risk analyst)\b/i.test(
          `${jobTitleNorm} ${jobTagsNorm}`
        );
      const inPrimarySector = primaryTopSector !== null && jobSector === primaryTopSector;
      const inSecondarySector =
        candidateSectors.has(jobSector) ||
        (candidateHasCompliance && (jobSector === 'legal' || jobSector === 'finance') && jobIsComplianceRole);
      const inCandidateSector = candidateSectors.size === 0 || inSecondarySector;

      const titleScore = Math.min(38, titleDomainScore);
      const sectorScore = inPrimarySector ? 24 : inSecondarySector ? 16 : 0;
      const skillScore = Math.min(24, skillStructScore + Math.min(8, descBodyScore));

      const jobSen = String(job.seniority || '').toLowerCase();
      const isJobInternOrEntry =
        /\b(intern|internship|estagio|estagiario|estagiaria|praktikant|werkstudent|apprentice|trainee)\b/i.test(jobTitleNorm) ||
        jobSen === 'intern';
      let seniorityAdj = 0;
      if (isJobInternOrEntry && (candidateSeniority === 'senior' || candidateSeniority === 'director' || candidateSeniority === 'mid')) {
        seniorityAdj = -18;
      } else if (
        jobSen &&
        ((candidateSeniority === 'senior' && (jobSen === 'senior' || jobSen === 'lead')) ||
          (candidateSeniority === 'director' && (jobSen === 'director' || jobSen === 'senior' || jobSen === 'lead')) ||
          (candidateSeniority === 'mid' && jobSen === 'mid') ||
          (candidateSeniority === 'junior' && (jobSen === 'junior' || jobSen === 'entry')))
      ) {
        seniorityAdj = 4;
      }

      const sectorPenalty = !inCandidateSector && candidateSectors.size > 0 ? -12 : 0;
      const matchScore = Math.max(12, Math.min(96, Math.round(titleScore + sectorScore + skillScore + seniorityAdj + sectorPenalty)));

      if (!inCandidateSector && titleScore < 14) continue;
      if (titleScore === 0 && skillScore < 4 && !inPrimarySector) continue;
      if (seniorityAdj <= -18) continue;
      if (matchScore < 38) continue;
      if (!roleTitleHits && skillScore < 4 && !inPrimarySector) continue;

      matches.push({ job, score: matchScore });
    }

    matches.sort((a, b) => b.score - a.score);
    const topJobs: JobDigestPreviewItem[] = matches.slice(0, maxPreview).map(({ job, score }) => ({
      title: String(job.title || '').trim(),
      company: String(job.company || '').trim(),
      location: Array.isArray(job.locations) && job.locations[0] ? String(job.locations[0]).trim() : undefined,
      workplace: job.workplace || null,
      matchScore: score,
      sourceName: job.sourceName ? String(job.sourceName) : undefined
    }));
    return { totalMatches: matches.length, topJobs };
  };

  let jobDigestRunInProgress = false;

  const getUtcDateKey = (d = new Date()): string => d.toISOString().slice(0, 10);

  const runJobAlertDigestBatch = async (opts: {
    trigger: 'schedule' | 'admin' | 'cron';
    force?: boolean;
    dryRun?: boolean;
    req?: express.Request;
  }): Promise<{ skipped?: string; summary?: JobDigestHistoryEntry }> => {
    if (jobDigestRunInProgress) {
      return { skipped: 'Um envio de digest já está em execução.' };
    }
    const cfg = getJobDigestConfig();
    const now = new Date();
    const dateKey = getUtcDateKey(now);
    if (!opts.force && !opts.dryRun && cfg.lastRunDateKey === dateKey) {
      return { skipped: `Digest já foi enviado hoje (${dateKey}).` };
    }

    jobDigestRunInProgress = true;
    try {
      const pool = await collectDedupedDigestJobPool(true);
      const eligible = getEligibleDigestUsers();
      const appUrl = resolvePublicAppBaseUrl(opts.req);
      const utcDay = now.getUTCDay();
      const dayLabel: 'monday' | 'friday' | 'manual' =
        utcDay === 1 ? 'monday' : utcDay === 5 ? 'friday' : 'manual';

      let matchedUsers = 0;
      let emailsSent = 0;
      let emailsFailed = 0;
      let inAppSent = 0;
      let skippedPrefs = 0;
      let skippedNoMatches = 0;

      const emailConfigured = isEmailSendingConfigured();

      for (const entry of eligible) {
        const { user, resume, cv } = entry;
        const prefs = getUserNotifPrefsServer(user);
        if (!prefs.emailEnabled && !prefs.systemEnabled) {
          skippedPrefs += 1;
          continue;
        }

        const { totalMatches, topJobs } = computeJobMatchesForDigest(cv, pool, 5);
        if (totalMatches === 0) {
          skippedNoMatches += 1;
          continue;
        }
        matchedUsers += 1;

        const lang = resolveSharedEmailLang(user.preferredLanguage || cv?.language || 'pt');
        const targetRole = String(cv?.personalDetails?.title || user.targetRole || resume?.targetJob || '').trim();
        const emailTpl = buildJobAlertDigestEmailTemplate({
          lang,
          name: user.name || String(user.email).split('@')[0],
          targetRole,
          totalMatches,
          topJobs,
          dayOfWeek: dayLabel,
          appUrl,
          supportEmail: SUPPORT_EMAIL
        });

        let emailStatus: 'not_requested' | 'sent' | 'queued' = 'not_requested';
        if (!opts.dryRun && prefs.emailEnabled && emailConfigured) {
          const sendRes = await sendResumespecEmail({
            to: user.email,
            subject: emailTpl.subject,
            text: emailTpl.text,
            html: emailTpl.html,
            replyTo: SUPPORT_EMAIL
          });
          if (sendRes.ok) {
            emailsSent += 1;
            emailStatus = 'sent';
          } else {
            emailsFailed += 1;
            emailStatus = 'queued';
          }
        }

        if (!opts.dryRun && prefs.systemEnabled) {
          const inAppTitle =
            lang === 'pt'
              ? `${totalMatches} nova${totalMatches === 1 ? '' : 's'} vaga${totalMatches === 1 ? '' : 's'} para o seu CV`
              : lang === 'es'
              ? `${totalMatches} nueva${totalMatches === 1 ? '' : 's'} vacante${totalMatches === 1 ? '' : 's'} para tu CV`
              : lang === 'fr'
              ? `${totalMatches} nouvelle${totalMatches === 1 ? '' : 's'} offre${totalMatches === 1 ? '' : 's'} pour votre CV`
              : lang === 'de'
              ? `${totalMatches} neue${totalMatches === 1 ? 'r' : ''} Job${totalMatches === 1 ? '' : 's'} für Ihren Lebenslauf`
              : lang === 'it'
              ? `${totalMatches} nuova${totalMatches === 1 ? '' : 'e'} offerta${totalMatches === 1 ? '' : 'e'} per il tuo CV`
              : `${totalMatches} new job${totalMatches === 1 ? '' : 's'} match your CV`;
          const previewTitles = topJobs
            .slice(0, 2)
            .map((j) => j.title)
            .join(' · ');
          const inAppMsg = previewTitles
            ? `${previewTitles}. Clique para abrir o painel de Vagas e adaptar o seu CV.`
            : emailTpl.preheader;
          const notifId = `job_digest_${dateKey}`;
          pushInAppNotification(user.id, {
            id: notifId,
            eventType: 'resume_update',
            title: inAppTitle,
            message: inAppMsg,
            channelEmail: prefs.emailEnabled,
            emailDeliveryStatus: emailStatus,
            targetResource: '/vagas'
          });
          if (user.firebaseUid && user.firebaseUid !== user.id) {
            pushInAppNotification(user.firebaseUid, {
              id: notifId,
              eventType: 'resume_update',
              title: inAppTitle,
              message: inAppMsg,
              channelEmail: prefs.emailEnabled,
              emailDeliveryStatus: emailStatus,
              targetResource: '/vagas'
            });
          }
          inAppSent += 1;
        }
      }

      const summary: JobDigestHistoryEntry = {
        id: `digest_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        runAt: now.toISOString(),
        dateKey,
        trigger: opts.trigger,
        dryRun: Boolean(opts.dryRun),
        eligibleUsers: eligible.length,
        matchedUsers,
        emailsSent,
        emailsFailed,
        inAppSent,
        skippedPrefs,
        skippedNoMatches,
        jobPoolSize: pool.length,
        note: !emailConfigured && !opts.dryRun ? 'SMTP/Resend não configurado — apenas notificações no sininho enviadas.' : undefined
      };

      const nextCfg: JobDigestConfigState = {
        ...cfg,
        ...(opts.dryRun ? {} : { lastRunDateKey: dateKey, lastRunAt: now.toISOString() }),
        history: [summary, ...(cfg.history || [])].slice(0, 30)
      };
      saveJobDigestConfig(nextCfg);

      return { summary };
    } finally {
      jobDigestRunInProgress = false;
    }
  };

  // Admin: Inspect weekly job-alert digest status, real eligible users count, pool size & history
  app.get('/api/admin/job-digest/status', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const cfg = getJobDigestConfig();
    const eligible = getEligibleDigestUsers();
    const activeProvider = getActiveEmailProvider();
    const poolSize =
      radarCatalogJobs.size +
      linkedInCatalogJobs.size +
      jobartisCatalogJobs.size +
      angoEmpregoCatalogJobs.size;
    return res.json({
      enabled: cfg.enabled,
      daysOfWeek: cfg.daysOfWeek,
      sendHourUtc: cfg.sendHourUtc,
      lastRunDateKey: cfg.lastRunDateKey || null,
      lastRunAt: cfg.lastRunAt || null,
      history: cfg.history || [],
      eligibleUsersWithSavedCv: eligible.length,
      jobPoolSize: poolSize,
      supportEmail: SUPPORT_EMAIL,
      fromEmail: DEFAULT_FROM_EMAIL,
      emailProvider: activeProvider,
      emailConfigured: activeProvider !== 'none'
    });
  });

  // Admin: Update Monday/Friday digest schedule configuration
  app.post('/api/admin/job-digest/config', (req, res) => {
    if (!requireAdminSession(req, res)) return;
    const cfg = getJobDigestConfig();
    const body = req.body || {};
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : cfg.enabled;
    const hourNum = Number(body.sendHourUtc);
    const sendHourUtc =
      Number.isFinite(hourNum) && hourNum >= 0 && hourNum <= 23 ? Math.floor(hourNum) : cfg.sendHourUtc;
    const daysOfWeek =
      Array.isArray(body.daysOfWeek) && body.daysOfWeek.length > 0
        ? Array.from(
            new Set<number>(
              body.daysOfWeek
                .map((d: any) => Number(d))
                .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
            )
          ).sort((a, b) => a - b)
        : cfg.daysOfWeek;
    const nextCfg: JobDigestConfigState = {
      ...cfg,
      enabled,
      sendHourUtc,
      daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [1, 5]
    };
    saveJobDigestConfig(nextCfg);
    return res.json({ success: true, config: nextCfg });
  });

  // Admin: Preview real multilingual job-digest email using cached jobs from the live pool
  app.get('/api/admin/job-digest/preview', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const lang = resolveSharedEmailLang(req.query.lang, String(req.headers['accept-language'] || ''));
    const adminRecord = Object.values(authStore.users || {}).find(
      (u) => u && String(u.email || '').toLowerCase() === String(adminPayload.email || '').toLowerCase()
    );
    const savedCv = adminRecord ? getUserLatestSavedCv(adminRecord) : null;
    const pool = await collectDedupedDigestJobPool(false);
    let totalMatches = 0;
    let topJobs: JobDigestPreviewItem[] = [];
    let targetRole = String(req.query.role || '').trim().slice(0, 90);
    if (savedCv) {
      const computed = computeJobMatchesForDigest(savedCv.data, pool, 5);
      totalMatches = computed.totalMatches;
      topJobs = computed.topJobs;
      if (!targetRole) targetRole = String(savedCv.data?.personalDetails?.title || savedCv.resume?.targetJob || '').trim();
    }
    if (topJobs.length === 0 && pool.length > 0) {
      topJobs = pool.slice(0, 5).map((job) => ({
        title: String(job.title || '').trim(),
        company: String(job.company || '').trim(),
        location: Array.isArray(job.locations) && job.locations[0] ? String(job.locations[0]).trim() : undefined,
        workplace: job.workplace || null,
        matchScore: 84,
        sourceName: job.sourceName ? String(job.sourceName) : undefined
      }));
      totalMatches = pool.length;
    }
    const displayName =
      String(req.query.name || adminRecord?.name || adminPayload.email?.split('@')[0] || '').trim().slice(0, 80);
    const appUrl = resolvePublicAppBaseUrl(req);
    const rendered = buildJobAlertDigestEmailTemplate({
      lang,
      name: displayName,
      targetRole,
      totalMatches,
      topJobs,
      dayOfWeek: new Date().getUTCDay() === 5 ? 'friday' : 'monday',
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });
    return res.json({
      ...rendered,
      totalMatches,
      previewJobsCount: topJobs.length,
      jobPoolSize: pool.length,
      usedSavedCv: Boolean(savedCv),
      fromEmail: DEFAULT_FROM_EMAIL,
      supportEmail: SUPPORT_EMAIL
    });
  });

  // Admin: Send a real test job-digest email to a chosen address
  app.post('/api/admin/job-digest/test', async (req, res) => {
    const adminPayload = requireAdminSession(req, res);
    if (!adminPayload) return;
    if (!checkAuthRateLimit(req, 6, 60_000)) {
      return res.status(429).json({ error: 'Aguarde um minuto antes de enviar outro e-mail de teste.' });
    }
    const targetEmail = String(req.body?.to || adminPayload.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({ error: 'Endereço de e-mail de destino inválido.' });
    }
    const lang = resolveSharedEmailLang(req.body?.lang, String(req.headers['accept-language'] || ''));
    const adminRecord = Object.values(authStore.users || {}).find(
      (u) => u && String(u.email || '').toLowerCase() === String(adminPayload.email || '').toLowerCase()
    );
    const savedCv = adminRecord ? getUserLatestSavedCv(adminRecord) : null;
    const pool = await collectDedupedDigestJobPool(false);
    let totalMatches = 0;
    let topJobs: JobDigestPreviewItem[] = [];
    let targetRole = String(req.body?.role || '').trim().slice(0, 90);
    if (savedCv) {
      const computed = computeJobMatchesForDigest(savedCv.data, pool, 5);
      totalMatches = computed.totalMatches;
      topJobs = computed.topJobs;
      if (!targetRole) targetRole = String(savedCv.data?.personalDetails?.title || savedCv.resume?.targetJob || '').trim();
    }
    if (topJobs.length === 0 && pool.length > 0) {
      topJobs = pool.slice(0, 5).map((job) => ({
        title: String(job.title || '').trim(),
        company: String(job.company || '').trim(),
        location: Array.isArray(job.locations) && job.locations[0] ? String(job.locations[0]).trim() : undefined,
        workplace: job.workplace || null,
        matchScore: 84,
        sourceName: job.sourceName ? String(job.sourceName) : undefined
      }));
      totalMatches = pool.length;
    }
    if (topJobs.length === 0) {
      return res.status(503).json({ error: 'O catálogo de vagas ainda está vazio. Aguarde alguns segundos e tente novamente.' });
    }
    const appUrl = resolvePublicAppBaseUrl(req);
    const rendered = buildJobAlertDigestEmailTemplate({
      lang,
      name: String(req.body?.name || adminRecord?.name || targetEmail.split('@')[0]).trim().slice(0, 80),
      targetRole,
      totalMatches,
      topJobs,
      dayOfWeek: new Date().getUTCDay() === 5 ? 'friday' : 'monday',
      appUrl,
      supportEmail: SUPPORT_EMAIL
    });
    const sendRes = await sendResumespecEmail({
      to: targetEmail,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      replyTo: SUPPORT_EMAIL
    });
    if (!sendRes.ok) {
      return res.status(sendRes.status === 'not_configured' ? 400 : 502).json({
        success: false,
        status: sendRes.status,
        error: sendRes.error || 'Falha ao enviar e-mail de teste do digest.'
      });
    }
    return res.json({
      success: true,
      to: targetEmail,
      lang: rendered.lang,
      totalMatches,
      provider: sendRes.provider,
      from: DEFAULT_FROM_EMAIL
    });
  });

  // Admin: Manually trigger the real Monday/Friday job-alert digest right now
  app.post('/api/admin/job-digest/send-now', async (req, res) => {
    if (!requireAdminSession(req, res)) return;
    if (!checkAuthRateLimit(req, 4, 60_000)) {
      return res.status(429).json({ error: 'Aguarde um minuto antes de iniciar outro envio.' });
    }
    const dryRun = Boolean(req.body?.dryRun);
    const force = Boolean(req.body?.force !== false);
    const result = await runJobAlertDigestBatch({
      trigger: 'admin',
      force,
      dryRun,
      req
    });
    if (result.skipped) {
      return res.status(409).json({ success: false, error: result.skipped });
    }
    return res.json({ success: true, summary: result.summary });
  });

  // External Cron endpoint (protected by CRON_SECRET when configured)
  app.post('/api/cron/job-digest', async (req, res) => {
    const cronSecret = String(process.env.CRON_SECRET || '').trim();
    if (!cronSecret) {
      return res.status(503).json({ error: 'CRON_SECRET não configurado neste ambiente.' });
    }
    const authHeader = String(req.headers.authorization || '').trim();
    const expected = `Bearer ${cronSecret}`;
    const valid =
      authHeader.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
    if (!valid) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }
    const force = Boolean(req.body?.force);
    const result = await runJobAlertDigestBatch({
      trigger: 'cron',
      force,
      dryRun: false,
      req
    });
    return res.json({ success: !result.skipped, ...result });
  });

  let jobDigestSchedulerStarted = false;
  (app as any).__startJobDigestScheduler = () => {
    if (jobDigestSchedulerStarted || process.env.VERCEL || process.env.VERCEL_ENV) return;
    jobDigestSchedulerStarted = true;
    const checkAndRun = async () => {
      try {
        const cfg = getJobDigestConfig();
        if (!cfg.enabled) return;
        const now = new Date();
        const day = now.getUTCDay(); // 1 = Monday, 5 = Friday
        const hour = now.getUTCHours();
        const dateKey = getUtcDateKey(now);
        if (!cfg.daysOfWeek.includes(day)) return;
        if (hour < cfg.sendHourUtc) return;
        if (cfg.lastRunDateKey === dateKey) return;
        console.log(`[JobDigest] Starting scheduled digest run for ${dateKey} (UTC day=${day}, hour=${hour})`);
        const result = await runJobAlertDigestBatch({ trigger: 'schedule', force: false, dryRun: false });
        if (result.summary) {
          console.log(
            `[JobDigest] Done: eligible=${result.summary.eligibleUsers}, matched=${result.summary.matchedUsers}, emails=${result.summary.emailsSent}, inApp=${result.summary.inAppSent}`
          );
        }
      } catch (err: any) {
        console.error('[JobDigest] Scheduler error:', err?.message || err);
      }
    };
    const timer = setInterval(() => {
      void checkAndRun();
    }, 15 * 60 * 1000);
    timer.unref?.();
    // Run one deferred check 90s after boot so catalogs finish warming first
    const bootTimer = setTimeout(() => {
      void checkAndRun();
    }, 90_000);
    bootTimer.unref?.();
  };

  app.get('/api/jobs/detail', async (req, res) => {
    try {
      if (!checkJobsRateLimit(req)) {
        return res.status(429).json({ error: 'Demasiadas consultas em sequência. Aguarde um minuto.' });
      }
      const id = String(req.query.id || '').trim().slice(0, 160);
      if (!id) {
        return res.status(400).json({ error: 'Parâmetro id é obrigatório.' });
      }

      const detailAccess = hasRequestActivePaidPlan(req);
      const canSeeDetailLinks = detailAccess.paid;

      if (id.startsWith('linkedin:')) {
        const numericId = id.replace(/^linkedin:/, '');
        if (/^\d+$/.test(numericId)) {
          const html: string = await fetchCachedExternal(
            `li_detail:${numericId}`,
            `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${numericId}`,
            'text',
            10 * 60 * 1000,
            5500
          );
          const descMatch = html.match(/<div[^>]*class="[^"]*show-more-less-html__markup[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
          const titleMatch = html.match(/<h2[^>]*class="[^"]*top-card-layout__title[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
          const companyMatch = html.match(/<a[^>]*class="[^"]*topcard__org-name-link[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
          return res.json({
            id,
            title: stripHtmlTags(titleMatch?.[1] || ''),
            company: stripHtmlTags(companyMatch?.[1] || ''),
            description: stripHtmlTags(descMatch?.[1] || ''),
            applyUrl: canSeeDetailLinks ? `https://www.linkedin.com/jobs/view/${numericId}` : '',
            radarUrl: canSeeDetailLinks ? `https://www.linkedin.com/jobs/view/${numericId}` : ''
          });
        }
      }

      const data = await fetchRadarApiJson(`/api/jobs/${encodeURIComponent(id)}`);
      return res.json({
        id: data.id,
        title: data.title,
        company: data.company,
        description: data.description || '',
        applyUrl: canSeeDetailLinks ? (data.applyUrl || data.url) : '',
        radarUrl: canSeeDetailLinks ? `${RADAR_BASE_URL}/jobs/${encodeURIComponent(data.id || id)}` : '',
        locations: data.locations || [],
        workplace: data.workplace || null,
        skills: data.skills || [],
        tags: data.tags || []
      });
    } catch (error: any) {
      return res.status(502).json({
        error: error?.message || 'Erro ao obter detalhes completos da vaga.'
      });
    }
  });

  // -------------------------------------------------------------
  // SEO ENDPOINTS: DYNAMIC ROBOTS.TXT & MULTILINGUAL SITEMAP.XML
  // -------------------------------------------------------------
  function resolveSeoOrigin(req: express.Request): string {
    if (process.env.APP_URL) {
      return process.env.APP_URL.replace(/\/+$/, '');
    }
    const hostHeader = req.get('x-forwarded-host') || req.get('host');
    const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    if (hostHeader) {
      return `${protoHeader}://${hostHeader}`;
    }
    return 'https://www.resumespec.com';
  }

  app.get('/robots.txt', (req, res) => {
    const origin = resolveSeoOrigin(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveSeoOrigin(req);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buildSitemapXml(origin));
  });

  app.get('/guides', (req, res) => {
    const origin = resolveSeoOrigin(req);
    const rawLang = typeof req.query?.lang === 'string' ? req.query.lang.toLowerCase() : 'en';
    const lang = ALL_SITE_LANGS.includes(rawLang as any) ? (rawLang as any) : 'en';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderSeoGuidesIndexHtml(lang, origin));
  });

  app.get(['/compare/*', '/guides/*'], (req, res, next) => {
    const page = getSeoHubPageBySlug(req.path);
    if (!page) return next();
    const origin = resolveSeoOrigin(req);
    const rawLang = typeof req.query?.lang === 'string' ? req.query.lang.toLowerCase() : 'en';
    const lang = ALL_SITE_LANGS.includes(rawLang as any) ? (rawLang as any) : 'en';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderSeoHubArticleHtml(page, lang, origin));
  });

  serverErrorStoreSink = (entry) => {
    authStore.errorLogs = [entry, ...(authStore.errorLogs || [])].slice(0, 100);
    persistAuthStore();
  };

  app.use(async (err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    (res as any).__errorCaptured = true;
    await captureServerException(err, {
      route: req.originalUrl || req.path,
      method: req.method,
      statusCode: Number(err?.status) || 500,
      source: 'express_unhandled_middleware'
    });
    if (!res.headersSent) {
      return res.status(Number(err?.status) || 500).json({
        error: 'Erro interno do servidor ao processar a solicitação.'
      });
    }
  });

  (app as any).__resolveSeoOrigin = resolveSeoOrigin;
  (app as any).__warmAllPortalsOnBoot = warmAllPortalsOnBoot;
  (app as any).__getPublicSeoSampleJobs = getPublicSeoSampleJobs;

  return app;
}

function injectRouteSeoHtml(
  rawHtml: string,
  req: express.Request,
  origin: string,
  sampleJobs?: SeoJobPostingItem[]
): string {
  const pathname = req.path || '/';
  const tab = getTabFromPathname(pathname);
  return renderRouteSeoHtml({
    rawHtml,
    pathname,
    language: typeof req.query?.lang === 'string' ? req.query.lang : null,
    origin,
    jobs: tab === 'jobs' ? sampleJobs : undefined
  });
}

export async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);
  if (typeof (app as any).__attachSupportChatWs === 'function') {
    await (app as any).__attachSupportChatWs(httpServer);
  }
  let viteServer: { middlewares: any; close: () => Promise<void> } | null = null;

  // Vite middleware in dev or static files in production
  if (!isProduction) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const createdVite = (await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {}
      },
      appType: 'spa'
    })) as { middlewares: any; close: () => Promise<void> };
    viteServer = createdVite;
    app.use(createdVite.middlewares);
  } else {
    const distDir = path.resolve(SERVER_ROOT_DIR, 'dist');
    const distIndexPath = path.resolve(distDir, 'index.html');
    let cachedDistHtml: string | null = null;
    app.use(express.static(distDir, { extensions: ['html'], index: false }));
    app.get('*', (req, res) => {
      try {
        if (!cachedDistHtml) {
          cachedDistHtml = fs.readFileSync(distIndexPath, 'utf-8');
        }
        const origin =
          typeof (app as any).__resolveSeoOrigin === 'function'
            ? (app as any).__resolveSeoOrigin(req)
            : 'https://www.resumespec.com';
        const sampleJobs =
          typeof (app as any).__getPublicSeoSampleJobs === 'function'
            ? (app as any).__getPublicSeoSampleJobs(15)
            : [];
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(injectRouteSeoHtml(cachedDistHtml, req, origin, sampleJobs));
      } catch {
        return res.sendFile(distIndexPath);
      }
    });
  }

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    const forceTimer = setTimeout(() => {
      process.exit(0);
    }, 1500);
    forceTimer.unref();

    try {
      if (viteServer) {
        await viteServer.close();
      }
    } catch {
      // ignore vite close errors during shutdown
    }

    try {
      httpServer.close(() => {
        clearTimeout(forceTimer);
        process.exit(0);
      });
      if (typeof (httpServer as any).closeAllConnections === 'function') {
        (httpServer as any).closeAllConnections();
      }
    } catch {
      clearTimeout(forceTimer);
      process.exit(0);
    }
    void signal;
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`❌ Failed to start CV Studio Server on ${HOST}:${PORT}:`, err?.message || err);
    process.exit(1);
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`🚀 CV Studio Server running on http://${HOST}:${PORT}`);
    if (typeof (app as any).__warmAllPortalsOnBoot === 'function') {
      (app as any).__warmAllPortalsOnBoot();
    }
    if (typeof (app as any).__startJobDigestScheduler === 'function') {
      (app as any).__startJobDigestScheduler();
    }
  });
}

if (!process.env.VERCEL && !process.env.VERCEL_ENV) {
  startServer().catch((err) => {
    console.error('❌ Fatal error starting CV Studio Server:', err);
    process.exit(1);
  });
}
