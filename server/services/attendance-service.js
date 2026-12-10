import { config } from '../config.js';
import { summarize } from './analytics.js';
import { normalizeImport, enforceImportLimit } from './normalize.js';

export async function loadSummary(store, user) {
  const records = await store.allAttendance(user.id);
  const threshold = Number(user.settings?.attendanceThreshold) || config.defaultThreshold;
  const summary = summarize(records, { threshold });
  return { records, summary };
}

export function syncInfo(user) {
  return {
    lastSyncAt: user.lastSyncAt || null,
    lastSyncStatus: user.lastSyncStatus || null,
    lastSyncSource: user.lastSyncSource || null,
    lastSyncMessage: user.lastSyncMessage || null,
    autoSync: user.settings?.autoSync ?? true,
    syncIntervalMinutes: user.settings?.syncIntervalMinutes ?? config.defaultSyncIntervalMinutes,
    attendanceThreshold: user.settings?.attendanceThreshold ?? config.defaultThreshold,
  };
}

/**
 * One import path for every source (extension push, manual paste/upload, sample
 * load). Records are upserted on their dedupe key, so re-syncing the same LMS
 * data updates rows instead of duplicating them.
 */
export async function applyImport({
  store,
  user,
  payload,
  source = 'manual',
  semesterFallback = '',
  replaceSource = false,
}) {
  const normalized = normalizeImport(payload, {
    source,
    semesterFallback: semesterFallback || user.profile?.semester || '',
  });
  const records = enforceImportLimit([...normalized.subjects, ...normalized.sessions]);

  if (!records.length) {
    const message =
      normalized.warnings[0] ||
      'No attendance records were found in this payload. Nothing was saved.';
    const stamp = new Date().toISOString();
    await store.updateUser(user.id, {
      lastSyncStatus: 'error',
      lastSyncMessage: message,
      lastSyncSource: source,
      lastSyncAt: stamp,
    });
    await store.addSyncLog({
      userId: user.id,
      status: 'error',
      source,
      inserted: 0,
      updated: 0,
      message,
    });
    return {
      ok: false,
      status: 'error',
      error: message,
      warnings: normalized.warnings,
      inserted: 0,
      updated: 0,
      lastSyncAt: stamp,
    };
  }

  const syncedAt = new Date().toISOString();
  const stamped = records.map((record) => ({ ...record, syncedAt }));
  const result = replaceSource
    ? await store.replaceSource(user.id, source, stamped)
    : await store.upsertAttendance(user.id, stamped);

  const profile = { ...(user.profile || {}) };
  let profileChanged = false;
  for (const [key, value] of Object.entries(normalized.profile)) {
    if (value && !profile[key]) {
      profile[key] = value;
      profileChanged = true;
    }
  }

  const patch = {
    lastSyncAt: syncedAt,
    lastSyncStatus: 'success',
    lastSyncSource: source,
    lastSyncMessage: normalized.warnings.join(' ') || '',
  };
  if (profileChanged) patch.profile = profile;

  const updatedUser = await store.updateUser(user.id, patch);

  await store.addSyncLog({
    userId: user.id,
    status: 'success',
    source,
    inserted: result.inserted,
    updated: result.updated,
    message: `${result.inserted} new record(s), ${result.updated} updated record(s).`,
  });

  return {
    ok: true,
    status: 'success',
    inserted: result.inserted,
    updated: result.updated,
    totalRecords: result.inserted + result.updated,
    warnings: normalized.warnings,
    profile,
    profileChanged,
    lastSyncAt: syncedAt,
    source,
    user: updatedUser,
  };
}

export function emptySummaryMessage(summary) {
  if (summary.counts.records === 0) {
    return 'No attendance records yet. Sync from your LMS session with the browser extension, or import an export file.';
  }
  return null;
}
