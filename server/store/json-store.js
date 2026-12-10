import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { dedupeKey } from './keys.js';

const nowIso = () => new Date().toISOString();

/**
 * File-backed store used when MONGODB_URI is not configured.
 *
 * It implements exactly the same repository contract as the Mongoose store, so
 * swapping the driver never changes application behaviour. Writes are debounced
 * and atomic (tmp file + rename) so a crash cannot truncate the data file.
 */
export async function createJsonStore({ file = null, memoryOnly = false } = {}) {
  const state = { users: [], attendance: [], syncLogs: [], meta: { createdAt: nowIso() } };

  if (!memoryOnly && file && fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      state.users = Array.isArray(parsed.users) ? parsed.users : [];
      state.attendance = Array.isArray(parsed.attendance) ? parsed.attendance : [];
      state.syncLogs = Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [];
      state.meta = parsed.meta || state.meta;
    } catch (error) {
      console.error('[store] could not read data file, starting empty:', error.message);
    }
  }

  let timer = null;
  function schedulePersist() {
    if (memoryOnly || !file) return;
    if (timer) return;
    timer = setTimeout(async () => {
      timer = null;
      try {
        await fsp.mkdir(path.dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        await fsp.writeFile(tmp, JSON.stringify(state));
        await fsp.rename(tmp, file);
      } catch (error) {
        console.error('[store] persist failed:', error.message);
      }
    }, 40);
    if (typeof timer.unref === 'function') timer.unref();
  }

  const publicUser = (user) => (user ? { ...user } : null);

  return {
    driver: memoryOnly ? 'memory' : 'json',
    async health() {
      return { driver: this.driver, ok: true };
    },

    /* ------------------------------- users ------------------------------- */
    async createUser(doc) {
      const user = {
        id: crypto.randomUUID(),
        name: doc.name || '',
        email: String(doc.email || '').toLowerCase(),
        passwordHash: doc.passwordHash || '',
        profile: doc.profile || {},
        settings: doc.settings || {},
        linkTokenHash: null,
        lastSyncAt: null,
        lastSyncStatus: null,
        lastSyncSource: null,
        lastSyncMessage: null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.users.push(user);
      schedulePersist();
      return publicUser(user);
    },
    async findUserByEmail(email) {
      const target = String(email || '').toLowerCase();
      return publicUser(state.users.find((u) => u.email === target) || null);
    },
    async findUserById(id) {
      return publicUser(state.users.find((u) => u.id === id) || null);
    },
    async findUserByLinkTokenHash(hash) {
      if (!hash) return null;
      return publicUser(state.users.find((u) => u.linkTokenHash && u.linkTokenHash === hash) || null);
    },
    async updateUser(id, patch) {
      const user = state.users.find((u) => u.id === id);
      if (!user) return null;
      Object.assign(user, patch, { updatedAt: nowIso() });
      if (patch.profile) user.profile = { ...patch.profile };
      if (patch.settings) user.settings = { ...patch.settings };
      schedulePersist();
      return publicUser(user);
    },
    async countUsers() {
      return state.users.length;
    },

    /* ---------------------------- attendance ----------------------------- */
    async upsertAttendance(userId, records) {
      let inserted = 0;
      let updated = 0;
      const index = new Map();
      state.attendance.forEach((record, position) => {
        if (record.userId === userId) index.set(record.dedupeKey || dedupeKey(record), position);
      });
      for (const record of records) {
        const key = dedupeKey(record);
        const existing = index.get(key);
        const stamp = nowIso();
        if (existing !== undefined) {
          const current = state.attendance[existing];
          state.attendance[existing] = {
            ...current,
            ...record,
            dedupeKey: key,
            userId,
            id: current.id,
            createdAt: current.createdAt,
            updatedAt: stamp,
            syncedAt: record.syncedAt || stamp,
          };
          updated += 1;
        } else {
          const doc = {
            id: crypto.randomUUID(),
            userId,
            ...record,
            dedupeKey: key,
            createdAt: stamp,
            updatedAt: stamp,
            syncedAt: record.syncedAt || stamp,
          };
          state.attendance.push(doc);
          index.set(key, state.attendance.length - 1);
          inserted += 1;
        }
      }
      schedulePersist();
      return { inserted, updated };
    },
    async allAttendance(userId) {
      return state.attendance.filter((r) => r.userId === userId).map((r) => ({ ...r }));
    },
    async countAttendance(userId) {
      return state.attendance.filter((r) => r.userId === userId).length;
    },
    async deleteAttendance(userId, { source = null } = {}) {
      const before = state.attendance.length;
      state.attendance = state.attendance.filter(
        (r) => !(r.userId === userId && (source ? r.source === source : true)),
      );
      schedulePersist();
      return before - state.attendance.length;
    },
    async replaceSource(userId, source, records) {
      state.attendance = state.attendance.filter(
        (r) => !(r.userId === userId && r.source === source),
      );
      return this.upsertAttendance(
        userId,
        records.map((record) => ({ ...record, source })),
      );
    },

    /* ------------------------------ sync logs ---------------------------- */
    async addSyncLog(entry) {
      const log = { id: crypto.randomUUID(), ...entry, createdAt: nowIso() };
      state.syncLogs.push(log);
      if (state.syncLogs.length > 2000) state.syncLogs = state.syncLogs.slice(-1500);
      schedulePersist();
      return log;
    },
    async listSyncLogs(userId, limit = 20) {
      return state.syncLogs
        .filter((log) => log.userId === userId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit)
        .map((log) => ({ ...log }));
    },

    async flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (memoryOnly || !file) return;
      await fsp.mkdir(path.dirname(file), { recursive: true });
      await fsp.writeFile(file, JSON.stringify(state));
    },
  };
}
