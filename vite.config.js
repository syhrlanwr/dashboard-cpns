import https from 'node:https';
import zlib from 'node:zlib';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import {
  getAllFormasi,
  getFormasiCount,
  getLastSyncedAt,
  getTahapanCache,
  listFavorites,
  replaceAllFormasi,
  saveTahapanCache,
  upsertFavorite,
} from './server/db.js';

const SSCASN_SPF_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/spf';
const SSCASN_TAHAPAN_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/tahapan';
const TARGET_EVENT = 'Seleksi CASN Nasional 2026';
const CACHE_TTL_MS = 15 * 60 * 1000;
const TAHAPAN_TTL_MS = 60 * 60 * 1000;

/**
 * Fetch JSON over IPv4 because the upstream BKN endpoint can time out on IPv6.
 */
function fetchSscasnJson(targetUrl) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      targetUrl,
      {
        family: 4,
        timeout: 30000,
        headers: {
          Accept: 'application/json',
          Origin: 'https://sscasn.bkn.go.id',
          Referer: 'https://sscasn.bkn.go.id/',
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
        },
      },
      (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`Upstream SSCASN merespons HTTP ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            resolve(parsed);
          } catch (err) {
            reject(new Error(`Gagal mem-parsing JSON SSCASN: ${err.message}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Koneksi ke API SSCASN timeout (30s)'));
    });
    req.on('error', reject);
  });
}

