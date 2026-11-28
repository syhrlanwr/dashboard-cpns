import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'casn2026.sqlite');

let dbInstance = null;

export function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS formasi (
      id TEXT PRIMARY KEY,
      jabatan_kode TEXT,
      nama_jabatan TEXT,
      instansi TEXT,
      jenis_pengadaan TEXT,
      jenis_formasi TEXT,
      lokasi_formasi TEXT,
      nama_pendidikan TEXT,
      jumlah INTEGER,
      usia_min INTEGER,
      usia_max INTEGER,
      penghasilan_min INTEGER,
      penghasilan_max INTEGER,
      raw_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS favorites (
      formasi_id TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function getLastSyncedAt() {
  const db = getDb();
  const row = db.prepare(`SELECT value FROM sync_meta WHERE key = 'last_synced_at'`).get();
  return row ? Number(row.value) : 0;
}

export function getFormasiCount() {
  const db = getDb();
  const row = db.prepare(`SELECT COUNT(*) AS count FROM formasi`).get();
  return row ? Number(row.count) : 0;
}

export function getAllFormasi() {
  const db = getDb();
  const rows = db.prepare(`SELECT raw_json FROM formasi`).all();
  return rows.map((row) => JSON.parse(row.raw_json));
}

export function replaceAllFormasi(items, syncedAt) {
  const db = getDb();
  const insertStmt = db.prepare(`
    INSERT INTO formasi (
      id, jabatan_kode, nama_jabatan, instansi, jenis_pengadaan,
      jenis_formasi, lokasi_formasi, nama_pendidikan, jumlah,
      usia_min, usia_max, penghasilan_min, penghasilan_max,
      raw_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const metaStmt = db.prepare(`
    INSERT INTO sync_meta (key, value)
    VALUES ('last_synced_at', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM formasi');
    for (const item of items) {
      insertStmt.run(
        item.id,
        item.jabatan_kode ?? null,
        item.nama_jabatan ?? null,
        item.instansi ?? null,
        item.jenis_pengadaan ?? null,
        item.jenis_formasi ?? null,
        item.lokasi_formasi ?? null,
        item.nama_pendidikan ?? null,
        item.jumlah ?? 0,
        item.usia_min ?? null,
        item.usia_max ?? null,
        item.penghasilan_min ?? null,
        item.penghasilan_max ?? null,
        JSON.stringify(item),
        syncedAt
      );
    }
    metaStmt.run(String(syncedAt));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function listFavorites() {
  const db = getDb();
  return db
    .prepare(`SELECT formasi_id, note, created_at, updated_at FROM favorites ORDER BY updated_at DESC`)
    .all();
}

export function getTahapanCache() {
  const db = getDb();
  const dataRow = db.prepare(`SELECT value FROM sync_meta WHERE key = 'tahapan_data'`).get();
  const timeRow = db.prepare(`SELECT value FROM sync_meta WHERE key = 'tahapan_synced_at'`).get();
  if (!dataRow || !timeRow) return null;
  try {
    return {
      data: JSON.parse(dataRow.value),
      syncedAt: Number(timeRow.value) || 0,
    };
  } catch {
    return null;
  }
}

export function saveTahapanCache(data, syncedAt) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO sync_meta (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  db.exec('BEGIN');
  try {
    stmt.run('tahapan_data', JSON.stringify(data));
    stmt.run('tahapan_synced_at', String(syncedAt));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function upsertFavorite(formasiId, { favorite = true, note } = {}) {
  const db = getDb();
  if (!favorite) {
    db.prepare(`DELETE FROM favorites WHERE formasi_id = ?`).run(formasiId);
    return null;
  }

  const now = Date.now();
  const existing = db
    .prepare(`SELECT formasi_id, note, created_at FROM favorites WHERE formasi_id = ?`)
    .get(formasiId);

  const nextNote = note !== undefined ? String(note) : existing?.note ?? '';
  const createdAt = existing?.created_at ?? now;

  db.prepare(`
    INSERT INTO favorites (formasi_id, note, created_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(formasi_id) DO UPDATE SET
      note = excluded.note,
      updated_at = excluded.updated_at
  `).run(formasiId, nextNote, createdAt, now);

  return db
    .prepare(`SELECT formasi_id, note, created_at, updated_at FROM favorites WHERE formasi_id = ?`)
    .get(formasiId);
}
