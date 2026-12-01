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
  replaceAllFormasi,
  saveTahapanCache,
} from './server/db.js';

const SSCASN_EVENT_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/event';
const SSCASN_SPF_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/spf';
const SSCASN_TAHAPAN_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/tahapan';
const TARGET_EVENT = 'Seleksi CASN Nasional 2026';
const CACHE_TTL_MS = 15 * 60 * 1000;
const TAHAPAN_TTL_MS = CACHE_TTL_MS;

/**
 * Fetch gzipped JSON over IPv4 because the upstream BKN endpoint can time out on IPv6
 * and payloads can exceed 50 MB uncompressed.
 */
function fetchSscasnJson(targetUrl) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      targetUrl,
      {
        family: 4,
        timeout: 60000,
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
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
            let buf = Buffer.concat(chunks);
            const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
            if (encoding.includes('gzip')) {
              buf = zlib.gunzipSync(buf);
            } else if (encoding.includes('deflate')) {
              buf = zlib.inflateSync(buf);
            }
            const parsed = JSON.parse(buf.toString('utf8'));
            resolve(parsed);
          } catch (err) {
            reject(new Error(`Gagal mem-parsing JSON SSCASN: ${err.message}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Koneksi ke API SSCASN timeout (60s)'));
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

    try {
      const now = Date.now();
      const lastSyncedAt = getLastSyncedAt();
      const existingCount = getFormasiCount();
      const cacheValid = existingCount > 0 && lastSyncedAt > 0 && now - lastSyncedAt < CACHE_TTL_MS;

      if (cacheValid) {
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

      try {
        if (!inFlightFormasi) {
          inFlightFormasi = (async () => {
            const eventsRaw = await fetchSscasnJson(SSCASN_EVENT_URL);
            if (eventsRaw?.error !== false || !Array.isArray(eventsRaw?.data)) {
              throw new Error(eventsRaw?.message || 'Format respons daftar event SSCASN tidak valid');
            }
            const targetEvent = eventsRaw.data.find((ev) => ev.nama_event === TARGET_EVENT);
            if (!targetEvent?.event_id) {
              throw new Error(`Event "${TARGET_EVENT}" tidak ditemukan di API SSCASN`);
            }

            const raw = await fetchSscasnJson(
              `${SSCASN_SPF_URL}/${encodeURIComponent(targetEvent.event_id)}`
            );
            if (raw?.error !== false || !Array.isArray(raw?.data)) {
              throw new Error(raw?.message || 'Format respons API SSCASN tidak valid');
            }
            const filtered = raw.data;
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

        await inFlightFormasi;
        sendSerializedJson(req, res, 200, warmFormasiCache.json, warmFormasiCache.gz, {
          'X-Cache': 'MISS-SYNCED',
        });
      } catch (upstreamErr) {
        // Fallback to stale SQLite data if upstream SSCASN is temporarily down/slow
        if (existingCount > 0) {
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
            'X-Cache': 'STALE-SQLITE',
          });
          return;
        }
        throw upstreamErr;
      }
    } catch (err) {
      sendJson(req, res, 502, {
        error: true,
        message: err?.message || 'Gagal mengambil data formasi dari SSCASN',
      });
    }
  });

  server.middlewares.use('/api/tahapan', async (req, res, next) => {
    if (req.method !== 'GET') return next();

    try {
      const now = Date.now();
      const cached = getTahapanCache();
      const cacheValid =
        cached && Array.isArray(cached.data) && now - cached.syncedAt < TAHAPAN_TTL_MS;

      if (cacheValid) {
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

      try {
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

        await inFlightTahapan;
        sendSerializedJson(req, res, 200, warmTahapanCache.json, warmTahapanCache.gz, {
          'X-Cache': 'MISS-SYNCED',
        });
      } catch (upstreamErr) {
        if (cached && Array.isArray(cached.data)) {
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
            'X-Cache': 'STALE-SQLITE',
          });
          return;
        }
        throw upstreamErr;
      }
    } catch (err) {
      sendJson(req, res, 502, {
        error: true,
        message: err?.message || 'Gagal mengambil jadwal seleksi dari SSCASN',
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
  preview: {
    allowedHosts: [
      "cpns.syhrl.dev"
    ]
  }
});