const MAX_JSON_BODY_BYTES = 64 * 1024;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        req.destroy();
        reject(new Error('Ukuran payload melebihi batas 64 KB'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Body JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(req, res, statusCode, body, extraHeaders = {}) {
  const json = typeof body === 'string' ? body : JSON.stringify(body);
  sendSerializedJson(req, res, statusCode, json, null, extraHeaders);
}

function sendSerializedJson(req, res, statusCode, jsonString, gzippedBuffer, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip') && Buffer.byteLength(jsonString) > 1024) {
    const gz = gzippedBuffer || zlib.gzipSync(jsonString);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', gz.length);
    res.end(gz);
    return;
  }

  res.end(jsonString);
}

let warmFormasiCache = null; // { syncedAt, json, gz }
let warmTahapanCache = null; // { syncedAt, json, gz }
let inFlightFormasi = null;
let inFlightTahapan = null;

function buildSerializedEntry(payload, syncedAt) {
  const json = JSON.stringify(payload);
  const gz = zlib.gzipSync(json);
  return { syncedAt, json, gz };
}

function attachApiMiddleware(server) {
  server.middlewares.use('/api/formasi', async (req, res, next) => {
    if (req.method !== 'GET') return next();
    const url = new URL(req.url || '/', 'http://localhost');
    const forceRefresh = url.searchParams.get('refresh') === '1';

    try {
      const now = Date.now();
      const lastSyncedAt = getLastSyncedAt();
      const existingCount = getFormasiCount();
      const cacheValid = existingCount > 0 && lastSyncedAt > 0 && now - lastSyncedAt < CACHE_TTL_MS;

      if (!forceRefresh && cacheValid) {
        if (!warmFormasiCache || warmFormasiCache.syncedAt !== lastSyncedAt) {
          const data = getAllFormasi();
          warmFormasiCache = buildSerializedEntry(
            {
              error: false,
              event: TARGET_EVENT,
              fetchedAt: lastSyncedAt,
              cached: true,
              storage: 'sqlite',
              total: data.length,
              data,
            },
            lastSyncedAt
          );
        }
        sendSerializedJson(req, res, 200, warmFormasiCache.json, warmFormasiCache.gz, {
          'X-Cache': 'HIT-SQLITE',
        });
        return;
      }

      if (!inFlightFormasi) {
        inFlightFormasi = (async () => {
          const raw = await fetchSscasnJson(SSCASN_SPF_URL);
          if (raw?.error !== false || !Array.isArray(raw?.data)) {
            throw new Error(raw?.message || 'Format respons API SSCASN tidak valid');
          }
          const filtered = raw.data.filter((item) => item.nama_event === TARGET_EVENT);
          const syncedAt = Date.now();
          replaceAllFormasi(filtered, syncedAt);
          warmFormasiCache = buildSerializedEntry(
            {
              error: false,
              event: TARGET_EVENT,
              fetchedAt: syncedAt,
              cached: true,
              storage: 'sqlite',
              total: filtered.length,
              data: filtered,
            },
            syncedAt
          );
          return { syncedAt, filtered };
        })().finally(() => {
          inFlightFormasi = null;
        });
      }

      const { syncedAt, filtered } = await inFlightFormasi;
      sendJson(
        req,
        res,
        200,
        {
          error: false,
          event: TARGET_EVENT,
          fetchedAt: syncedAt,
          cached: false,
          storage: 'sqlite',
          total: filtered.length,
          data: filtered,
        },
        { 'X-Cache': 'MISS-SYNCED' }
      );
    } catch (err) {
      sendJson(req, res, 502, {
        error: true,
        message: err?.message || 'Gagal mengambil data formasi dari SSCASN',
      });
    }
  });

  server.middlewares.use('/api/tahapan', async (req, res, next) => {
    if (req.method !== 'GET') return next();
    const url = new URL(req.url || '/', 'http://localhost');
    const forceRefresh = url.searchParams.get('refresh') === '1';

    try {
      const now = Date.now();
      const cached = getTahapanCache();
      const cacheValid =
        cached && Array.isArray(cached.data) && now - cached.syncedAt < TAHAPAN_TTL_MS;

      if (!forceRefresh && cacheValid) {
        if (!warmTahapanCache || warmTahapanCache.syncedAt !== cached.syncedAt) {
          warmTahapanCache = buildSerializedEntry(
            {
              error: false,
              event: TARGET_EVENT,
              fetchedAt: cached.syncedAt,
              cached: true,
              data: cached.data,
            },
            cached.syncedAt
          );
        }
        sendSerializedJson(req, res, 200, warmTahapanCache.json, warmTahapanCache.gz, {
          'X-Cache': 'HIT-SQLITE',
        });
        return;
      }

      if (!inFlightTahapan) {
        inFlightTahapan = (async () => {
          const raw = await fetchSscasnJson(SSCASN_TAHAPAN_URL);
          if (raw?.error !== false || !Array.isArray(raw?.data)) {
            throw new Error(raw?.message || 'Format respons jadwal SSCASN tidak valid');
          }
          const filtered = raw.data.filter((item) =>
            (item.event_nama || '').toLowerCase().includes('casn nasional')
          );
          const syncedAt = Date.now();
          saveTahapanCache(filtered, syncedAt);
          warmTahapanCache = buildSerializedEntry(
            {
              error: false,
              event: TARGET_EVENT,
              fetchedAt: syncedAt,
              cached: true,
              data: filtered,
            },
            syncedAt
          );
          return { syncedAt, filtered };
        })().finally(() => {
          inFlightTahapan = null;
        });
      }

      const { syncedAt, filtered } = await inFlightTahapan;
      sendJson(
        req,
        res,
        200,
        {
          error: false,
          event: TARGET_EVENT,
          fetchedAt: syncedAt,
          cached: false,
          data: filtered,
        },
        { 'X-Cache': 'MISS-SYNCED' }
      );
    } catch (err) {
      sendJson(req, res, 502, {
        error: true,
        message: err?.message || 'Gagal mengambil jadwal seleksi dari SSCASN',
      });
    }
  });

  server.middlewares.use('/api/favorites', async (req, res, next) => {
    const cleanPath = (req.url || '/').split('?')[0];

    try {
      if (req.method === 'GET' && (cleanPath === '/' || cleanPath === '')) {
        sendJson(req, res, 200, { error: false, favorites: listFavorites() });
        return;
      }

      if (req.method === 'PUT' && cleanPath.length > 1) {
        const formasiId = decodeURIComponent(cleanPath.slice(1));
        const body = await readJsonBody(req);
        const item = upsertFavorite(formasiId, {
          favorite: body.favorite !== false,
          note: body.note,
        });
        sendJson(req, res, 200, { error: false, item });
        return;
      }

      return next();
    } catch (err) {
      sendJson(req, res, 400, {
        error: true,
        message: err?.message || 'Gagal memproses data favorit',
      });
    }
  });
}

function sscasnProxyPlugin() {
  return {
    name: 'sscasn-formasi-proxy',
    configureServer(server) {
      attachApiMiddleware(server);
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server);
    },
  };
}

export default defineConfig({
  plugins: [svelte(), tailwindcss(), sscasnProxyPlugin()],
});
